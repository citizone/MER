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
import { DataMigrationService } from "../../application/data-migration.service";
import { DATA_MIGRATION_PERMISSION } from "./permission";

/**
 * Data Migration API (group I). Org-scoped RESTful CRUD per resource
 * (list/detail/create/update/delete) plus dashboard summary and the
 * seeded select options the admin auto-loads. Reads need
 * data-migration.read, mutations data-migration.manage; validation, FK integrity
 * and tenant isolation live in the shared delivery CRUD engine.
 */
@Controller({ path: "orgs/:orgId/data-migration", version: "1" })
export class DataMigrationController {
	constructor(
		@Inject(DataMigrationService)
		private readonly service: DataMigrationService,
	) {}

	@Get("summary")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async summary(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.service.summary(orgId) };
	}

	@Get("options")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async options(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.service.options() };
	}

	@Get("jobs")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async listJobs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "jobs", { search, status, filters }) };
	}

	@Get("jobs/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async getJobs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "jobs", id) };
	}

	@Post("jobs")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async createJobs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "jobs", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("jobs/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async updateJobs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "jobs", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("jobs/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async deleteJobs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "jobs", id) };
	}
	@Get("mappings")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async listMappings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "mappings", { search, status, filters }) };
	}

	@Get("mappings/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async getMappings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "mappings", id) };
	}

	@Post("mappings")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async createMappings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "mappings", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("mappings/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async updateMappings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "mappings", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("mappings/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async deleteMappings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "mappings", id) };
	}
	@Get("runs")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async listRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: Record<string, string>,
	) {
		const { search, status, ...filters } = query ?? {};
		return { data: this.service.list(orgId, "runs", { search, status, filters }) };
	}

	@Get("runs/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.read")
	async getRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.get(orgId, "runs", id) };
	}

	@Post("runs")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async createRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.create(orgId, "runs", body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Patch("runs/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async updateRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.update(orgId, "runs", id, body ?? {}, {
				actorId: typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}

	@Delete("runs/:id")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async deleteRuns(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.service.remove(orgId, "runs", id) };
	}

	@Post("jobs/:id/import")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async importRows(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
		@Headers("idempotency-key") idempotencyKey?: string,
	) {
		return {
			data: this.service.importRows(orgId, id, body ?? {}, {
				actorId:
					typeof body?.actorId === "string" ? body.actorId : undefined,
				idempotencyKey,
			}),
		};
	}

	@Post("jobs/:id/rollback")
	@SetMetadata(DATA_MIGRATION_PERMISSION, "data-migration.manage")
	async rollbackJob(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: Record<string, unknown>,
	) {
		return {
			data: this.service.rollbackJob(orgId, id, {
				actorId:
					typeof body?.actorId === "string" ? body.actorId : undefined,
			}),
		};
	}
}
