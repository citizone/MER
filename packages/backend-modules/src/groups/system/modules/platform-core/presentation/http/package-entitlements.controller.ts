import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { buildOpenApiDocument, routeRegistry } from "@mer/backend-platform";
import { requireSessionActor } from "../../../../../../shared/session-actor";
import {
	PackageEntitlementsService,
	type ComposeSolutionInput,
	type SaveSolutionInput,
	type UpdateEntitlementsInput,
} from "../../application/package-entitlements.service";
import { PLATFORM_CORE_PERMISSION } from "./permission";

/**
 * Package entitlements + solution composer + OpenAPI (Platform P0).
 * Org-scoped under platform-core: a tenant admin reads its effective
 * entitlement, edits overrides (never its own tier — that is the
 * platform operator's call in platform-admin), composes/saves
 * solutions and can fetch the generated OpenAPI document. The OpenAPI
 * surface is deliberately NOT an admin menu item (admin shows business
 * functions, Swagger is the dev surface); it is reachable here with
 * platform-core.read and regenerated to
 * packages/contracts/openapi/v1.json by scripts/generate-openapi.ts.
 */
@Controller({ path: "orgs/:orgId/platform-core", version: "1" })
export class PackageEntitlementsController {
	constructor(
		@Inject(PackageEntitlementsService)
		private readonly entitlements: PackageEntitlementsService,
	) {}

	@Get("entitlements")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async getEntitlements(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.entitlements.dashboard(orgId) };
	}

	@Put("entitlements")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async updateEntitlements(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: UpdateEntitlementsInput,
	) {
		return {
			data: this.entitlements.update(orgId, body ?? {}, {
				actorId: requireSessionActor(actorHeader),
			}),
		};
	}

	@Post("entitlements/check")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async checkEntitlement(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { module?: unknown },
	) {
		return { data: this.entitlements.check(orgId, body?.module) };
	}

	@Get("solution-composer/options")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async composerOptions() {
		return { data: this.entitlements.composerOptions() };
	}

	@Post("solution-composer/compose")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async compose(@Body() body: ComposeSolutionInput) {
		return { data: this.entitlements.compose(body ?? {}) };
	}

	@Post("solution-composer/solutions")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async saveSolution(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: SaveSolutionInput,
	) {
		return {
			data: this.entitlements.saveSolution(orgId, body ?? {}, {
				actorId: requireSessionActor(actorHeader),
			}),
		};
	}

	@Get("solution-composer/solutions")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async listSolutions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: { search?: string; page?: string; pageSize?: string },
	) {
		return { data: this.entitlements.listSolutions(orgId, query ?? {}) };
	}

	@Get("solution-composer/solutions/:solutionId")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async getSolution(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("solutionId") solutionId: string,
	) {
		return { data: this.entitlements.getSolution(orgId, solutionId) };
	}

	@Delete("solution-composer/solutions/:solutionId")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.manage")
	async deleteSolution(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Param("solutionId") solutionId: string,
	) {
		return {
			data: this.entitlements.deleteSolution(orgId, solutionId, {
				actorId: requireSessionActor(actorHeader),
			}),
		};
	}

	@Get("openapi")
	@SetMetadata(PLATFORM_CORE_PERMISSION, "platform-core.read")
	async openApi() {
		// Raw OpenAPI document (no MER envelope): Swagger tooling reads
		// this shape directly.
		return buildOpenApiDocument(routeRegistry());
	}
}
