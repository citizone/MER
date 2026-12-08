import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	SetMetadata,
} from "@nestjs/common";
import { ReleaseProgressService } from "../../application/release-progress.service";
import type { ReleaseStatus } from "../../domain/release-progress";
import { RELEASE_PROGRESS_PERMISSION } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Release Progress API (REL): releases with their quality-gate
 * checklist (the six standard gates REL-01..REL-06 ship as
 * templates), evidence sign-off with expected-vs-actual deviation
 * capture, the deterministic gate progress rollup and generated
 * release notes. Every handler declares its permission.
 */
@Controller({ path: "orgs/:orgId/release", version: "1" })
export class ReleaseProgressController {
	constructor(
		@Inject(ReleaseProgressService)
		private readonly release: ReleaseProgressService,
	) {}

	@Get("gate-templates")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.read")
	async listGateTemplates() {
		return { data: this.release.listGateTemplates() };
	}

	@Post("releases")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.manage")
	async createRelease(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			version: string;
			title: string;
			targetDate?: number;
			withStandardGates?: boolean;
		} & ActorBody,
	) {
		return {
			data: this.release.createRelease(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("releases")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.read")
	async listReleases(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.release.listReleases(orgId) };
	}

	@Get("releases/:releaseId")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.read")
	async getRelease(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
	) {
		return { data: this.release.getRelease(orgId, releaseId) };
	}

	@Patch("releases/:releaseId")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.manage")
	async updateRelease(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
		@Body()
		body: {
			title?: string;
			status?: ReleaseStatus;
			targetDate?: number;
		} & ActorBody,
	) {
		return {
			data: this.release.updateRelease(orgId, releaseId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("releases/:releaseId/gates")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.manage")
	async addGate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
		@Body()
		body: {
			gateKey: string;
			title: string;
			required?: boolean;
		} & ActorBody,
	) {
		return {
			data: this.release.addGate(orgId, releaseId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("releases/:releaseId/gates")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.read")
	async listGates(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
	) {
		return { data: this.release.listGates(orgId, releaseId) };
	}

	@Post("releases/:releaseId/gates/:gateId/sign-off")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.act")
	async signOffGate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
		@Param("gateId", new ParseUUIDPipe()) gateId: string,
		@Body()
		body: {
			decision: "passed" | "failed" | "waived";
			evidenceRef?: string;
			deviationNote?: string;
			expectedSnapshot?: Record<string, number>;
			actualSnapshot?: Record<string, number>;
		} & ActorBody,
	) {
		return {
			data: this.release.signOffGate(orgId, releaseId, gateId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("releases/:releaseId/progress")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.read")
	async getProgress(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
	) {
		return { data: this.release.getProgress(orgId, releaseId) };
	}

	@Get("releases/:releaseId/notes")
	@SetMetadata(RELEASE_PROGRESS_PERMISSION, "release.read")
	async getReleaseNotes(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("releaseId", new ParseUUIDPipe()) releaseId: string,
	) {
		return { data: this.release.getReleaseNotes(orgId, releaseId) };
	}
}
