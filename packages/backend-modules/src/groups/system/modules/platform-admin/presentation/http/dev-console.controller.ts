import {
	Controller,
	Get,
	Inject,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PLATFORM_PERMISSIONS } from "../../domain/platform-admin";
import { DevConsoleService } from "../../application/dev-console.service";
import { PLATFORM_ADMIN_PERMISSION } from "./permission";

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
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async getStatus() {
		return { data: this.devConsole.getStatus() };
	}

	@Get("modules")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async listModules() {
		return { data: this.devConsole.listModules() };
	}

	@Get("routes")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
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
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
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
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsRead)
	async getInsights() {
		return { data: this.devConsole.getInsights() };
	}

	@Post("requests/clear")
	@SetMetadata(PLATFORM_ADMIN_PERMISSION, PLATFORM_PERMISSIONS.tenantsManage)
	async clearRequests() {
		return { data: this.devConsole.clearRequests() };
	}
}
