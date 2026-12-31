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
	ownerName?: string;
	phone?: string;
	email?: string;
	taxCode?: string;
	bankBin?: string;
	bankAccountNumber?: string;
	bankAccountName?: string;
	commissionPercent?: number;
}

function rows(result: unknown): Record<string, unknown>[] {
	return Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
}

function clampPercent(value: number): number {
	return Math.min(100, Math.max(0, Number(value) || 0));
}

export class MultivendorRepository {
	constructor(private readonly db: MultivendorDatabase) {}

	async registerSeller(tenantId: string, input: SellerInput) {
		const result = await this.db.query(
			`INSERT INTO mv_sellers
			   (tenant_id, code, shop_name, owner_name, phone, email,
			    tax_code, bank_bin, bank_account_number, bank_account_name,
			    commission_percent)
			 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
			 ON CONFLICT (tenant_id, code) DO UPDATE SET
			   shop_name = EXCLUDED.shop_name,
			   owner_name = EXCLUDED.owner_name, phone = EXCLUDED.phone,
			   email = EXCLUDED.email, tax_code = EXCLUDED.tax_code,
			   bank_bin = EXCLUDED.bank_bin,
			   bank_account_number = EXCLUDED.bank_account_number,
			   bank_account_name = EXCLUDED.bank_account_name,
			   commission_percent = EXCLUDED.commission_percent,
			   updated_at = now()
			 RETURNING *`,
			[
				tenantId,
				input.code.trim(),
				input.shopName.trim(),
				input.ownerName?.trim() ?? "",
				input.phone?.trim() ?? "",
				input.email?.trim() ?? "",
				input.taxCode?.trim() ?? "",
				input.bankBin?.trim() ?? "",
				input.bankAccountNumber?.trim() ?? "",
				input.bankAccountName?.trim() ?? "",
				clampPercent(input.commissionPercent ?? 0),
			],
		);
		return rows(result)[0] ?? null;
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
	) {
		const result = await this.db.query(
			`UPDATE mv_sellers
			    SET kyc_status = $3, kyc_note = $4, updated_at = now()
			  WHERE tenant_id = $1 AND code = $2
			  RETURNING *`,
			[tenantId, code.trim(), decision, note?.trim() ?? ""],
		);
		return rows(result)[0] ?? null;
	}

	async setCommissionRule(
		tenantId: string,
		categorySlug: string,
		commissionPercent: number,
	) {
		const result = await this.db.query(
			`INSERT INTO mv_commission_rules
			   (tenant_id, category_slug, commission_percent)
			 VALUES ($1, $2, $3)
			 ON CONFLICT (tenant_id, category_slug) DO UPDATE SET
			   commission_percent = EXCLUDED.commission_percent,
			   updated_at = now()
			 RETURNING *`,
			[tenantId, categorySlug.trim(), clampPercent(commissionPercent)],
		);
		return rows(result)[0] ?? null;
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
	) {
		const gross = Math.max(0, Math.round(input.grossVnd));
		const result = await this.db.query(
			`WITH seller AS (
			   SELECT id, commission_percent FROM mv_sellers
			    WHERE tenant_id = $1 AND code = $2
			      AND kyc_status = 'approved'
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
				input.orderCode.trim(),
				gross,
				input.categorySlug?.trim() ?? "",
			],
		);
		return rows(result)[0] ?? null;
	}

	/** Refund reverses a sale's net amount back out of the balance. */
	async recordRefund(
		tenantId: string,
		input: { sellerCode: string; orderCode: string; amountVnd: number },
	) {
		const amount = Math.max(0, Math.round(input.amountVnd));
		const result = await this.db.query(
			`INSERT INTO mv_ledger
			   (tenant_id, seller_id, order_code, entry_type,
			    gross_vnd, commission_vnd, net_vnd, note)
			 SELECT $1, id, $3, 'refund', -$4, 0, -$4, 'Refund'
			   FROM mv_sellers WHERE tenant_id = $1 AND code = $2
			 RETURNING *`,
			[tenantId, input.sellerCode.trim(), input.orderCode.trim(), amount],
		);
		return rows(result)[0] ?? null;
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
				[tenantId, sellerCode.trim()],
			),
		);
		return result[0] ?? null;
	}

	async listLedger(tenantId: string, sellerCode: string) {
		return rows(
			await this.db.query(
				`SELECT l.* FROM mv_ledger l
				   JOIN mv_sellers s ON s.id = l.seller_id
				  WHERE l.tenant_id = $1 AND s.code = $2
				  ORDER BY l.created_at DESC LIMIT 200`,
				[tenantId, sellerCode.trim()],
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
	) {
		const amount = Math.round(input.amountVnd);
		if (amount <= 0) return null;
		const result = await this.db.query(
			`WITH seller AS (
			   SELECT s.*,
			          COALESCE((SELECT SUM(net_vnd) FROM mv_ledger
			                     WHERE seller_id = s.id
			                       AND tenant_id = s.tenant_id), 0)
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
		return rows(result)[0] ?? null;
	}

	/** Approve then pay; paying writes the negative ledger entry. */
	async decidePayout(
		tenantId: string,
		code: string,
		decision: "approved" | "paid" | "rejected",
	) {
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
				[tenantId, code.trim()],
			);
			return rows(result)[0] ?? null;
		}
		const from = decision === "approved" ? "pending" : "pending";
		const result = await this.db.query(
			`UPDATE mv_payouts SET status = $3
			  WHERE tenant_id = $1 AND code = $2 AND status = $4
			  RETURNING *`,
			[tenantId, code.trim(), decision, from],
		);
		return rows(result)[0] ?? null;
	}

	async listPayouts(tenantId: string, status?: string) {
		return rows(
			await this.db.query(
				`SELECT p.*, s.code AS seller_code, s.shop_name
				   FROM mv_payouts p
				   JOIN mv_sellers s ON s.id = p.seller_id
				  WHERE p.tenant_id = $1
				    AND ($2::text IS NULL OR p.status = $2)
				  ORDER BY p.requested_at DESC LIMIT 200`,
				[tenantId, status?.trim() || null],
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
				     WHERE tenant_id = $1 AND entry_type = 'sale'), 0)
				     AS gross_vnd,
				   COALESCE((SELECT SUM(commission_vnd) FROM mv_ledger
				     WHERE tenant_id = $1 AND entry_type = 'sale'), 0)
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
}
