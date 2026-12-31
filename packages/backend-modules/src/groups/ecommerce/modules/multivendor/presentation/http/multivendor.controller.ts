import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import {
	MultivendorRepository,
	type SellerInput,
} from "../../infrastructure/multivendor-repository";
import { MULTIVENDOR_PERMISSION } from "./permission";

/**
 * Multivendor marketplace API: sellers with KYC, commission rules,
 * sale split ledger, payouts and the marketplace report.
 */
@Controller({ path: "orgs/:orgId/multivendor", version: "1" })
export class MultivendorController {
	constructor(
		@Inject(MultivendorRepository)
		private readonly mv: MultivendorRepository,
	) {}

	@Get("sellers")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listSellers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("kycStatus") kycStatus?: string,
	) {
		return { data: await this.mv.listSellers(orgId, kycStatus) };
	}

	@Post("sellers")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async registerSeller(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: SellerInput,
	) {
		return { data: await this.mv.registerSeller(orgId, body) };
	}

	@Post("sellers/:code/kyc")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decideKyc(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body()
		body: { decision: "approved" | "rejected" | "suspended"; note?: string },
	) {
		return {
			data: await this.mv.decideKyc(orgId, code, body.decision, body.note),
		};
	}

	@Get("sellers/:code/balance")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async sellerBalance(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.mv.sellerBalance(orgId, code) };
	}

	@Get("sellers/:code/ledger")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listLedger(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.mv.listLedger(orgId, code) };
	}

	@Get("commission-rules")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listCommissionRules(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: await this.mv.listCommissionRules(orgId) };
	}

	@Put("commission-rules")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async setCommissionRule(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { categorySlug: string; commissionPercent: number },
	) {
		return {
			data: await this.mv.setCommissionRule(
				orgId,
				body.categorySlug,
				body.commissionPercent,
			),
		};
	}

	@Post("sales")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async recordSale(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			sellerCode: string;
			orderCode: string;
			grossVnd: number;
			categorySlug?: string;
		},
	) {
		return { data: await this.mv.recordSale(orgId, body) };
	}

	@Post("refunds")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async recordRefund(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { sellerCode: string; orderCode: string; amountVnd: number },
	) {
		return { data: await this.mv.recordRefund(orgId, body) };
	}

	@Get("payouts")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async listPayouts(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
	) {
		return { data: await this.mv.listPayouts(orgId, status) };
	}

	@Post("payouts")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async requestPayout(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { sellerCode: string; code: string; amountVnd: number },
	) {
		return { data: await this.mv.requestPayout(orgId, body) };
	}

	@Post("payouts/:code/decision")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.manage")
	async decidePayout(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: { decision: "approved" | "paid" | "rejected" },
	) {
		return { data: await this.mv.decidePayout(orgId, code, body.decision) };
	}

	@Get("reports/summary")
	@SetMetadata(MULTIVENDOR_PERMISSION, "multivendor.read")
	async report(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: await this.mv.report(orgId) };
	}
}
