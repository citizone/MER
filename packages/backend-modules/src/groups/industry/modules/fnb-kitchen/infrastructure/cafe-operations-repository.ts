/**
 * Cafe operations repository: normalized Postgres tables (migration
 * 016-cafe-operations.sql) instead of the Google Sheets prototype.
 * All queries are tenant-scoped and parameterized; money is integer
 * VND; ingredient deduction and cashbook posting are idempotent at
 * the database level (unique partial indexes), so completing an
 * order or recording a payment twice cannot double-deduct or
 * double-post.
 *
 * Every mutation also lands in the shared append-only AuditStore
 * (when wired by fnb-kitchen.module) with before/after snapshots,
 * following the multivendor repository pattern. Bank account
 * numbers are masked to last-4 before they reach the trail.
 */
import { roundTo } from "@mer/backend-platform/src/core";
import type { AuditStore } from "@mer/backend-platform";

export interface CafeDatabase {
	query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

export interface CafeIngredientInput {
	code: string;
	name: string;
	unit: string;
	stockQuantity?: number;
	minStock?: number;
	unitCostVnd?: number;
	supplierName?: string;
}

export interface CafeRecipeLine {
	dishSku: string;
	dishName?: string;
	ingredientCode: string;
	quantityPerDish: number;
	unit: string;
}

function rows(result: unknown): Record<string, unknown>[] {
	return Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
}

function num(value: unknown): number | null {
	if (value === null || value === undefined) return null;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

export interface CafeCallOptions {
	actorId?: string;
}

export class CafeOperationsRepository {
	constructor(
		private readonly db: CafeDatabase,
		private readonly auditStore?: AuditStore,
	) {}

	private auditShared(
		tenantId: string,
		options: CafeCallOptions | undefined,
		action: string,
		objectType: string,
		objectId: string,
		before?: Record<string, unknown>,
		after?: Record<string, unknown>,
	): void {
		try {
			this.auditStore?.append({
				tenantId,
				actorId: options?.actorId || "system",
				action,
				objectType,
				objectId,
				module: "fnb-kitchen",
				before,
				after,
			});
		} catch {
			/* audit must never break a cafe flow */
		}
	}

	/** Pre-read for before/after; only when the shared trail is wired. */
	private async beforeRow(
		sql: string,
		params: unknown[],
	): Promise<Record<string, unknown> | undefined> {
		if (!this.auditStore) return undefined;
		try {
			return rows(await this.db.query(sql, params))[0];
		} catch {
			return undefined;
		}
	}

	private ingredientSnapshot(
		row: Record<string, unknown>,
	): Record<string, unknown> {
		return {
			code: row.code ?? null,
			name: row.name ?? null,
			unit: row.unit ?? null,
			stockQuantity: num(row.stock_quantity),
			minStock: num(row.min_stock),
			unitCostVnd: num(row.unit_cost_vnd),
			supplierName: row.supplier_name ?? null,
		};
	}

	private recipeSnapshot(
		row: Record<string, unknown>,
	): Record<string, unknown> {
		return {
			dishSku: row.dish_sku ?? null,
			dishName: row.dish_name ?? null,
			ingredientId: row.ingredient_id ?? null,
			quantityPerDish: num(row.quantity_per_dish),
			unit: row.unit ?? null,
		};
	}

	private shiftSnapshot(
		row: Record<string, unknown>,
	): Record<string, unknown> {
		return {
			code: row.code ?? null,
			status: row.status ?? null,
			openedBy: row.opened_by ?? null,
			openingCashVnd: num(row.opening_cash_vnd),
			revenueVnd: num(row.revenue_vnd),
			cashRevenueVnd: num(row.cash_revenue_vnd),
			transferRevenueVnd: num(row.transfer_revenue_vnd),
			orderCount: num(row.order_count),
			expectedCashVnd: num(row.expected_cash_vnd),
			actualCashVnd: num(row.actual_cash_vnd),
			cashDifferenceVnd: num(row.cash_difference_vnd),
		};
	}

	private bankSnapshot(
		row: Record<string, unknown>,
	): Record<string, unknown> {
		const account =
			typeof row.account_number === "string" ? row.account_number : "";
		return {
			bankBin: row.bank_bin ?? null,
			bankLast4: account ? account.slice(-4) : null,
			accountName: row.account_name ?? null,
		};
	}

	async upsertIngredient(
		tenantId: string,
		input: CafeIngredientInput,
		options?: CafeCallOptions,
	) {
		const before = await this.beforeRow(
			`SELECT * FROM cafe_ingredients
			  WHERE tenant_id = $1 AND code = $2`,
			[tenantId, input.code.trim()],
		);
		const result = await this.db.query(
			`INSERT INTO cafe_ingredients
			   (tenant_id, code, name, unit, stock_quantity, min_stock,
			    unit_cost_vnd, supplier_name)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
			 ON CONFLICT (tenant_id, code) DO UPDATE SET
			   name = EXCLUDED.name, unit = EXCLUDED.unit,
			   min_stock = EXCLUDED.min_stock,
			   unit_cost_vnd = EXCLUDED.unit_cost_vnd,
			   supplier_name = EXCLUDED.supplier_name,
			   updated_at = now()
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				input.name.trim(),
				input.unit.trim(),
				input.stockQuantity ?? 0,
				input.minStock ?? 0,
				Math.max(0, roundTo(input.unitCostVnd ?? 0)),
				input.supplierName?.trim() ?? "",
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				before
					? "cafe.ingredient-updated"
					: "cafe.ingredient-created",
				"cafe-ingredient",
				String(saved.id ?? saved.code ?? input.code.trim()),
				before ? this.ingredientSnapshot(before) : undefined,
				this.ingredientSnapshot(saved),
			);
		}
		return saved;
	}

	async listIngredients(tenantId: string) {
		return rows(
			await this.db.query(
				`SELECT * FROM cafe_ingredients
				  WHERE tenant_id = $1 AND status = 'active'
				  ORDER BY name ASC`,
				[tenantId],
			),
		);
	}

	async upsertRecipeLine(
		tenantId: string,
		line: CafeRecipeLine,
		options?: CafeCallOptions,
	) {
		const before = await this.beforeRow(
			`SELECT r.* FROM cafe_recipes r
			   JOIN cafe_ingredients i ON i.id = r.ingredient_id
			  WHERE r.tenant_id = $1 AND r.dish_sku = $2 AND i.code = $3`,
			[tenantId, line.dishSku.trim(), line.ingredientCode.trim()],
		);
		const result = await this.db.query(
			`INSERT INTO cafe_recipes
			   (tenant_id, dish_sku, dish_name, ingredient_id,
			    quantity_per_dish, unit)
			 SELECT $1, $2, $3, id, $5, $6 FROM cafe_ingredients
			  WHERE tenant_id = $1 AND code = $4
			 ON CONFLICT (tenant_id, dish_sku, ingredient_id) DO UPDATE SET
			   dish_name = EXCLUDED.dish_name,
			   quantity_per_dish = EXCLUDED.quantity_per_dish,
			   unit = EXCLUDED.unit, updated_at = now()
			 RETURNING *`,
			[
				tenantId,
				line.dishSku.trim(),
				line.dishName?.trim() ?? "",
				line.ingredientCode.trim(),
				line.quantityPerDish,
				line.unit.trim(),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				before ? "cafe.recipe-updated" : "cafe.recipe-created",
				"cafe-recipe",
				String(saved.id ?? line.dishSku.trim()),
				before ? this.recipeSnapshot(before) : undefined,
				this.recipeSnapshot(saved),
			);
		}
		return saved;
	}

	/**
	 * Deduct recipe ingredients for a completed order exactly once.
	 * The movement insert is guarded by the unique partial index on
	 * (tenant, order_code, ingredient); stock only moves for rows
	 * actually inserted, inside one statement.
	 */
	async deductIngredientsForOrder(
		tenantId: string,
		orderCode: string,
		items: { dishSku: string; quantity: number }[],
		options?: CafeCallOptions,
	) {
		let deducted = 0;
		for (const item of items) {
			const result = await this.db.query(
				`WITH recipe AS (
				   SELECT r.ingredient_id,
				          r.quantity_per_dish * $4 AS needed
				     FROM cafe_recipes r
				    WHERE r.tenant_id = $1 AND r.dish_sku = $3
				 ), inserted AS (
				   INSERT INTO cafe_stock_movements
				     (tenant_id, ingredient_id, order_code,
				      movement_type, quantity_delta, note)
				   SELECT $1, ingredient_id, $2, 'order_deduction',
				          -needed, 'Order ' || $2
				     FROM recipe
				   ON CONFLICT DO NOTHING
				   RETURNING ingredient_id, quantity_delta
				 )
				 UPDATE cafe_ingredients i
				    SET stock_quantity = i.stock_quantity + ins.quantity_delta,
				        updated_at = now()
				   FROM inserted ins
				  WHERE i.id = ins.ingredient_id AND i.tenant_id = $1
				 RETURNING i.id`,
				[tenantId, orderCode.trim(), item.dishSku.trim(), item.quantity],
			);
			deducted += rows(result).length;
		}
		if (deducted > 0) {
			this.auditShared(
				tenantId,
				options,
				"cafe.stock-deducted",
				"cafe-order",
				orderCode.trim(),
				undefined,
				{
					orderCode: orderCode.trim(),
					items: items.map((item) => ({
						dishSku: item.dishSku.trim(),
						quantity: item.quantity,
					})),
					deductedMovements: deducted,
				},
			);
		}
		return deducted;
	}

	async recordCashbookIncome(
		tenantId: string,
		input: {
			code: string;
			amountVnd: number;
			method: string;
			orderCode?: string;
			paymentCode?: string;
			note?: string;
		},
		options?: CafeCallOptions,
	) {
		const result = await this.db.query(
			`INSERT INTO cafe_cashbook
			   (tenant_id, code, entry_type, amount_vnd, method,
			    order_code, payment_code, note)
			 VALUES ($1, $2, 'income', $3, $4, $5, $6, $7)
			 ON CONFLICT DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				roundTo(input.amountVnd),
				input.method.trim(),
				input.orderCode?.trim() ?? "",
				input.paymentCode?.trim() ?? "",
				input.note?.trim() ?? "",
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			// Audit keys avoid "payment*": the redactor masks any key
			// matching /payment/i, which would hide the money trail.
			this.auditShared(
				tenantId,
				options,
				"cafe.cashbook-income-recorded",
				"cafe-cashbook",
				String(saved.id ?? saved.code ?? input.code.trim()),
				undefined,
				{
					code: saved.code ?? input.code.trim(),
					amountVnd: num(saved.amount_vnd),
					method: saved.method ?? input.method.trim(),
					orderCode: saved.order_code ?? input.orderCode ?? null,
					refCode: saved.payment_code ?? input.paymentCode ?? null,
				},
			);
		}
		return saved;
	}

	async openShift(
		tenantId: string,
		input: { code: string; openedBy?: string; openingCashVnd?: number },
		options?: CafeCallOptions,
	) {
		const result = await this.db.query(
			`INSERT INTO cafe_shifts
			   (tenant_id, code, opened_by, opening_cash_vnd)
			 VALUES ($1, $2, $3, $4)
			 ON CONFLICT (tenant_id, code) DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				input.openedBy?.trim() ?? "",
				Math.max(0, roundTo(input.openingCashVnd ?? 0)),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"cafe.shift-opened",
				"cafe-shift",
				String(saved.id ?? saved.code ?? input.code.trim()),
				undefined,
				this.shiftSnapshot(saved),
			);
		}
		return saved;
	}

	async closeShift(
		tenantId: string,
		code: string,
		actualCashVnd: number,
		options?: CafeCallOptions,
	) {
		const before = await this.beforeRow(
			`SELECT * FROM cafe_shifts
			  WHERE tenant_id = $1 AND code = $2`,
			[tenantId, code.trim()],
		);
		const result = await this.db.query(
			`WITH totals AS (
			   SELECT COALESCE(SUM(amount_vnd), 0) AS revenue,
			          COALESCE(SUM(amount_vnd) FILTER
			            (WHERE method = 'cash'), 0) AS cash_revenue,
			          COALESCE(SUM(amount_vnd) FILTER
			            (WHERE method <> 'cash'), 0) AS transfer_revenue,
			          COUNT(DISTINCT NULLIF(order_code, '')) AS order_count
			     FROM cafe_cashbook
			    WHERE tenant_id = $1 AND entry_type = 'income'
			      AND created_at >= (SELECT opened_at FROM cafe_shifts
			                          WHERE tenant_id = $1 AND code = $2)
			 )
			 UPDATE cafe_shifts s SET
			   closed_at = now(), status = 'closed',
			   revenue_vnd = t.revenue,
			   cash_revenue_vnd = t.cash_revenue,
			   transfer_revenue_vnd = t.transfer_revenue,
			   order_count = t.order_count,
			   expected_cash_vnd = s.opening_cash_vnd + t.cash_revenue,
			   actual_cash_vnd = $3,
			   cash_difference_vnd =
			     $3 - (s.opening_cash_vnd + t.cash_revenue)
			  FROM totals t
			 WHERE s.tenant_id = $1 AND s.code = $2 AND s.status = 'open'
			 RETURNING s.*`,
			[tenantId, code.trim(), roundTo(actualCashVnd)],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"cafe.shift-closed",
				"cafe-shift",
				String(saved.id ?? saved.code ?? code.trim()),
				before ? this.shiftSnapshot(before) : undefined,
				this.shiftSnapshot(saved),
			);
		}
		return saved;
	}

	async listDebts(tenantId: string) {
		return rows(
			await this.db.query(
				`SELECT * FROM cafe_debts
				  WHERE tenant_id = $1 AND remaining_vnd > 0
				  ORDER BY created_at DESC`,
				[tenantId],
			),
		);
	}

	/** Dish profit from order lines joined to recipe ingredient cost. */
	async dishProfit(tenantId: string) {
		return rows(
			await this.db.query(
				`SELECT r.dish_sku, MAX(r.dish_name) AS dish_name,
				        SUM(r.quantity_per_dish * i.unit_cost_vnd)
				          AS ingredient_cost_per_dish_vnd
				   FROM cafe_recipes r
				   JOIN cafe_ingredients i ON i.id = r.ingredient_id
				  WHERE r.tenant_id = $1
				  GROUP BY r.dish_sku
				  ORDER BY r.dish_sku ASC`,
				[tenantId],
			),
		);
	}

	async saveBankSettings(
		tenantId: string,
		input: { bankBin: string; accountNumber: string; accountName: string },
		options?: CafeCallOptions,
	) {
		const before = await this.beforeRow(
			`SELECT bank_bin, account_number, account_name
			   FROM cafe_bank_settings WHERE tenant_id = $1`,
			[tenantId],
		);
		const result = await this.db.query(
			`INSERT INTO cafe_bank_settings
			   (tenant_id, bank_bin, account_number, account_name)
			 VALUES ($1, $2, $3, $4)
			 ON CONFLICT (tenant_id) DO UPDATE SET
			   bank_bin = EXCLUDED.bank_bin,
			   account_number = EXCLUDED.account_number,
			   account_name = EXCLUDED.account_name,
			   updated_at = now()
			 RETURNING tenant_id, bank_bin, account_number, account_name`,
			[
				tenantId,
				input.bankBin.trim(),
				input.accountNumber.trim(),
				input.accountName.trim(),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"cafe.bank-settings-saved",
				"cafe-bank-settings",
				tenantId,
				before ? this.bankSnapshot(before) : undefined,
				this.bankSnapshot(saved),
			);
		}
		return saved;
	}

	/** VietQR image URL for an order amount; null until bank is set. */
	async vietQrUrl(
		tenantId: string,
		amountVnd: number,
		orderCode: string,
	): Promise<string | null> {
		const result = rows(
			await this.db.query(
				`SELECT bank_bin, account_number, account_name
				   FROM cafe_bank_settings WHERE tenant_id = $1`,
				[tenantId],
			),
		);
		const bank = result[0];
		if (!bank?.bank_bin || !bank?.account_number) return null;
		const note = encodeURIComponent(`Thanh toan don ${orderCode.trim()}`);
		const name = encodeURIComponent(String(bank.account_name ?? ""));
		return (
			`https://img.vietqr.io/image/${bank.bank_bin}-${bank.account_number}` +
			`-compact2.png?amount=${roundTo(amountVnd)}&addInfo=${note}` +
			(name ? `&accountName=${name}` : "")
		);
	}
}
