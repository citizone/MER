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
import { FrontendDeliveryKitService } from "../../application/frontend-delivery-kit.service";
import { FRONTEND_DELIVERY_KIT_PERMISSION } from "./permission";

/**
 * Frontend Delivery Kit API (group I). Org-scoped RESTful CRUD per resource
 * (list/detail/create/update/delete) plus dashboard summary and the
 * seeded select options the admin auto-loads. Reads need
 * frontend-delivery-kit.read, mutations frontend-delivery-kit.manage; validation, FK integrity
 * and tenant isolation live in the shared delivery CRUD engine.
 */
@Controller({ path: "orgs/:orgId/frontend-delivery-kit", version: "1" })
export class FrontendDeliveryKitController {
	constructor(
		@Inject(FrontendDeliveryKitService)
		private readonly service: FrontendDeliveryKitService,
	) {}

	@Get("summary")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async summary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.service.summary(orgId) };
	}

	@Get("options")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async options(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.service.options() };
	}

	@Get("kits")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async listKits(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "kits", { search, status, filters }) };
	}

	@Get("kits/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async getKits(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "kits", id) };
	}

	@Post("kits")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async createKits(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "kits", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("kits/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async updateKits(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "kits", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("kits/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async deleteKits(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "kits", id) };
	}
	@Get("pages")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async listPages(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "pages", { search, status, filters }) };
	}

	@Get("pages/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async getPages(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "pages", id) };
	}

	@Post("pages")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async createPages(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "pages", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("pages/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async updatePages(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "pages", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("pages/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async deletePages(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "pages", id) };
	}
	@Get("components")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async listComponents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "components", { search, status, filters }) };
	}

	@Get("components/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async getComponents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "components", id) };
	}

	@Post("components")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async createComponents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "components", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("components/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async updateComponents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "components", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("components/:id")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.manage")
	async deleteComponents(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "components", id) };
	}

	@Get("kits/:id/export")
	@SetMetadata(FRONTEND_DELIVERY_KIT_PERMISSION, "frontend-delivery-kit.read")
	async exportKit(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.exportKit(orgId, id) };
	}
}
