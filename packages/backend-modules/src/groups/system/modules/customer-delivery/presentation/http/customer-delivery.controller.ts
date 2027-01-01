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
import { CustomerDeliveryService } from "../../application/customer-delivery.service";
import { CUSTOMER_DELIVERY_PERMISSION } from "./permission";

/**
 * Customer Delivery API (group I). Org-scoped RESTful CRUD per resource
 * (list/detail/create/update/delete) plus dashboard summary and the
 * seeded select options the admin auto-loads. Reads need
 * customer-delivery.read, mutations customer-delivery.manage; validation, FK integrity
 * and tenant isolation live in the shared delivery CRUD engine.
 */
@Controller({ path: "orgs/:orgId/customer-delivery", version: "1" })
export class CustomerDeliveryController {
	constructor(
		@Inject(CustomerDeliveryService)
		private readonly service: CustomerDeliveryService,
	) {}

	@Get("summary")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async summary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.service.summary(orgId) };
	}

	@Get("options")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async options(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.service.options() };
	}

	@Get("projects")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async listProjects(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "projects", { search, status, filters }) };
	}

	@Get("projects/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async getProjects(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "projects", id) };
	}

	@Post("projects")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async createProjects(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "projects", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("projects/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async updateProjects(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "projects", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("projects/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async deleteProjects(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "projects", id) };
	}
	@Get("milestones")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async listMilestones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "milestones", { search, status, filters }) };
	}

	@Get("milestones/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async getMilestones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "milestones", id) };
	}

	@Post("milestones")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async createMilestones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "milestones", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("milestones/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async updateMilestones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "milestones", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("milestones/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async deleteMilestones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "milestones", id) };
	}
	@Get("handovers")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async listHandovers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "handovers", { search, status, filters }) };
	}

	@Get("handovers/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.read")
	async getHandovers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "handovers", id) };
	}

	@Post("handovers")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async createHandovers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "handovers", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("handovers/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async updateHandovers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "handovers", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("handovers/:id")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async deleteHandovers(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "handovers", id) };
	}

	@Post("projects/:id/handover-checklist")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async handoverChecklist(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.handoverChecklist(orgId, id, {
				actorId:
					typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Post("projects/:id/complete")
	@SetMetadata(CUSTOMER_DELIVERY_PERMISSION, "customer-delivery.manage")
	async completeProject(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.completeProject(orgId, id, {
				actorId:
					typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}
}
