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
import { WebsitePacksService } from "../../application/website-packs.service";
import type { ProvisionInput } from "../../application/website-packs.service";
import { WEBSITE_PACKS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Website Packs API (PACK-01/02/03/06). Org-scoped: list/inspect the
 * industry blueprints and provision a customer site from one in a
 * single call. Reads need website-packs.read, provisioning
 * website-packs.manage. All payload validation happens in the service
 * so every field error is reported together.
 */
@Controller({ path: "orgs/:orgId/website-packs", version: "1" })
export class WebsitePacksController {
	constructor(
		@Inject(WebsitePacksService)
		private readonly packs: WebsitePacksService,
	) {}

	@Get("blueprints")
	@SetMetadata(WEBSITE_PACKS_PERMISSION, "website-packs.read")
	async listBlueprints(@Param("orgId", new ParseUUIDPipe()) _orgId: string) {
		return { data: this.packs.listBlueprints() };
	}

	@Get("blueprints/:code")
	@SetMetadata(WEBSITE_PACKS_PERMISSION, "website-packs.read")
	async getBlueprint(
		@Param("orgId", new ParseUUIDPipe()) _orgId: string,
		@Param("code") code: string,
	) {
		return { data: this.packs.getBlueprint(code) };
	}

	@Post("provision")
	@SetMetadata(WEBSITE_PACKS_PERMISSION, "website-packs.manage")
	async provision(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ProvisionInput & ActorBody,
	) {
		return {
			data: this.packs.provision(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}
}
