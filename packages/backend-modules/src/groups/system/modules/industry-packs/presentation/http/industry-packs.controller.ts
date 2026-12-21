import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { IndustryPacksService } from "../../application/industry-packs.service";
import { IndustryPacksUp26Service } from "../../application/up26-p1.service";
import { INDUSTRY_PACKS_PERMISSION } from "./permission";

/**
 * Industry packs API (ENT): the built-in trade templates, their
 * comparison, and the per-tenant application registry.
 */
@Controller({ path: "orgs/:orgId/industry-packs", version: "1" })
export class IndustryPacksController {
	constructor(
		@Inject(IndustryPacksService)
		private readonly packs: IndustryPacksService,
		@Inject(IndustryPacksUp26Service)
		private readonly up26: IndustryPacksUp26Service,
	) {}

	@Post("starter-kit/:code")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.manage")
	async up26StarterKit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: { actorId?: string },
	) {
		return { data: this.up26.starterKit(orgId, code, body?.actorId) };
	}

	@Get("templates/:code")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async up26Templates(@Param("code") code: string) {
		return { data: this.up26.templates(code) };
	}

	@Post("import-preview")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.manage")
	async up26ImportPreview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { source?: string; entity: string; rows: unknown },
	) {
		return { data: this.up26.previewImport(orgId, body) };
	}

	@Post("import-preview/:previewId/commit")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.manage")
	async up26ImportCommit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("previewId") previewId: string,
	) {
		return { data: this.up26.commitImport(orgId, previewId) };
	}

	@Post("upgrade-suggestions")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async up26UpgradeSuggestions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			ordersPerMonth?: number;
			products?: number;
			users?: number;
			branches?: number;
		},
	) {
		return { data: this.up26.upgradeSuggestions(orgId, body ?? {}) };
	}

	@Post("features")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.manage")
	async up26SetFeature(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			storeId: string;
			packCode: string;
			feature: string;
			enabled: boolean;
		},
	) {
		return { data: this.up26.setFeature(orgId, body) };
	}

	@Get("features")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async up26ListFeatures(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("storeId") storeId?: string,
	) {
		return { data: this.up26.listFeatures(orgId, storeId) };
	}

	@Get()
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async listPacks() {
		return { data: this.packs.listPacks() };
	}

	@Get("compare")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async comparePacks(@Query("a") a?: string, @Query("b") b?: string) {
		return { data: this.packs.comparePacks(a ?? "", b ?? "") };
	}

	@Get("applications")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async listApplications(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.packs.listApplications(orgId, { page, pageSize }),
		};
	}

	@Get("configuration")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async getTenantConfiguration(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.packs.getTenantConfiguration(orgId) };
	}

	@Get(":code")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.read")
	async getPack(@Param("code") code: string) {
		return { data: this.packs.getPack(code) };
	}

	@Post(":code/apply")
	@SetMetadata(INDUSTRY_PACKS_PERMISSION, "industry-packs.manage")
	async applyPack(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.packs.applyPack(orgId, code, {
				actorId: body?.actorId,
			}),
		};
	}
}
