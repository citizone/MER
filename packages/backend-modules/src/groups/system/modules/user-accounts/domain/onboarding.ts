/**
 * Onboarding progress domain (UX-07-T2 / UX-NC02 / UX-NC03).
 *
 * The checklist itself is derived in the frontend from the owning
 * modules' real data (companies, warehouses, ledger accounts,
 * products, PIM publish batches, POS shifts/orders) — this record
 * deliberately stores NO "done" flags, so it can never drift from
 * the source data. It only remembers where a user left each flow:
 * the current step code plus an optional draft reference (for
 * example a PIM publish-batch id or a POS shift id) pointing at the
 * draft that still lives in the owning module.
 */
export const ONBOARDING_FLOW_IDS = ["setup", "import", "sale"] as const;

export type OnboardingFlowId = (typeof ONBOARDING_FLOW_IDS)[number];

/** Stable step codes per flow (docs/ux/07-onboarding-contextual-help.md §1.1). */
export const ONBOARDING_STEP_CODES: Record<
	OnboardingFlowId,
	readonly string[]
> = {
	setup: ["SETUP-01", "SETUP-02", "SETUP-03", "SETUP-04"],
	import: ["IMPORT-01", "IMPORT-02", "IMPORT-03"],
	sale: ["SALE-01", "SALE-02", "SALE-03"],
};

export function isOnboardingFlowId(value: string): value is OnboardingFlowId {
	return (ONBOARDING_FLOW_IDS as readonly string[]).includes(value);
}

export function isOnboardingStepCode(
	flowId: OnboardingFlowId,
	value: string,
): boolean {
	return ONBOARDING_STEP_CODES[flowId].includes(value);
}

export interface OnboardingProgress {
	flowId: OnboardingFlowId;
	currentStepCode: string;
	/** Reference to a draft in the owning module; never a copy of it. */
	draftRef?: string;
	updatedAt: number;
}
