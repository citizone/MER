import type { WorkspaceConfig } from "../domain/executive-workspace";

/**
 * Storage contract for the executive workspace module. The module
 * stores only workspace registry entries (role layouts); every
 * figure it serves is computed live by the owning modules. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface ExecutiveWorkspaceStore {
	insertWorkspace(workspace: WorkspaceConfig): void;
	updateWorkspace(workspace: WorkspaceConfig): void;
	listWorkspaces(tenantId: string): WorkspaceConfig[];
	findWorkspace(
		tenantId: string,
		workspaceId: string,
	): WorkspaceConfig | undefined;
	findWorkspaceByRole(
		tenantId: string,
		role: string,
	): WorkspaceConfig | undefined;
	deleteWorkspace(tenantId: string, workspaceId: string): void;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class InMemoryExecutiveWorkspaceStore implements ExecutiveWorkspaceStore {
	private readonly workspaces = new Map<string, WorkspaceConfig>();

	insertWorkspace(workspace: WorkspaceConfig): void {
		this.workspaces.set(workspace.id, workspace);
	}

	updateWorkspace(workspace: WorkspaceConfig): void {
		this.workspaces.set(workspace.id, workspace);
	}

	listWorkspaces(tenantId: string): WorkspaceConfig[] {
		const key = tenantKey(tenantId);
		return [...this.workspaces.values()].filter(
			(entry) => tenantKey(entry.tenantId) === key,
		);
	}

	findWorkspace(
		tenantId: string,
		workspaceId: string,
	): WorkspaceConfig | undefined {
		const found = this.workspaces.get(workspaceId);
		return found && tenantKey(found.tenantId) === tenantKey(tenantId)
			? found
			: undefined;
	}

	findWorkspaceByRole(
		tenantId: string,
		role: string,
	): WorkspaceConfig | undefined {
		return this.listWorkspaces(tenantId).find(
			(entry) => entry.role === role,
		);
	}

	deleteWorkspace(tenantId: string, workspaceId: string): void {
		if (this.findWorkspace(tenantId, workspaceId))
			this.workspaces.delete(workspaceId);
	}
}
