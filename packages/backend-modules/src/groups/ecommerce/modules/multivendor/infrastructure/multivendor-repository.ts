import { ApiError, roundTo } from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";

/**
 * Multivendor marketplace repository: normalized Postgres tables
 * (migration 017-multivendor.sql). Sellers with KYC, commission
 * rules, an append-only seller ledger and payouts. Money is
 * integer VND; a sale split is recorded exactly once per
 * (tenant, order, seller) at the database level, and a payout
 * only moves forward pending -> approved -> paid.
 */
export interface MultivendorDatabase {
	query(sql: string, parameters?: unknown[]): Promise<unknown>;
}

export interface SellerInput {
	code: string;
	shopName: string;
	slug?: string;
	accountId?: string;
	description?: string;
	logoUrl?: string;
	vacationMode?: boolean;
	shippingFeeVnd?: number;
	freeShippingThresholdVnd?: number | null;
	ownerName?: string;
	phone?: string;
	email?: string;
	taxCode?: string;
	bankBin?: string;
	bankAccountNumber?: string;
	bankAccountName?: string;
	commissionPercent?: number;
}

const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,80}$/;
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidMvCode(value: unknown): value is string {
	return typeof value === "string" && CODE_PATTERN.test(value.trim());
}

function cleanText(value: unknown, max = 500): string {
	return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanMoney(value: unknown): number {
	const amount = roundTo(Number(value));
	return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function rows(result: unknown): Record<string, unknown>[] {
	return Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
}

function clampPercent(value: number): number {
	return Math.min(100, Math.max(0, Number(value) || 0));
}

export interface MultivendorCallOptions {
	actorId?: string;
	/** Internal: sub-order was created while KYC-approved; delivery
	 * still earns even if the seller was suspended afterwards. */
	recordSaleDespiteKyc?: boolean;
}

export class MultivendorRepository {
	constructor(
		private readonly db: MultivendorDatabase,
		private readonly auditStore?: AuditStore,
	) {}

	/**
	 * Shared append-only audit trail (AuditActivityModule), in
	 * addition to the mv_audit_log table below — decisions must be
	 * visible in the same trail as every other module. Bank account
	 * numbers are masked to last-4 before they reach the trail.
	 */
	private auditShared(
		tenantId: string,
		options: MultivendorCallOptions | undefined,
		action: string,
		objectType: string,
		objectId: string,
		before?: Record<string, unknown>,
		after?: Record<string, unknown>,
		metadata?: Record<string, unknown>,
	): void {
		try {
			this.auditStore?.append({
				tenantId,
				actorId: options?.actorId || "system",
				action,
				objectType,
				objectId,
				before,
				after,
				metadata,
			});
		} catch {
			/* audit must never break a marketplace flow */
		}
	}

	private sellerSnapshot(
		row: Record<string, unknown>,
	): Record<string, unknown> {
		const bank = cleanText(row.bank_account_number, 64);
		return {
			code: row.code ?? null,
			shopName: row.shop_name ?? null,
			kycStatus: row.kyc_status ?? null,
			kycNote: row.kyc_note ?? null,
			commissionPercent:
				row.commission_percent == null
					? null
					: Number(row.commission_percent),
			bankBin: row.bank_bin ?? null,
			bankLast4: bank ? bank.slice(-4) : null,
			vacationMode: row.vacation_mode ?? null,
		};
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

	async registerSeller(
		tenantId: string,
		input: SellerInput,
		options?: MultivendorCallOptions,
	) {
		if (!isValidMvCode(input?.code) || !cleanText(input?.shopName, 200)) {
			return null;
		}
		const slug = cleanText(input.slug, 81).toLowerCase();
		if (slug && !SLUG_PATTERN.test(slug)) return null;
		const accountId = cleanText(input.accountId, 36);
		if (accountId && !UUID_PATTERN.test(accountId)) return null;
		const commissionPercent = Number(input.commissionPercent ?? 0);
		if (
			!Number.isFinite(commissionPercent) ||
			commissionPercent < 0 ||
			commissionPercent > 100
		) {
			return null;
		}
		const beforeSeller = await this.beforeRow(
			`SELECT * FROM mv_sellers WHERE tenant_id = $1 AND code = $2`,
			[tenantId, input.code.trim()],
		);
		const result = await this.db.query(
			`INSERT INTO mv_sellers
			   (tenant_id, code, shop_name, owner_name, phone, email,
			    tax_code, bank_bin, bank_account_number, bank_account_name,
			    commission_percent, slug, account_id, description,
			    logo_url, vacation_mode, shipping_fee_vnd,
			    free_shipping_threshold_vnd)
			 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,
			         $16,$17,$18)
			 ON CONFLICT (tenant_id, code) DO UPDATE SET
			   shop_name = EXCLUDED.shop_name,
			   owner_name = EXCLUDED.owner_name, phone = EXCLUDED.phone,
			   email = EXCLUDED.email, tax_code = EXCLUDED.tax_code,
			   bank_bin = EXCLUDED.bank_bin,
			   bank_account_number = EXCLUDED.bank_account_number,
			   bank_account_name = EXCLUDED.bank_account_name,
			   commission_percent = EXCLUDED.commission_percent,
			   slug = CASE WHEN EXCLUDED.slug <> '' THEN EXCLUDED.slug
			               ELSE mv_sellers.slug END,
			   account_id = COALESCE(EXCLUDED.account_id,
			                         mv_sellers.account_id),
			   description = EXCLUDED.description,
			   logo_url = EXCLUDED.logo_url,
			   vacation_mode = EXCLUDED.vacation_mode,
			   shipping_fee_vnd = EXCLUDED.shipping_fee_vnd,
			   free_shipping_threshold_vnd =
			     EXCLUDED.free_shipping_threshold_vnd,
			   updated_at = now()
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				cleanText(input.shopName, 200),
				cleanText(input.ownerName, 200),
				cleanText(input.phone, 32),
				cleanText(input.email, 200),
				cleanText(input.taxCode, 32),
				cleanText(input.bankBin, 16),
				cleanText(input.bankAccountNumber, 64),
				cleanText(input.bankAccountName, 200),
				commissionPercent,
				slug,
				accountId || null,
				cleanText(input.description, 2000),
				cleanText(input.logoUrl, 500),
				input.vacationMode === true,
				cleanMoney(input.shippingFeeVnd),
				input.freeShippingThresholdVnd == null
					? null
					: cleanMoney(input.freeShippingThresholdVnd),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				beforeSeller
					? "multivendor.seller.updated"
					: "multivendor.seller.registered",
				"mv-seller",
				String(saved.id ?? saved.code ?? input.code.trim()),
				beforeSeller ? this.sellerSnapshot(beforeSeller) : undefined,
				this.sellerSnapshot(saved),
				{ sellerCode: String(saved.code ?? input.code.trim()) },
			);
		}
		return saved;
	}

	async audit(
		tenantId: string,
		actorId: string,
		action: string,
		entity: string,
		entityCode: string,
		detail = "",
	) {
		await this.db
			.query(
				`INSERT INTO mv_audit_log
				   (tenant_id, actor_id, action, entity, entity_code, detail)
				 VALUES ($1,$2,$3,$4,$5,$6)`,
				[
					tenantId,
					cleanText(actorId, 100),
					cleanText(action, 80),
					cleanText(entity, 80),
					cleanText(entityCode, 100),
					cleanText(detail, 500),
				],
			)
			.catch(() => undefined);
	}

	async listAuditLog(tenantId: string) {
		return rows(
			await this.db.query(
				`SELECT * FROM mv_audit_log WHERE tenant_id = $1
				  ORDER BY created_at DESC LIMIT 200`,
				[tenantId],
			),
		);
	}

	async listSellers(tenantId: string, kycStatus?: string) {
		return rows(
			await this.db.query(
				`SELECT s.*,
				        COALESCE(SUM(l.net_vnd), 0) AS balance_vnd
				   FROM mv_sellers s
				   LEFT JOIN mv_ledger l
				     ON l.seller_id = s.id AND l.tenant_id = s.tenant_id
				  WHERE s.tenant_id = $1
				    AND ($2::text IS NULL OR s.kyc_status = $2)
				  GROUP BY s.id
				  ORDER BY s.created_at DESC`,
				[tenantId, kycStatus?.trim() || null],
			),
		);
	}

	/** KYC decision: approve, reject or suspend a seller. */
	async decideKyc(
		tenantId: string,
		code: string,
		decision: "approved" | "rejected" | "suspended",
		note?: string,
		options?: MultivendorCallOptions,
	) {
		if (!["approved", "rejected", "suspended"].includes(decision)) {
			return null;
		}
		const beforeSeller = await this.beforeRow(
			`SELECT * FROM mv_sellers WHERE tenant_id = $1 AND code = $2`,
			[tenantId, cleanText(code, 64)],
		);
		const result = await this.db.query(
			`UPDATE mv_sellers
			    SET kyc_status = $3, kyc_note = $4, updated_at = now()
			  WHERE tenant_id = $1 AND code = $2
			  RETURNING *`,
			[tenantId, cleanText(code, 64), decision, cleanText(note, 1000)],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.seller.kyc-decided",
				"mv-seller",
				String(saved.id ?? code),
				beforeSeller
					? this.sellerSnapshot(beforeSeller)
					: { kycStatus: null },
				this.sellerSnapshot(saved),
				{
					sellerCode: cleanText(code, 64),
					decision,
					reason: cleanText(note, 1000) || null,
				},
			);
		}
		return saved;
	}

	async setCommissionRule(
		tenantId: string,
		categorySlug: string,
		commissionPercent: number,
		options?: MultivendorCallOptions,
	) {
		const slug = cleanText(categorySlug, 120).toLowerCase();
		const percent = Number(commissionPercent);
		if (
			!slug ||
			!Number.isFinite(percent) ||
			percent < 0 ||
			percent > 100
		) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"categorySlug is required and commissionPercent must be between 0 and 100",
				400,
				{
					fields: [
						...(!slug
							? [
									{
										field: "categorySlug",
										code: "REQUIRED",
										message: "categorySlug is required",
									},
								]
							: []),
						...(!Number.isFinite(percent) ||
						percent < 0 ||
						percent > 100
							? [
									{
										field: "commissionPercent",
										code: "INVALID_PERCENT",
										message:
											"commissionPercent must be between 0 and 100",
									},
								]
							: []),
					],
				},
			);
		}
		const beforeRule = await this.beforeRow(
			`SELECT * FROM mv_commission_rules
			  WHERE tenant_id = $1 AND category_slug = $2`,
			[tenantId, slug],
		);
		const result = await this.db.query(
			`INSERT INTO mv_commission_rules
			   (tenant_id, category_slug, commission_percent)
			 VALUES ($1, $2, $3)
			 ON CONFLICT (tenant_id, category_slug) DO UPDATE SET
			   commission_percent = EXCLUDED.commission_percent,
			   updated_at = now()
			 RETURNING *`,
			[tenantId, slug, clampPercent(percent)],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.commission-rule.updated",
				"mv-commission-rule",
				String(saved.id ?? slug),
				beforeRule
					? {
							categorySlug: slug,
							commissionPercent: Number(
								beforeRule.commission_percent,
							),
						}
					: undefined,
				{
					categorySlug: slug,
					commissionPercent: clampPercent(percent),
				},
			);
		}
		return saved;
	}

	async listCommissionRules(tenantId: string) {
		return rows(
			await this.db.query(
				`SELECT * FROM mv_commission_rules
				  WHERE tenant_id = $1 ORDER BY category_slug ASC`,
				[tenantId],
			),
		);
	}

	/**
	 * Record one order's sale for a seller and split the money:
	 * gross -> platform commission -> seller net. Commission percent
	 * resolves category rule first, then the seller's own percent.
	 * Only KYC-approved sellers earn; recording twice is a no-op.
	 */
	async recordSale(
		tenantId: string,
		input: {
			sellerCode: string;
			orderCode: string;
			grossVnd: number;
			categorySlug?: string;
		},
		options?: MultivendorCallOptions,
	) {
		const gross = cleanMoney(input?.grossVnd);
		if (
			!gross ||
			!isValidMvCode(input?.sellerCode) ||
			!cleanText(input?.orderCode, 100)
		) {
			return null;
		}
		const result = await this.db.query(
			`WITH seller AS (
			   SELECT id, commission_percent FROM mv_sellers
			    WHERE tenant_id = $1 AND code = $2
			      AND (kyc_status = 'approved' OR $6::boolean)
			 ), rule AS (
			   SELECT commission_percent FROM mv_commission_rules
			    WHERE tenant_id = $1 AND category_slug = $5
			 ), calc AS (
			   SELECT s.id AS seller_id,
			          COALESCE((SELECT commission_percent FROM rule),
			                   s.commission_percent) AS percent
			     FROM seller s
			 )
			 INSERT INTO mv_ledger
			   (tenant_id, seller_id, order_code, entry_type,
			    gross_vnd, commission_vnd, net_vnd, note)
			 SELECT $1, seller_id, $3, 'sale', $4,
			        ROUND($4 * percent / 100)::bigint,
			        $4 - ROUND($4 * percent / 100)::bigint,
			        'Commission ' || percent || '%'
			   FROM calc
			 ON CONFLICT DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				input.sellerCode.trim(),
				cleanText(input.orderCode, 100),
				gross,
				cleanText(input.categorySlug, 120).toLowerCase(),
				options?.recordSaleDespiteKyc === true,
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.ledger.sale-recorded",
				"mv-ledger-entry",
				String(saved.id ?? input.orderCode),
				undefined,
				{
					sellerCode: input.sellerCode.trim(),
					orderCode: cleanText(input.orderCode, 100),
					grossVnd: Number(saved.gross_vnd ?? gross),
					commissionVnd: Number(saved.commission_vnd ?? 0),
					netVnd: Number(saved.net_vnd ?? 0),
				},
			);
		}
		return saved;
	}

	/**
	 * Refund reverses a sale proportionally: the buyer amount is a
	 * gross refund, so the seller net and the platform commission
	 * are each reversed in the sale's own ratio (a full return that
	 * also includes shipping clamps to the remaining sale gross and
	 * reverses the whole remaining net + commission instead of
	 * silently recording nothing). Cumulative refunds can never
	 * exceed the sale, and an idempotency key records exactly once.
	 */
	async recordRefund(
		tenantId: string,
		input: {
			sellerCode: string;
			orderCode: string;
			amountVnd: number;
			idempotencyKey?: string;
		},
		options?: MultivendorCallOptions,
	) {
		const amount = cleanMoney(input.amountVnd);
		if (!amount || !isValidMvCode(input.sellerCode)) return null;
		const result = await this.db.query(
			`WITH seller AS (
			   SELECT id FROM mv_sellers
			    WHERE tenant_id = $1 AND code = $2
			 ), totals AS (
			   SELECT
			     COALESCE(SUM(gross_vnd)
			       FILTER (WHERE entry_type = 'sale'), 0) AS sale_gross,
			     COALESCE(SUM(commission_vnd)
			       FILTER (WHERE entry_type = 'sale'), 0) AS sale_commission,
			     COALESCE(-SUM(gross_vnd)
			       FILTER (WHERE entry_type = 'refund'), 0) AS refunded_gross,
			     COALESCE(-SUM(commission_vnd)
			       FILTER (WHERE entry_type = 'refund'), 0)
			       AS refunded_commission
			     FROM mv_ledger, seller
			    WHERE mv_ledger.tenant_id = $1
			      AND mv_ledger.seller_id = seller.id
			      AND mv_ledger.order_code = $3
			      AND mv_ledger.entry_type IN ('sale', 'refund')
			 ), calc AS (
			   SELECT seller.id AS seller_id,
			          LEAST($4::bigint,
			                GREATEST(t.sale_gross - t.refunded_gross, 0))
			            AS gross_refund,
			          CASE
			            WHEN $4 >= t.sale_gross - t.refunded_gross
			              THEN GREATEST(
			                     t.sale_commission - t.refunded_commission, 0)
			            WHEN t.sale_gross > 0
			              THEN LEAST(
			                     GREATEST(
			                       t.sale_commission - t.refunded_commission, 0),
			                     ROUND($4::numeric * t.sale_commission
			                           / t.sale_gross)::bigint)
			            ELSE 0
			          END AS commission_reversal
			     FROM seller, totals t
			 )
			 INSERT INTO mv_ledger
			   (tenant_id, seller_id, order_code, entry_type,
			    gross_vnd, commission_vnd, net_vnd, note, idempotency_key)
			 SELECT $1, seller_id, $3, 'refund',
			        -gross_refund, -commission_reversal,
			        -(gross_refund - commission_reversal), 'Refund', $5
			   FROM calc
			  WHERE gross_refund > 0
			 ON CONFLICT DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				input.sellerCode.trim(),
				cleanText(input.orderCode, 100),
				amount,
				cleanText(input.idempotencyKey, 120),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.ledger.refund-recorded",
				"mv-ledger-entry",
				String(saved.id ?? input.orderCode),
				undefined,
				{
					sellerCode: input.sellerCode.trim(),
					orderCode: cleanText(input.orderCode, 100),
					amountVnd: Math.abs(Number(saved.gross_vnd ?? amount)),
					commissionReversalVnd: Math.abs(
						Number(saved.commission_vnd ?? 0),
					),
					netVnd: Number(saved.net_vnd ?? 0),
				},
			);
		}
		return saved;
	}

	async sellerBalance(tenantId: string, sellerCode: string) {
		const result = rows(
			await this.db.query(
				`SELECT s.code, s.shop_name, s.kyc_status,
				        COALESCE(SUM(l.gross_vnd), 0) AS gross_vnd,
				        COALESCE(SUM(l.commission_vnd), 0) AS commission_vnd,
				        COALESCE(SUM(l.net_vnd), 0) AS balance_vnd
				   FROM mv_sellers s
				   LEFT JOIN mv_ledger l
				     ON l.seller_id = s.id AND l.tenant_id = s.tenant_id
				  WHERE s.tenant_id = $1 AND s.code = $2
				  GROUP BY s.id`,
				[tenantId, cleanText(sellerCode, 64)],
			),
		);
		return result[0] ?? null;
	}

	async listLedger(tenantId: string, sellerCode: string) {
		return rows(
			await this.db.query(
				`SELECT l.* FROM mv_ledger l
				   JOIN mv_sellers s
				     ON s.id = l.seller_id AND s.tenant_id = l.tenant_id
				  WHERE l.tenant_id = $1 AND s.code = $2
				  ORDER BY l.created_at DESC LIMIT 200`,
				[tenantId, cleanText(sellerCode, 64)],
			),
		);
	}

	/**
	 * Payout request: amount must not exceed the seller balance.
	 * The balance check and insert happen in one statement.
	 */
	async requestPayout(
		tenantId: string,
		input: { sellerCode: string; code: string; amountVnd: number },
		options?: MultivendorCallOptions,
	) {
		const amount = cleanMoney(input?.amountVnd);
		if (
			!amount ||
			!isValidMvCode(input?.sellerCode) ||
			!isValidMvCode(input?.code)
		) {
			return null;
		}
		const result = await this.db.query(
			`WITH seller AS (
			   SELECT s.*,
			          COALESCE((SELECT SUM(net_vnd) FROM mv_ledger
			                     WHERE seller_id = s.id
			                       AND tenant_id = s.tenant_id), 0)
			          - COALESCE((SELECT SUM(amount_vnd) FROM mv_payouts
			                       WHERE seller_id = s.id
			                         AND tenant_id = s.tenant_id
			                         AND status IN ('pending', 'approved')), 0)
			            AS balance_vnd
			     FROM mv_sellers s
			    WHERE s.tenant_id = $1 AND s.code = $2
			      AND s.kyc_status = 'approved'
			 )
			 INSERT INTO mv_payouts
			   (tenant_id, seller_id, code, amount_vnd, bank_bin,
			    bank_account_number, bank_account_name)
			 SELECT $1, id, $3, $4, bank_bin, bank_account_number,
			        bank_account_name
			   FROM seller WHERE balance_vnd >= $4
			 ON CONFLICT (tenant_id, code) DO NOTHING
			 RETURNING *`,
			[tenantId, input.sellerCode.trim(), input.code.trim(), amount],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			const bank = cleanText(saved.bank_account_number, 64);
			this.auditShared(
				tenantId,
				options,
				"multivendor.payout.requested",
				"mv-payout",
				String(saved.id ?? input.code.trim()),
				undefined,
				{
					code: input.code.trim(),
					sellerCode: input.sellerCode.trim(),
					amountVnd: amount,
					status: String(saved.status ?? "pending"),
					bankLast4: bank ? bank.slice(-4) : null,
				},
			);
		}
		return saved;
	}

	/** Approve then pay; paying writes the negative ledger entry. */
	async decidePayout(
		tenantId: string,
		code: string,
		decision: "approved" | "paid" | "rejected",
		options?: MultivendorCallOptions,
	) {
		if (!["approved", "paid", "rejected"].includes(decision)) return null;
		if (decision === "paid") {
			const result = await this.db.query(
				`WITH paid AS (
				   UPDATE mv_payouts
				      SET status = 'paid', paid_at = now()
				    WHERE tenant_id = $1 AND code = $2
				      AND status = 'approved'
				    RETURNING *
				 ), entry AS (
				   INSERT INTO mv_ledger
				     (tenant_id, seller_id, order_code, entry_type,
				      gross_vnd, commission_vnd, net_vnd, note)
				   SELECT tenant_id, seller_id, code, 'payout',
				          0, 0, -amount_vnd, 'Payout ' || code
				     FROM paid
				   RETURNING id
				 )
				 SELECT * FROM paid`,
				[tenantId, cleanText(code, 64)],
			);
			const savedPaid = rows(result)[0] ?? null;
			if (savedPaid) {
				this.auditShared(
					tenantId,
					options,
					"multivendor.payout.decided",
					"mv-payout",
					String(savedPaid.id ?? code),
					{ status: "approved" },
					{
						code: cleanText(code, 64),
						status: "paid",
						amountVnd: Number(savedPaid.amount_vnd ?? 0),
					},
					{ decision },
				);
			}
			return savedPaid;
		}
		const from =
			decision === "approved" ? ["pending"] : ["pending", "approved"];
		const result = await this.db.query(
			`WITH prev AS (
			   SELECT status AS prev_status FROM mv_payouts
			    WHERE tenant_id = $1 AND code = $2
			      AND status = ANY($4::text[])
			 )
			 UPDATE mv_payouts p SET status = $3
			   FROM prev
			  WHERE p.tenant_id = $1 AND p.code = $2
			    AND p.status = prev.prev_status
			  RETURNING p.*, prev.prev_status`,
			[tenantId, cleanText(code, 64), decision, from],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.payout.decided",
				"mv-payout",
				String(saved.id ?? code),
				{ status: String(saved.prev_status ?? from[0]) },
				{
					code: cleanText(code, 64),
					status: decision,
					amountVnd: Number(saved.amount_vnd ?? 0),
				},
				{ decision },
			);
		}
		return saved;
	}

	async listPayouts(tenantId: string, status?: string, sellerCode?: string) {
		return rows(
			await this.db.query(
				`SELECT p.*, s.code AS seller_code, s.shop_name
				   FROM mv_payouts p
				   JOIN mv_sellers s
				     ON s.id = p.seller_id AND s.tenant_id = p.tenant_id
				  WHERE p.tenant_id = $1
				    AND ($2::text IS NULL OR p.status = $2)
				    AND ($3::text IS NULL OR s.code = $3)
				  ORDER BY p.requested_at DESC LIMIT 200`,
				[
					tenantId,
					status?.trim() || null,
					cleanText(sellerCode, 64) || null,
				],
			),
		);
	}

	/** Marketplace report: sellers, gross, commission, payout owed. */
	async report(tenantId: string) {
		const result = rows(
			await this.db.query(
				`SELECT
				   (SELECT count(*) FROM mv_sellers
				     WHERE tenant_id = $1) AS sellers,
				   (SELECT count(*) FROM mv_sellers
				     WHERE tenant_id = $1
				       AND kyc_status = 'approved') AS sellers_approved,
				   (SELECT count(*) FROM mv_sellers
				     WHERE tenant_id = $1
				       AND kyc_status = 'pending') AS sellers_pending_kyc,
				   COALESCE((SELECT SUM(gross_vnd) FROM mv_ledger
				     WHERE tenant_id = $1
				       AND entry_type IN ('sale', 'refund')), 0)
				     AS gross_vnd,
				   COALESCE((SELECT SUM(commission_vnd) FROM mv_ledger
				     WHERE tenant_id = $1
				       AND entry_type IN ('sale', 'refund')), 0)
				     AS commission_vnd,
				   COALESCE((SELECT SUM(net_vnd) FROM mv_ledger
				     WHERE tenant_id = $1), 0) AS payout_owed_vnd,
				   COALESCE((SELECT SUM(amount_vnd) FROM mv_payouts
				     WHERE tenant_id = $1 AND status = 'pending'), 0)
				     AS payout_pending_vnd`,
				[tenantId],
			),
		);
		return result[0] ?? null;
	}

	// ── Seller catalog listings (approval) ──────────────────────────

	/**
	 * A KYC-approved seller submits a catalog product (by SKU) as its
	 * listing. The product keeps living in catalog_products (single
	 * source of truth); this only records ownership + approval state.
	 * A product already owned by another seller cannot be taken over:
	 * the unique (tenant, product) index makes the insert a no-op and
	 * the caller gets null. Resubmitting own rejected listing returns
	 * it to pending; an approved listing is left untouched.
	 */
	async submitSellerProduct(
		tenantId: string,
		input: { sellerCode: string; productSku: string },
		options?: MultivendorCallOptions,
	) {
		if (!isValidMvCode(input.sellerCode)) return null;
		const result = await this.db.query(
			`INSERT INTO mv_seller_products
			   (tenant_id, seller_id, product_id, status)
			 SELECT $1, s.id, p.id, 'pending'
			   FROM mv_sellers s
			   JOIN catalog_products p
			     ON p.tenant_id = s.tenant_id AND p.sku = $3
			    AND p.status = 'active'
			  WHERE s.tenant_id = $1 AND s.code = $2
			    AND s.kyc_status = 'approved'
			 ON CONFLICT (tenant_id, product_id) DO UPDATE SET
			   status = 'pending', note = '', submitted_at = now(),
			   decided_at = NULL, updated_at = now()
			 WHERE mv_seller_products.seller_id = EXCLUDED.seller_id
			   AND mv_seller_products.status IN ('rejected', 'suspended')
			 RETURNING *`,
			[
				tenantId,
				input.sellerCode.trim(),
				cleanText(input.productSku, 64).toUpperCase(),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.seller-product.submitted",
				"mv-seller-product",
				String(
					saved.id ?? cleanText(input.productSku, 64).toUpperCase(),
				),
				undefined,
				{
					sellerCode: input.sellerCode.trim(),
					productSku: cleanText(input.productSku, 64).toUpperCase(),
					status: String(saved.status ?? "pending"),
				},
			);
		}
		return saved;
	}

	/** Marketplace decision on a listing; never by the seller itself
	 * (the route requires multivendor.manage, seller routes are
	 * scoped by account and cannot reach this method). */
	async decideSellerProduct(
		tenantId: string,
		productSku: string,
		decision: "approved" | "rejected" | "suspended",
		note?: string,
		options?: MultivendorCallOptions,
	) {
		if (!["approved", "rejected", "suspended"].includes(decision)) {
			return null;
		}
		const from = decision === "suspended" ? "approved" : "pending";
		const result = await this.db.query(
			`UPDATE mv_seller_products sp
			    SET status = $3, note = $4, decided_at = now(),
			        updated_at = now()
			   FROM catalog_products p
			  WHERE sp.tenant_id = $1 AND sp.product_id = p.id
			    AND p.tenant_id = sp.tenant_id AND p.sku = $2
			    AND sp.status = $5
			  RETURNING sp.*`,
			[
				tenantId,
				cleanText(productSku, 64).toUpperCase(),
				decision,
				cleanText(note),
				from,
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.seller-product.decided",
				"mv-seller-product",
				String(saved.id ?? cleanText(productSku, 64).toUpperCase()),
				{ status: from },
				{
					productSku: cleanText(productSku, 64).toUpperCase(),
					status: decision,
				},
				{ decision, reason: cleanText(note) || null },
			);
		}
		return saved;
	}

	async listSellerProducts(
		tenantId: string,
		filter: { sellerCode?: string; status?: string } = {},
	) {
		return rows(
			await this.db.query(
				`SELECT sp.id, sp.status, sp.note, sp.submitted_at,
				        sp.decided_at, s.code AS seller_code, s.shop_name,
				        p.sku AS product_sku, p.name AS product_name,
				        p.slug AS product_slug, p.category_id,
				        (SELECT MIN(v.price) FROM catalog_product_variants v
				          WHERE v.tenant_id = p.tenant_id
				            AND v.product_id = p.id
				            AND v.status = 'active') AS price_vnd
				   FROM mv_seller_products sp
				   JOIN mv_sellers s
				     ON s.id = sp.seller_id AND s.tenant_id = sp.tenant_id
				   JOIN catalog_products p
				     ON p.id = sp.product_id AND p.tenant_id = sp.tenant_id
				  WHERE sp.tenant_id = $1
				    AND ($2::text IS NULL OR s.code = $2)
				    AND ($3::text IS NULL OR sp.status = $3)
				  ORDER BY sp.created_at DESC LIMIT 500`,
				[
					tenantId,
					cleanText(filter.sellerCode, 64) || null,
					cleanText(filter.status, 32) || null,
				],
			),
		);
	}

	// ── Public shop storefront (fail-closed, allowlist) ─────────────

	async listPublicShops(tenantId: string) {
		return rows(
			await this.db.query(
				`SELECT s.code, s.slug, s.shop_name, s.description,
				        s.logo_url, s.vacation_mode,
				        s.shipping_fee_vnd,
				        s.free_shipping_threshold_vnd,
				        COALESCE((SELECT ROUND(AVG(r.rating), 2)
				                    FROM mv_seller_reviews r
				                   WHERE r.tenant_id = s.tenant_id
				                     AND r.seller_id = s.id), 0) AS rating,
				        (SELECT count(*) FROM mv_seller_reviews r
				          WHERE r.tenant_id = s.tenant_id
				            AND r.seller_id = s.id) AS review_count,
				        (SELECT count(*) FROM mv_seller_products sp
				          WHERE sp.tenant_id = s.tenant_id
				            AND sp.seller_id = s.id
				            AND sp.status = 'approved') AS product_count
				   FROM mv_sellers s
				  WHERE s.tenant_id = $1 AND s.kyc_status = 'approved'
				    AND s.slug <> ''
				  ORDER BY s.shop_name ASC LIMIT 200`,
				[tenantId],
			),
		);
	}

	/**
	 * One public shop with its sellable products. A product appears
	 * only when the listing is approved, the seller is KYC-approved,
	 * the catalog product is active, explicitly published
	 * (storefront.publishStatus = 'published'; absent means draft),
	 * not a seed/demo SKU, and has an active priced variant. Only
	 * allowlisted fields leave the database: no bank, tax, phone,
	 * email, cost or raw stock.
	 */
	async publicShop(tenantId: string, slug: string) {
		const shop = rows(
			await this.db.query(
				`SELECT s.code, s.slug, s.shop_name, s.description,
				        s.logo_url, s.vacation_mode,
				        s.shipping_fee_vnd,
				        s.free_shipping_threshold_vnd,
				        COALESCE((SELECT ROUND(AVG(r.rating), 2)
				                    FROM mv_seller_reviews r
				                   WHERE r.tenant_id = s.tenant_id
				                     AND r.seller_id = s.id), 0) AS rating,
				        (SELECT count(*) FROM mv_seller_reviews r
				          WHERE r.tenant_id = s.tenant_id
				            AND r.seller_id = s.id) AS review_count
				   FROM mv_sellers s
				  WHERE s.tenant_id = $1 AND s.slug = $2
				    AND s.kyc_status = 'approved'`,
				[tenantId, cleanText(slug, 81).toLowerCase()],
			),
		)[0];
		if (!shop) return null;
		const products = rows(
			await this.db.query(
				`SELECT p.sku, p.name, p.slug, p.category_id, p.brand_name,
				        (SELECT MIN(v.price)
				           FROM catalog_product_variants v
				          WHERE v.tenant_id = p.tenant_id
				            AND v.product_id = p.id
				            AND v.status = 'active' AND v.price > 0)
				          AS price_vnd,
				        (SELECT MIN(v.compare_at_price)
				           FROM catalog_product_variants v
				          WHERE v.tenant_id = p.tenant_id
				            AND v.product_id = p.id
				            AND v.status = 'active'
				            AND v.compare_at_price > 0)
				          AS compare_at_price_vnd
				   FROM mv_seller_products sp
				   JOIN mv_sellers s
				     ON s.id = sp.seller_id AND s.tenant_id = sp.tenant_id
				   JOIN catalog_products p
				     ON p.id = sp.product_id AND p.tenant_id = sp.tenant_id
				  WHERE sp.tenant_id = $1 AND s.slug = $2
				    AND s.kyc_status = 'approved'
				    AND sp.status = 'approved'
				    AND p.status = 'active'
				    AND p.storefront ->> 'publishStatus' = 'published'
				    AND p.sku !~* '^(MER-DEMO-|SEED-|MER-REAL-|MER-[A-Z0-9]+-[0-9]{4}(-[A-Z0-9]+)?$)'
				    AND EXISTS (SELECT 1 FROM catalog_product_variants v
				                 WHERE v.tenant_id = p.tenant_id
				                   AND v.product_id = p.id
				                   AND v.status = 'active' AND v.price > 0)
				  ORDER BY p.name ASC LIMIT 500`,
				[tenantId, cleanText(slug, 81).toLowerCase()],
			),
		);
		return { shop, products };
	}

	// ── Sub-orders: split one parent order per seller ───────────────

	/**
	 * Split a parent order into one sub-order per seller. Prices are
	 * read from the catalog (default variant, else cheapest active
	 * variant) — never from the client. Items whose product has no
	 * approved seller listing are returned as `unassigned` so the
	 * platform's own fulfilment keeps them; nothing is invented.
	 * Retrying with the same parent order code returns the existing
	 * sub-orders (unique tenant+parent+seller), never duplicates.
	 */
	async splitOrder(
		tenantId: string,
		input: {
			parentOrderCode: string;
			items: { sku: string; quantity: number }[];
			buyerName?: string;
			buyerPhone?: string;
			shippingAddress?: string;
		},
		options?: MultivendorCallOptions,
	) {
		const parent = cleanText(input.parentOrderCode, 100);
		if (!parent || !Array.isArray(input.items) || !input.items.length) {
			return null;
		}
		const wanted = new Map<string, number>();
		for (const item of input.items.slice(0, 200)) {
			const sku = cleanText(item?.sku, 64).toUpperCase();
			const quantity = Math.floor(Number(item?.quantity));
			if (!sku || !Number.isFinite(quantity) || quantity <= 0) continue;
			wanted.set(sku, Math.min(9999, (wanted.get(sku) ?? 0) + quantity));
		}
		if (!wanted.size) return null;
		const priced = rows(
			await this.db.query(
				`SELECT p.id AS product_id, p.sku, p.name AS product_name,
				        p.category_id, s.id AS seller_id,
				        s.code AS seller_code, s.shipping_fee_vnd,
				        s.free_shipping_threshold_vnd,
				        (SELECT v.price FROM catalog_product_variants v
				          WHERE v.tenant_id = p.tenant_id
				            AND v.product_id = p.id
				            AND v.status = 'active' AND v.price > 0
				          ORDER BY v.is_default DESC, v.price ASC
				          LIMIT 1) AS unit_price_vnd
				   FROM catalog_products p
				   JOIN mv_seller_products sp
				     ON sp.tenant_id = p.tenant_id
				    AND sp.product_id = p.id AND sp.status = 'approved'
				   JOIN mv_sellers s
				     ON s.id = sp.seller_id AND s.tenant_id = sp.tenant_id
				    AND s.kyc_status = 'approved'
				    AND s.vacation_mode = false
				  WHERE p.tenant_id = $1 AND p.status = 'active'
				    AND p.sku = ANY($2::text[])`,
				[tenantId, [...wanted.keys()]],
			),
		);
		const bySeller = new Map<string, Record<string, unknown>[]>();
		const assigned = new Set<string>();
		for (const row of priced) {
			const sku = String(row.sku);
			if (row.unit_price_vnd == null) continue;
			assigned.add(sku);
			const key = String(row.seller_code);
			bySeller.set(key, [...(bySeller.get(key) ?? []), row]);
		}
		const subOrders: Record<string, unknown>[] = [];
		for (const [sellerCode, lines] of bySeller) {
			const subtotal = lines.reduce(
				(sum, line) =>
					sum +
					Number(line.unit_price_vnd) *
						(wanted.get(String(line.sku)) ?? 0),
				0,
			);
			const threshold = lines[0]?.free_shipping_threshold_vnd;
			const shipping =
				threshold != null && subtotal >= Number(threshold)
					? 0
					: Number(lines[0]?.shipping_fee_vnd ?? 0);
			const code = `${parent}-${sellerCode}`.slice(0, 100);
			const inserted = rows(
				await this.db.query(
					`INSERT INTO mv_sub_orders
					   (tenant_id, code, parent_order_code, seller_id,
					    subtotal_vnd, shipping_fee_vnd, total_vnd,
					    buyer_name, buyer_phone, shipping_address)
					 SELECT $1, $2, $3, id, $5, $6, $5 + $6, $7, $8, $9
					   FROM mv_sellers
					  WHERE tenant_id = $1 AND code = $4
					 ON CONFLICT (tenant_id, parent_order_code, seller_id)
					 DO NOTHING
					 RETURNING *`,
					[
						tenantId,
						code,
						parent,
						sellerCode,
						subtotal,
						shipping,
						cleanText(input.buyerName, 200),
						cleanText(input.buyerPhone, 32),
						cleanText(input.shippingAddress, 500),
					],
				),
			)[0];
			const subOrder =
				inserted ??
				rows(
					await this.db.query(
						`SELECT so.* FROM mv_sub_orders so
						   JOIN mv_sellers s ON s.id = so.seller_id
						  WHERE so.tenant_id = $1
						    AND so.parent_order_code = $2
						    AND s.code = $3`,
						[tenantId, parent, sellerCode],
					),
				)[0];
			if (!subOrder) continue;
			for (const line of inserted ? lines : []) {
				const quantity = wanted.get(String(line.sku)) ?? 0;
				const unitPrice = Number(line.unit_price_vnd);
				await this.db.query(
					`INSERT INTO mv_sub_order_items
					   (tenant_id, sub_order_id, product_id, sku,
					    product_name, quantity, unit_price_vnd,
					    line_total_vnd)
					 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
					 ON CONFLICT (tenant_id, sub_order_id, sku) DO NOTHING`,
					[
						tenantId,
						subOrder.id,
						line.product_id,
						line.sku,
						line.product_name,
						quantity,
						unitPrice,
						unitPrice * quantity,
					],
				);
			}
			if (inserted) {
				this.auditShared(
					tenantId,
					options,
					"multivendor.sub-order.created",
					"mv-sub-order",
					String(subOrder.id ?? code),
					undefined,
					{
						code,
						parentOrderCode: parent,
						sellerCode,
						subtotalVnd: subtotal,
						shippingFeeVnd: shipping,
						totalVnd: subtotal + shipping,
						status: String(subOrder.status ?? "pending"),
					},
				);
			}
			subOrders.push({ ...subOrder, seller_code: sellerCode });
		}
		return {
			parentOrderCode: parent,
			subOrders,
			unassignedSkus: [...wanted.keys()].filter(
				(sku) => !assigned.has(sku),
			),
		};
	}

	async listSubOrders(
		tenantId: string,
		filter: { sellerCode?: string; status?: string } = {},
	) {
		return rows(
			await this.db.query(
				`SELECT so.*, s.code AS seller_code, s.shop_name,
				        (SELECT count(*) FROM mv_sub_order_items i
				          WHERE i.tenant_id = so.tenant_id
				            AND i.sub_order_id = so.id) AS item_count
				   FROM mv_sub_orders so
				   JOIN mv_sellers s
				     ON s.id = so.seller_id AND s.tenant_id = so.tenant_id
				  WHERE so.tenant_id = $1
				    AND ($2::text IS NULL OR s.code = $2)
				    AND ($3::text IS NULL OR so.status = $3)
				  ORDER BY so.created_at DESC LIMIT 500`,
				[
					tenantId,
					cleanText(filter.sellerCode, 64) || null,
					cleanText(filter.status, 32) || null,
				],
			),
		);
	}

	async subOrderDetail(tenantId: string, code: string) {
		const subOrder = rows(
			await this.db.query(
				`SELECT so.*, s.code AS seller_code, s.shop_name
				   FROM mv_sub_orders so
				   JOIN mv_sellers s
				     ON s.id = so.seller_id AND s.tenant_id = so.tenant_id
				  WHERE so.tenant_id = $1 AND so.code = $2`,
				[tenantId, cleanText(code, 100)],
			),
		)[0];
		if (!subOrder) return null;
		const items = rows(
			await this.db.query(
				`SELECT sku, product_name, quantity, unit_price_vnd,
				        line_total_vnd
				   FROM mv_sub_order_items
				  WHERE tenant_id = $1 AND sub_order_id = $2
				  ORDER BY sku ASC`,
				[tenantId, subOrder.id],
			),
		);
		return { ...subOrder, items };
	}

	/**
	 * Sub-order state machine, enforced in SQL: pending -> confirmed
	 * -> packed -> shipped -> delivered; cancel only before shipped.
	 * Delivery records the sale split into the ledger exactly once
	 * (recordSale's unique sale index), commission on the subtotal.
	 * When sellerCode is given the transition only applies to that
	 * seller's own sub-order (seller-center isolation).
	 */
	async transitionSubOrder(
		tenantId: string,
		code: string,
		to: string,
		options: {
			sellerCode?: string;
			carrier?: string;
			trackingCode?: string;
			actorId?: string;
		} = {},
	) {
		const allowed: Record<string, string[]> = {
			confirmed: ["pending"],
			packed: ["confirmed"],
			shipped: ["packed", "confirmed"],
			delivered: ["shipped"],
			cancelled: ["pending", "confirmed", "packed"],
			returned: ["delivered"],
		};
		const from = allowed[to];
		if (!from) return null;
		const updated = rows(
			await this.db.query(
				`UPDATE mv_sub_orders so
				    SET status = $3, updated_at = now(),
				        carrier = CASE WHEN $5 <> '' THEN $5
				                       ELSE so.carrier END,
				        tracking_code = CASE WHEN $6 <> '' THEN $6
				                             ELSE so.tracking_code END
				   FROM mv_sellers s
				  WHERE so.tenant_id = $1 AND so.code = $2
				    AND s.id = so.seller_id AND s.tenant_id = so.tenant_id
				    AND ($4::text IS NULL OR s.code = $4)
				    AND so.status = ANY($7::text[])
				  RETURNING so.*, s.code AS seller_code`,
				[
					tenantId,
					cleanText(code, 100),
					to,
					cleanText(options.sellerCode, 64) || null,
					cleanText(options.carrier, 100),
					cleanText(options.trackingCode, 100),
					from,
				],
			),
		)[0];
		if (!updated) return null;
		this.auditShared(
			tenantId,
			options,
			"multivendor.sub-order.transitioned",
			"mv-sub-order",
			String(updated.id ?? code),
			{ status: from.length === 1 ? from[0] : from },
			{
				code: String(updated.code ?? code),
				sellerCode: String(updated.seller_code ?? ""),
				status: to,
				carrier: cleanText(options.carrier, 100) || null,
				trackingCode: cleanText(options.trackingCode, 100) || null,
			},
			{ decision: to },
		);
		if (to === "delivered") {
			await this.recordSale(
				tenantId,
				{
					sellerCode: String(updated.seller_code),
					orderCode: String(updated.code),
					grossVnd: Number(updated.subtotal_vnd),
				},
				{ ...options, recordSaleDespiteKyc: true },
			);
		}
		return updated;
	}

	// ── Returns & disputes ──────────────────────────────────────────

	async requestReturn(
		tenantId: string,
		input: {
			code: string;
			subOrderCode: string;
			reason?: string;
			amountVnd: number;
		},
		options?: MultivendorCallOptions,
	) {
		const amount = cleanMoney(input.amountVnd);
		if (!amount || !isValidMvCode(input.code)) return null;
		const result = await this.db.query(
			`INSERT INTO mv_returns
			   (tenant_id, code, sub_order_id, seller_id, reason, amount_vnd)
			 SELECT $1, $2, so.id, so.seller_id, $4, $5
			   FROM mv_sub_orders so
			  WHERE so.tenant_id = $1 AND so.code = $3
			    AND so.status IN ('delivered', 'returned')
			    AND $5 <= so.total_vnd
			 ON CONFLICT (tenant_id, code) DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				cleanText(input.subOrderCode, 100),
				cleanText(input.reason),
				amount,
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.return.requested",
				"mv-return",
				String(saved.id ?? input.code.trim()),
				undefined,
				{
					code: input.code.trim(),
					subOrderCode: cleanText(input.subOrderCode, 100),
					amountVnd: amount,
					status: String(saved.status ?? "requested"),
				},
				{ reason: cleanText(input.reason) || null },
			);
		}
		return saved;
	}

	/** requested -> approved -> received -> refunded | rejected.
	 * Refunding writes the capped idempotent ledger refund once. */
	async decideReturn(
		tenantId: string,
		code: string,
		decision: "approved" | "received" | "refunded" | "rejected",
		note?: string,
		options?: MultivendorCallOptions,
	) {
		const from: Record<string, string> = {
			approved: "requested",
			received: "approved",
			refunded: "received",
			rejected: "requested",
		};
		if (!from[decision]) return null;
		const updated = rows(
			await this.db.query(
				`UPDATE mv_returns r
				    SET status = $3, note = $4, updated_at = now()
				   FROM mv_sellers s, mv_sub_orders so
				  WHERE r.tenant_id = $1 AND r.code = $2
				    AND r.status = $5
				    AND s.id = r.seller_id AND s.tenant_id = r.tenant_id
				    AND so.id = r.sub_order_id AND so.tenant_id = r.tenant_id
				  RETURNING r.*, s.code AS seller_code,
				            so.code AS sub_order_code`,
				[
					tenantId,
					cleanText(code, 64),
					decision,
					cleanText(note),
					from[decision],
				],
			),
		)[0];
		if (!updated) return null;
		this.auditShared(
			tenantId,
			options,
			"multivendor.return.decided",
			"mv-return",
			String(updated.id ?? code),
			{ status: from[decision] },
			{
				code: cleanText(code, 64),
				sellerCode: String(updated.seller_code ?? ""),
				subOrderCode: String(updated.sub_order_code ?? ""),
				amountVnd: Number(updated.amount_vnd ?? 0),
				status: decision,
			},
			{ decision, reason: cleanText(note) || null },
		);
		if (decision === "refunded") {
			await this.recordRefund(
				tenantId,
				{
					sellerCode: String(updated.seller_code),
					orderCode: String(updated.sub_order_code),
					amountVnd: Number(updated.amount_vnd),
					idempotencyKey: `return:${String(updated.code)}`,
				},
				options,
			);
			await this.transitionSubOrder(
				tenantId,
				String(updated.sub_order_code),
				"returned",
				options ?? {},
			).catch(() => null);
		}
		return updated;
	}

	async listReturns(tenantId: string, status?: string) {
		return rows(
			await this.db.query(
				`SELECT r.*, s.code AS seller_code, s.shop_name,
				        so.code AS sub_order_code
				   FROM mv_returns r
				   JOIN mv_sellers s
				     ON s.id = r.seller_id AND s.tenant_id = r.tenant_id
				   JOIN mv_sub_orders so
				     ON so.id = r.sub_order_id AND so.tenant_id = r.tenant_id
				  WHERE r.tenant_id = $1
				    AND ($2::text IS NULL OR r.status = $2)
				  ORDER BY r.created_at DESC LIMIT 500`,
				[tenantId, cleanText(status, 32) || null],
			),
		);
	}

	async openDispute(
		tenantId: string,
		input: {
			code: string;
			subOrderCode: string;
			openedBy?: string;
			reason?: string;
			amountVnd?: number;
		},
		options?: MultivendorCallOptions,
	) {
		if (!isValidMvCode(input.code)) return null;
		const openedBy = ["buyer", "seller", "platform"].includes(
			String(input.openedBy),
		)
			? String(input.openedBy)
			: "buyer";
		const result = await this.db.query(
			`INSERT INTO mv_disputes
			   (tenant_id, code, sub_order_id, seller_id, opened_by,
			    reason, amount_vnd)
			 SELECT $1, $2, so.id, so.seller_id, $4, $5,
			        LEAST($6, so.total_vnd)
			   FROM mv_sub_orders so
			  WHERE so.tenant_id = $1 AND so.code = $3
			 ON CONFLICT (tenant_id, code) DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				cleanText(input.subOrderCode, 100),
				openedBy,
				cleanText(input.reason, 2000),
				cleanMoney(input.amountVnd),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.dispute.opened",
				"mv-dispute",
				String(saved.id ?? input.code.trim()),
				undefined,
				{
					code: input.code.trim(),
					subOrderCode: cleanText(input.subOrderCode, 100),
					openedBy,
					amountVnd: Number(
						saved.amount_vnd ?? cleanMoney(input.amountVnd),
					),
					status: String(saved.status ?? "open"),
				},
				{ reason: cleanText(input.reason, 2000) || null },
			);
		}
		return saved;
	}

	async respondDispute(
		tenantId: string,
		code: string,
		sellerCode: string,
		response: string,
		options?: MultivendorCallOptions,
	) {
		const result = await this.db.query(
			`UPDATE mv_disputes d
			    SET status = 'seller_responded',
			        seller_response = $4, updated_at = now()
			   FROM mv_sellers s
			  WHERE d.tenant_id = $1 AND d.code = $2
			    AND s.id = d.seller_id AND s.tenant_id = d.tenant_id
				    AND s.code = $3
			    AND d.status = 'open'
			  RETURNING d.*`,
			[
				tenantId,
				cleanText(code, 64),
				cleanText(sellerCode, 64),
				cleanText(response, 2000),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.dispute.responded",
				"mv-dispute",
				String(saved.id ?? code),
				{ status: "open" },
				{
					code: cleanText(code, 64),
					sellerCode: cleanText(sellerCode, 64),
					status: "seller_responded",
				},
			);
		}
		return saved;
	}

	async resolveDispute(
		tenantId: string,
		code: string,
		decision: "resolved_buyer" | "resolved_seller" | "closed",
		note?: string,
		options?: MultivendorCallOptions,
	) {
		if (
			!["resolved_buyer", "resolved_seller", "closed"].includes(decision)
		) {
			return null;
		}
		const result = await this.db.query(
			`UPDATE mv_disputes
			    SET status = $3, resolution_note = $4, updated_at = now()
			  WHERE tenant_id = $1 AND code = $2
			    AND status IN ('open', 'seller_responded')
			  RETURNING *`,
			[tenantId, cleanText(code, 64), decision, cleanText(note)],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.dispute.resolved",
				"mv-dispute",
				String(saved.id ?? code),
				{ status: ["open", "seller_responded"] },
				{
					code: cleanText(code, 64),
					status: decision,
					amountVnd: Number(saved.amount_vnd ?? 0),
				},
				{ decision, reason: cleanText(note) || null },
			);
		}
		return saved;
	}

	async listDisputes(tenantId: string, status?: string) {
		return rows(
			await this.db.query(
				`SELECT d.*, s.code AS seller_code, s.shop_name,
				        so.code AS sub_order_code
				   FROM mv_disputes d
				   JOIN mv_sellers s
				     ON s.id = d.seller_id AND s.tenant_id = d.tenant_id
				   JOIN mv_sub_orders so
				     ON so.id = d.sub_order_id AND so.tenant_id = d.tenant_id
				  WHERE d.tenant_id = $1
				    AND ($2::text IS NULL OR d.status = $2)
				  ORDER BY d.created_at DESC LIMIT 500`,
				[tenantId, cleanText(status, 32) || null],
			),
		);
	}

	// ── Reviews & settlements ───────────────────────────────────────

	async reviewSeller(
		tenantId: string,
		input: {
			subOrderCode: string;
			rating: number;
			comment?: string;
			buyerName?: string;
		},
		options?: MultivendorCallOptions,
	) {
		const rating = Math.round(Number(input.rating));
		if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
			return null;
		}
		const result = await this.db.query(
			`INSERT INTO mv_seller_reviews
			   (tenant_id, sub_order_id, seller_id, rating, comment,
			    buyer_name)
			 SELECT $1, so.id, so.seller_id, $3, $4, $5
			   FROM mv_sub_orders so
			  WHERE so.tenant_id = $1 AND so.code = $2
			    AND so.status = 'delivered'
			 ON CONFLICT (tenant_id, sub_order_id) DO NOTHING
			 RETURNING *`,
			[
				tenantId,
				cleanText(input.subOrderCode, 100),
				rating,
				cleanText(input.comment, 1000),
				cleanText(input.buyerName, 100),
			],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.seller-review.created",
				"mv-seller-review",
				String(saved.id ?? input.subOrderCode),
				undefined,
				{
					subOrderCode: cleanText(input.subOrderCode, 100),
					rating,
				},
			);
		}
		return saved;
	}

	async listSellerReviews(tenantId: string, sellerCode: string) {
		return rows(
			await this.db.query(
				`SELECT r.rating, r.comment, r.buyer_name, r.created_at,
				        so.code AS sub_order_code
				   FROM mv_seller_reviews r
				   JOIN mv_sellers s
				     ON s.id = r.seller_id AND s.tenant_id = r.tenant_id
				   JOIN mv_sub_orders so
				     ON so.id = r.sub_order_id AND so.tenant_id = r.tenant_id
				  WHERE r.tenant_id = $1 AND s.code = $2
				  ORDER BY r.created_at DESC LIMIT 200`,
				[tenantId, cleanText(sellerCode, 64)],
			),
		);
	}

	/**
	 * Generate the settlement statement (đối soát) for every seller
	 * for a period from the ledger. One statement per seller+period:
	 * regenerating a draft refreshes its sums, a finalized/paid
	 * statement is never rewritten.
	 */
	async generateSettlements(
		tenantId: string,
		periodStart: string,
		periodEnd: string,
		options?: MultivendorCallOptions,
	) {
		const validDate = (value: string) => {
			if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
			const parsed = new Date(`${value}T00:00:00Z`);
			return (
				!Number.isNaN(parsed.getTime()) &&
				parsed.toISOString().slice(0, 10) === value
			);
		};
		if (
			!validDate(periodStart) ||
			!validDate(periodEnd) ||
			periodStart > periodEnd
		) {
			return null;
		}
		const generated = rows(
			await this.db.query(
				`INSERT INTO mv_settlements
				   (tenant_id, code, seller_id, period_start, period_end,
				    gross_vnd, commission_vnd, refund_vnd, payout_vnd,
				    net_vnd)
				 SELECT $1,
				        'STL-' || s.code || '-' ||
				          to_char($2::date, 'YYYYMMDD') || '-' ||
				          to_char($3::date, 'YYYYMMDD'),
				        s.id, $2::date, $3::date,
				        COALESCE(SUM(l.gross_vnd)
				          FILTER (WHERE l.entry_type IN ('sale', 'refund')), 0),
				        COALESCE(SUM(l.commission_vnd)
				          FILTER (WHERE l.entry_type IN ('sale', 'refund')), 0),
				        COALESCE(-SUM(l.net_vnd)
				          FILTER (WHERE l.entry_type = 'refund'), 0),
				        COALESCE(-SUM(l.net_vnd)
				          FILTER (WHERE l.entry_type = 'payout'), 0),
				        COALESCE(SUM(l.net_vnd), 0)
				   FROM mv_sellers s
				   LEFT JOIN mv_ledger l
				     ON l.seller_id = s.id AND l.tenant_id = s.tenant_id
				    AND l.created_at >= $2::date
				    AND l.created_at < ($3::date + 1)
				  WHERE s.tenant_id = $1
				  GROUP BY s.id
				 ON CONFLICT (tenant_id, seller_id, period_start, period_end)
				 DO UPDATE SET
				   gross_vnd = EXCLUDED.gross_vnd,
				   commission_vnd = EXCLUDED.commission_vnd,
				   refund_vnd = EXCLUDED.refund_vnd,
				   payout_vnd = EXCLUDED.payout_vnd,
				   net_vnd = EXCLUDED.net_vnd,
				   updated_at = now()
				 WHERE mv_settlements.status = 'draft'
				 RETURNING *`,
				[tenantId, periodStart, periodEnd],
			),
		);
		for (const row of generated) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.settlement.generated",
				"mv-settlement",
				String(row.id ?? row.code ?? periodStart),
				undefined,
				{
					code: row.code ?? null,
					periodStart,
					periodEnd,
					status: String(row.status ?? "draft"),
					grossVnd: Number(row.gross_vnd ?? 0),
					commissionVnd: Number(row.commission_vnd ?? 0),
					netVnd: Number(row.net_vnd ?? 0),
				},
			);
		}
		return generated;
	}

	async listSettlements(tenantId: string, status?: string) {
		return rows(
			await this.db.query(
				`SELECT st.*, s.code AS seller_code, s.shop_name
				   FROM mv_settlements st
				   JOIN mv_sellers s
				     ON s.id = st.seller_id AND s.tenant_id = st.tenant_id
				  WHERE st.tenant_id = $1
				    AND ($2::text IS NULL OR st.status = $2)
				  ORDER BY st.period_end DESC, s.shop_name ASC
				  LIMIT 500`,
				[tenantId, cleanText(status, 32) || null],
			),
		);
	}

	async decideSettlement(
		tenantId: string,
		code: string,
		decision: "finalized" | "paid",
		options?: MultivendorCallOptions,
	) {
		if (!["finalized", "paid"].includes(decision)) return null;
		const from = decision === "finalized" ? "draft" : "finalized";
		const result = await this.db.query(
			`UPDATE mv_settlements
			    SET status = $3, updated_at = now()
			  WHERE tenant_id = $1 AND code = $2 AND status = $4
			  RETURNING *`,
			[tenantId, cleanText(code, 120), decision, from],
		);
		const saved = rows(result)[0] ?? null;
		if (saved) {
			this.auditShared(
				tenantId,
				options,
				"multivendor.settlement.decided",
				"mv-settlement",
				String(saved.id ?? code),
				{ status: from },
				{
					code: cleanText(code, 120),
					status: decision,
					netVnd: Number(saved.net_vnd ?? 0),
				},
				{ decision },
			);
		}
		return saved;
	}

	// ── Seller center (own data only, resolved by account) ─────────

	async sellerByAccount(tenantId: string, accountId: string) {
		if (!UUID_PATTERN.test(cleanText(accountId, 36))) return null;
		const result = rows(
			await this.db.query(
				`SELECT * FROM mv_sellers
				  WHERE tenant_id = $1 AND account_id = $2::uuid`,
				[tenantId, accountId.trim()],
			),
		);
		return result[0] ?? null;
	}

	/** Everything a seller sees about itself; the seller is resolved
	 * from the authenticated account, never from a client-supplied
	 * seller code, so seller A cannot read seller B's data. */
	async sellerCenter(tenantId: string, accountId: string) {
		const seller = await this.sellerByAccount(tenantId, accountId);
		if (!seller) return null;
		const code = String(seller.code);
		const [balance, products, subOrders, payouts, reviews] =
			await Promise.all([
				this.sellerBalance(tenantId, code),
				this.listSellerProducts(tenantId, { sellerCode: code }),
				this.listSubOrders(tenantId, { sellerCode: code }),
				this.listPayouts(tenantId, undefined, code),
				this.listSellerReviews(tenantId, code),
			]);
		return {
			seller: {
				code: seller.code,
				shop_name: seller.shop_name,
				slug: seller.slug,
				kyc_status: seller.kyc_status,
				vacation_mode: seller.vacation_mode,
				shipping_fee_vnd: seller.shipping_fee_vnd,
				free_shipping_threshold_vnd: seller.free_shipping_threshold_vnd,
				commission_percent: seller.commission_percent,
			},
			balance,
			products,
			subOrders,
			payouts,
			reviews,
		};
	}
}
