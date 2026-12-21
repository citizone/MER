import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Post,
	SetMetadata,
} from "@nestjs/common";
import { ExtensionSdkService } from "../../application/extension-sdk.service";
import type { RegisterPluginInput } from "../../application/extension-sdk.service";
import { EXTENSION_SDK_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Extension SDK API (SDK-01/02/03/05). Org-scoped: read the public
 * API policy and hook catalog, register plugins, install/disable/
 * enable/uninstall them for the site, and read the aggregated admin
 * extension points. Reads need extension-sdk.read, mutations
 * extension-sdk.manage. All payload validation happens in the
 * service so every field error is reported together.
 */
@Controller({ path: "orgs/:orgId/extension-sdk", version: "1" })
export class ExtensionSdkController {
	constructor(
		@Inject(ExtensionSdkService)
		private readonly sdk: ExtensionSdkService,
	) {}

	@Get("policy")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.read")
	async getPolicy(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.sdk.getPolicy() };
	}

	@Get("hooks")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.read")
	async listHooks(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.sdk.listHooks() };
	}

	@Post("plugins")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.manage")
	async registerPlugin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: RegisterPluginInput & ActorBody,
	) {
		return {
			data: this.sdk.registerPlugin(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("plugins")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.read")
	async listPlugins(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.sdk.listPlugins(orgId) };
	}

	@Post("plugins/:code/install")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.manage")
	async installPlugin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.sdk.installPlugin(orgId, code, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("plugins/:code/uninstall")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.manage")
	async uninstallPlugin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.sdk.uninstallPlugin(orgId, code, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("plugins/:code/disable")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.manage")
	async disablePlugin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.sdk.disablePlugin(orgId, code, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("plugins/:code/enable")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.manage")
	async enablePlugin(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
		@Body() body: ActorBody,
	) {
		return {
			data: this.sdk.enablePlugin(orgId, code, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("installed")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.read")
	async listInstalled(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.sdk.listInstalled(orgId) };
	}

	@Get("admin-extensions")
	@SetMetadata(EXTENSION_SDK_PERMISSION, "extension-sdk.read")
	async getAdminExtensions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.sdk.getAdminExtensions(orgId) };
	}
}
