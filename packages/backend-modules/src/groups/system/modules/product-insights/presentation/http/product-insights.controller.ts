import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ProductInsightsService } from "../../application/product-insights.service";
import { PRODUCT_INSIGHTS_PERMISSION } from "./permission";

/**
 * Product Insights API (group I). Org-scoped RESTful CRUD per resource
 * (list/detail/create/update/delete) plus dashboard summary and the
 * seeded select options the admin auto-loads. Reads need
 * product-insights.read, mutations product-insights.manage; validation, FK integrity
 * and tenant isolation live in the shared delivery CRUD engine.
 */
@Controller({ path: "orgs/:orgId/product-insights", version: "1" })
export class ProductInsightsController {
	constructor(
		@Inject(ProductInsightsService)
		private readonly service: ProductInsightsService,
	) {}

	@Get("summary")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async summary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.service.summary(orgId) };
	}

	@Get("options")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async options(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.service.options() };
	}

	@Get("metrics")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async listMetrics(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "metrics", { search, status, filters }) };
	}

	@Get("metrics/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async getMetrics(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "metrics", id) };
	}

	@Post("metrics")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async createMetrics(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "metrics", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("metrics/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async updateMetrics(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "metrics", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("metrics/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async deleteMetrics(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "metrics", id) };
	}
	@Get("snapshots")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async listSnapshots(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "snapshots", { search, status, filters }) };
	}

	@Get("snapshots/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async getSnapshots(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "snapshots", id) };
	}

	@Post("snapshots")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async createSnapshots(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "snapshots", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("snapshots/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async updateSnapshots(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "snapshots", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("snapshots/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async deleteSnapshots(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "snapshots", id) };
	}
	@Get("insights")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async listInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "insights", { search, status, filters }) };
	}

	@Get("insights/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.read")
	async getInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "insights", id) };
	}

	@Post("insights")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async createInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "insights", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("insights/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async updateInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "insights", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("insights/:id")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async deleteInsights(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "insights", id) };
	}

	@Post("metrics/:id/compute")
	@SetMetadata(PRODUCT_INSIGHTS_PERMISSION, "product-insights.manage")
	async computeMetric(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.computeMetric(orgId, id, body ?? {}, {
				actorId:
					typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}
}
