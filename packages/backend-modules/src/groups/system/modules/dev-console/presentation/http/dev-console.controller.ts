import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { DEV_CONSOLE_PERMISSIONS } from "../../domain/dev-console";
import { DevConsoleService } from "../../application/dev-console.service";
import { DEV_CONSOLE_PERMISSION } from "./permission";

/**
 * Dev Console API (platform operator surface): server status, REST
 * route inventory for testing, and the live request tail. Reads use
 * platform.tenants.read; clearing the trace buffer needs
 * platform.tenants.manage — a tenant role never carries these.
 */
@Controller({ path: "platform/dev-console", version: "1" })
export class DevConsoleController {
	constructor(
		@Inject(DevConsoleService)
		private readonly devConsole: DevConsoleService,
	) {}

	@Get("status")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async getStatus() {
		return { data: await this.devConsole.getStatus() };
	}

	@Get("modules")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async listModules() {
		return { data: this.devConsole.listModules() };
	}

	@Get("routes")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async listRoutes(
		@Query("search") search?: string,
		@Query("method") method?: string,
		@Query("module") module?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.devConsole.listRoutes({ search, method, module, page, pageSize }),
		};
	}

	@Get("requests")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async listRequests(
		@Query("limit") limit?: string,
		@Query("method") method?: string,
		@Query("statusClass") statusClass?: string,
		@Query("search") search?: string,
	) {
		return {
			data: this.devConsole.listRequests({ limit, method, statusClass, search }),
		};
	}

	@Get("insights")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async getInsights(
		@Query("windowHours") windowHours?: string,
		@Query("granularity") granularity?: string,
	) {
		return {
			data: await this.devConsole.getInsights({ windowHours, granularity }),
		};
	}

	@Get("requests/export")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async exportRequests(@Query("format") format?: string) {
		return { data: this.devConsole.exportRequests(format ?? "csv") };
	}

	@Post("requests/clear")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async clearRequests() {
		return { data: this.devConsole.clearRequests() };
	}

	@Post("restart")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async restart(@Body() body: unknown) {
		return { data: this.devConsole.requestRestart(body) };
	}

	@Get("collections")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async listCollections() {
		return { data: await this.devConsole.listCollections() };
	}

	@Get("collections/:id")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async getCollection(@Param("id") id: string) {
		return { data: await this.devConsole.getCollection(id) };
	}

	@Post("collections")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async createCollection(@Body() body: unknown) {
		return { data: await this.devConsole.createCollection(body) };
	}

	@Put("collections/:id")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async replaceCollection(@Param("id") id: string, @Body() body: unknown) {
		return { data: await this.devConsole.replaceCollection(id, body) };
	}

	@Patch("collections/:id")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async patchCollection(@Param("id") id: string, @Body() body: unknown) {
		return { data: await this.devConsole.patchCollection(id, body) };
	}

	@Delete("collections/:id")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async deleteCollection(@Param("id") id: string) {
		return { data: await this.devConsole.deleteCollection(id) };
	}

	@Get("alert-settings")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async getAlertSettings() {
		return { data: await this.devConsole.getAlertSettings() };
	}

	@Put("alert-settings")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async replaceAlertSettings(@Body() body: unknown) {
		return { data: await this.devConsole.replaceAlertSettings(body) };
	}

	@Patch("alert-settings")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async patchAlertSettings(@Body() body: unknown) {
		return { data: await this.devConsole.patchAlertSettings(body) };
	}

	@Delete("alert-settings")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async resetAlertSettings() {
		return { data: await this.devConsole.resetAlertSettings() };
	}

	@Post("traces/cleanup")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.manage)
	async cleanupTraces(@Body() body: unknown) {
		return { data: await this.devConsole.cleanupTraces(body) };
	}

	@Get("audit")
	@SetMetadata(DEV_CONSOLE_PERMISSION, DEV_CONSOLE_PERMISSIONS.read)
	async listAudit(
		@Query("orgId") orgId?: string,
		@Query("module") module?: string,
		@Query("action") action?: string,
		@Query("from") from?: string,
		@Query("to") to?: string,
		@Query("requestId") requestId?: string,
		@Query("limit") limit?: string,
	) {
		return {
			data: this.devConsole.listAudit({
				orgId,
				module,
				action,
				from,
				to,
				requestId,
				limit,
			}),
		};
	}
}
