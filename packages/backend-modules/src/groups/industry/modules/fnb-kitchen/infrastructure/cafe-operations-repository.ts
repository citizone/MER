/**
 * Cafe operations repository: normalized Postgres tables (migration
 * 016-cafe-operations.sql) instead of the Google Sheets prototype.
 * All queries are tenant-scoped and parameterized; money is integer
 * VND; ingredient deduction and cashbook posting are idempotent at
 * the database level (unique partial indexes), so completing an
 * order or recording a payment twice cannot double-deduct or
 * double-post.
 */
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

export class CafeOperationsRepository {
	constructor(private readonly db: CafeDatabase) {}

	async upsertIngredient(tenantId: string, input: CafeIngredientInput) {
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
				Math.max(0, Math.round(input.unitCostVnd ?? 0)),
				input.supplierName?.trim() ?? "",
			],
		);
		return rows(result)[0] ?? null;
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

	async upsertRecipeLine(tenantId: string, line: CafeRecipeLine) {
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
		return rows(result)[0] ?? null;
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
				Math.round(input.amountVnd),
				input.method.trim(),
				input.orderCode?.trim() ?? "",
				input.paymentCode?.trim() ?? "",
				input.note?.trim() ?? "",
			],
		);
		return rows(result)[0] ?? null;
	}

	async openShift(
		tenantId: string,
		input: { code: string; openedBy?: string; openingCashVnd?: number },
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
				Math.max(0, Math.round(input.openingCashVnd ?? 0)),
			],
		);
		return rows(result)[0] ?? null;
	}

	async closeShift(
		tenantId: string,
		code: string,
		actualCashVnd: number,
	) {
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
			[tenantId, code.trim(), Math.round(actualCashVnd)],
		);
		return rows(result)[0] ?? null;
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
	) {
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
		return rows(result)[0] ?? null;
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
			`-compact2.png?amount=${Math.round(amountVnd)}&addInfo=${note}` +
			(name ? `&accountName=${name}` : "")
		);
	}
}
