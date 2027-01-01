import {
	Controller,
	Get,
	Inject,
	Post,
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
	async getInsights() {
		return { data: this.devConsole.getInsights() };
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
}
