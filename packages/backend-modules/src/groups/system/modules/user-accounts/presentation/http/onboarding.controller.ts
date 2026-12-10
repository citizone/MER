import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Put,
	SetMetadata,
} from "@nestjs/common";
import { OnboardingProgressService } from "../../application/onboarding-progress.service";
import type { SaveOnboardingProgressInput } from "../../application/onboarding-progress.service";
import { USER_ACCOUNTS_PERMISSION } from "./permission";

/**
 * Onboarding progress API (UX-07-T2 / UX-NC02 / UX-NC03), owned by
 * user-accounts because progress is keyed by (org, user, flow).
 *
 * The caller identity comes from the `x-actor-id` header, which the
 * API session guard overwrites from the authenticated api_sessions
 * row on every request — a client-supplied value never survives the
 * guard, so progress cannot be read or written for another user.
 * Sessions issued before account_id was recorded on api_sessions
 * have no actor and must sign in again (401 ONBOARDING_ACTOR_REQUIRED).
 */
@Controller({ path: "orgs/:orgId/onboarding", version: "1" })
export class OnboardingController {
	constructor(
		@Inject(OnboardingProgressService)
		private readonly onboarding: OnboardingProgressService,
	) {}

	@Get("progress")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.onboarding.read")
	async listProgress(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return {
			data: this.onboarding.listProgress(orgId, actorId ?? ""),
		};
	}

	@Put("progress/:flowId")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.onboarding.write")
	async saveProgress(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("flowId") flowId: string,
		@Headers("x-actor-id") actorId: string | undefined,
		@Body() body: SaveOnboardingProgressInput,
	) {
		return {
			data: this.onboarding.saveProgress(
				orgId,
				actorId ?? "",
				flowId,
				body ?? { currentStepCode: "" },
			),
		};
	}

	@Delete("progress/:flowId")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.onboarding.write")
	async clearProgress(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("flowId") flowId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return {
			data: this.onboarding.clearProgress(orgId, actorId ?? "", flowId),
		};
	}
}
