import type {
	CanaryRollout,
	Release,
	ReleaseChange,
	ReleaseGate,
} from "../domain/release-progress";

/**
 * Storage contract for the release-progress module. It stores only
 * releases and their gate checklist — the evidence behind a gate
 * (test runs, fixtures, restores) stays in the owning modules and CI
 * systems and is referenced by evidenceRef. The same interface is
 * what a persistent (PostgreSQL) implementation must honour.
 */
export interface ReleaseProgressStore {
	insertRelease(release: Release): void;
	updateRelease(release: Release): void;
	listReleases(tenantId: string): Release[];
	findRelease(tenantId: string, releaseId: string): Release | undefined;
	insertGate(gate: ReleaseGate): void;
	updateGate(gate: ReleaseGate): void;
	listGates(tenantId: string, releaseId: string): ReleaseGate[];
	findGate(
		tenantId: string,
		releaseId: string,
		gateId: string,
	): ReleaseGate | undefined;
	insertChange(change: ReleaseChange): void;
	listChanges(tenantId: string, releaseId: string): ReleaseChange[];
	insertCanary(canary: CanaryRollout): void;
	updateCanary(canary: CanaryRollout): void;
	listCanaries(tenantId: string, releaseId: string): CanaryRollout[];
	findCanary(
		tenantId: string,
		releaseId: string,
		canaryId: string,
	): CanaryRollout | undefined;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class InMemoryReleaseProgressStore implements ReleaseProgressStore {
	private readonly releases = new Map<string, Release>();
	private readonly gates = new Map<string, ReleaseGate>();
	private readonly changes = new Map<string, ReleaseChange>();
	private readonly canaries = new Map<string, CanaryRollout>();

	insertRelease(release: Release): void {
		this.releases.set(release.id, release);
	}

	updateRelease(release: Release): void {
		this.releases.set(release.id, release);
	}

	listReleases(tenantId: string): Release[] {
		const key = tenantKey(tenantId);
		return [...this.releases.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findRelease(tenantId: string, releaseId: string): Release | undefined {
		const found = this.releases.get(releaseId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	insertGate(gate: ReleaseGate): void {
		this.gates.set(gate.id, gate);
	}

	updateGate(gate: ReleaseGate): void {
		this.gates.set(gate.id, gate);
	}

	listGates(tenantId: string, releaseId: string): ReleaseGate[] {
		const key = tenantKey(tenantId);
		return [...this.gates.values()].filter(
			(entry) =>
				tenantKey(entry.tenantId) === key &&
				entry.releaseId === releaseId,
		);
	}

	findGate(
		tenantId: string,
		releaseId: string,
		gateId: string,
	): ReleaseGate | undefined {
		const found = this.gates.get(gateId);
		return found &&
			tenantKey(found.tenantId) === tenantKey(tenantId) &&
			found.releaseId === releaseId
			? found
			: undefined;
	}

	insertChange(change: ReleaseChange): void {
		this.changes.set(change.id, change);
	}

	listChanges(tenantId: string, releaseId: string): ReleaseChange[] {
		const key = tenantKey(tenantId);
		return [...this.changes.values()].filter(
			(entry) =>
				tenantKey(entry.tenantId) === key &&
				entry.releaseId === releaseId,
		);
	}

	insertCanary(canary: CanaryRollout): void {
		this.canaries.set(canary.id, canary);
	}

	updateCanary(canary: CanaryRollout): void {
		this.canaries.set(canary.id, canary);
	}

	listCanaries(tenantId: string, releaseId: string): CanaryRollout[] {
		const key = tenantKey(tenantId);
		return [...this.canaries.values()].filter(
			(entry) =>
				tenantKey(entry.tenantId) === key &&
				entry.releaseId === releaseId,
		);
	}

	findCanary(
		tenantId: string,
		releaseId: string,
		canaryId: string,
	): CanaryRollout | undefined {
		const found = this.canaries.get(canaryId);
		return found &&
			tenantKey(found.tenantId) === tenantKey(tenantId) &&
			found.releaseId === releaseId
			? found
			: undefined;
	}
}
