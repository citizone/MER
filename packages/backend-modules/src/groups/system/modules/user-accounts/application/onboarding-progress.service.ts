import { ApiError } from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { isOnboardingFlowId, isOnboardingStepCode } from "../domain/onboarding";
import type {
	OnboardingFlowId,
	OnboardingProgress,
} from "../domain/onboarding";

/**
 * Persistence seam for onboarding progress, keyed by
 * (tenant, user, flow). Like every MER module today the shipped
 * implementation is in-memory; a PostgreSQL implementation must
 * honour the same interface (one row per key, upsert on save).
 */
export interface OnboardingProgressStore {
	get(
		tenantId: string,
		userId: string,
		flowId: OnboardingFlowId,
	): OnboardingProgress | undefined;
	list(tenantId: string, userId: string): OnboardingProgress[];
	save(tenantId: string, userId: string, progress: OnboardingProgress): void;
	delete(tenantId: string, userId: string, flowId: OnboardingFlowId): boolean;
}

export class InMemoryOnboardingProgressStore implements OnboardingProgressStore {
	private readonly byKey = new Map<string, OnboardingProgress>();

	private key(
		tenantId: string,
		userId: string,
		flowId: OnboardingFlowId,
	): string {
		return `${tenantId.trim().toLowerCase()}|${userId}|${flowId}`;
	}

	get(
		tenantId: string,
		userId: string,
		flowId: OnboardingFlowId,
	): OnboardingProgress | undefined {
		const found = this.byKey.get(this.key(tenantId, userId, flowId));
		return found ? { ...found } : undefined;
	}

	list(tenantId: string, userId: string): OnboardingProgress[] {
		const prefix = `${tenantId.trim().toLowerCase()}|${userId}|`;
		return [...this.byKey.entries()]
			.filter(([key]) => key.startsWith(prefix))
			.map(([, progress]) => ({ ...progress }))
			.sort((a, b) => a.flowId.localeCompare(b.flowId));
	}

	save(tenantId: string, userId: string, progress: OnboardingProgress): void {
		this.byKey.set(this.key(tenantId, userId, progress.flowId), {
			...progress,
		});
	}

	delete(
		tenantId: string,
		userId: string,
		flowId: OnboardingFlowId,
	): boolean {
		return this.byKey.delete(this.key(tenantId, userId, flowId));
	}
}

export interface SaveOnboardingProgressInput {
	currentStepCode: string;
	draftRef?: string;
}

/**
 * UX-07-T2: save / resume / clear onboarding progress per
 * (org, user, flow). Saving is idempotent — repeating the same PUT
 * (double submit, retry after a network drop, UX-NC03) converges on
 * the same single record instead of duplicating it. Progress only
 * ever moves when the client confirms a step was reached; whether a
 * step is actually complete is re-derived from the owning module's
 * data on every checklist load, never stored here.
 */
export class OnboardingProgressService {
	constructor(
		private readonly store: OnboardingProgressStore = new InMemoryOnboardingProgressStore(),
		private readonly audit?: AuditStore,
		private readonly now: () => number = () => Date.now(),
	) {}

	listProgress(
		tenantId: string,
		userId: string,
	): { flows: OnboardingProgress[] } {
		this.requireUser(userId);
		return { flows: this.store.list(tenantId, userId) };
	}

	saveProgress(
		tenantId: string,
		userId: string,
		flowId: string,
		input: SaveOnboardingProgressInput,
	): OnboardingProgress {
		this.requireUser(userId);
		const flow = this.requireFlow(flowId);
		const currentStepCode =
			typeof input?.currentStepCode === "string"
				? input.currentStepCode.trim()
				: "";
		if (!isOnboardingStepCode(flow, currentStepCode)) {
			throw new ApiError(
				"ONBOARDING_STEP_INVALID",
				`Step ${currentStepCode || "(empty)"} does not belong to onboarding flow ${flow}`,
				400,
			);
		}
		if (input?.draftRef !== undefined && typeof input.draftRef !== "string") {
			throw new ApiError(
				"ONBOARDING_DRAFT_REF_INVALID",
				"draftRef must be a string",
				400,
			);
		}
		const draftRef = input?.draftRef?.trim() || undefined;
		if (draftRef && draftRef.length > 200) {
			throw new ApiError(
				"ONBOARDING_DRAFT_REF_INVALID",
				"draftRef must be at most 200 characters",
				400,
			);
		}
		const previous = this.store.get(tenantId, userId, flow);
		const progress: OnboardingProgress = {
			flowId: flow,
			currentStepCode,
			draftRef,
			updatedAt: this.now(),
		};
		this.store.save(tenantId, userId, progress);
		this.audit?.append({
			tenantId,
			actorId: userId,
			action: previous
				? "onboarding.step-resumed"
				: "onboarding.progress-saved",
			objectType: "onboarding-progress",
			objectId: flow,
			timestamp: progress.updatedAt,
			metadata: { currentStepCode, draftRef },
		});
		return { ...progress };
	}

	clearProgress(
		tenantId: string,
		userId: string,
		flowId: string,
	): { flowId: OnboardingFlowId; cleared: boolean } {
		this.requireUser(userId);
		const flow = this.requireFlow(flowId);
		const cleared = this.store.delete(tenantId, userId, flow);
		if (cleared) {
			this.audit?.append({
				tenantId,
				actorId: userId,
				action: "onboarding.flow-completed",
				objectType: "onboarding-progress",
				objectId: flow,
				timestamp: this.now(),
			});
		}
		return { flowId: flow, cleared };
	}

	private requireUser(userId: string): void {
		if (!userId?.trim()) {
			throw new ApiError(
				"ONBOARDING_ACTOR_REQUIRED",
				"Onboarding progress requires a signed-in user; please sign in again",
				401,
			);
		}
	}

	private requireFlow(flowId: string): OnboardingFlowId {
		if (!isOnboardingFlowId(flowId)) {
			throw new ApiError(
				"ONBOARDING_FLOW_INVALID",
				`Unknown onboarding flow: ${flowId}`,
				400,
			);
		}
		return flowId;
	}
}
