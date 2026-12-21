import { paginateListIfRequested } from "@mer/backend-platform";
import {
	Body,
	Controller,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ExecutiveWorkspaceService } from "../../application/executive-workspace.service";
import { EXECUTIVE_WORKSPACE_PERMISSION } from "./permission";
import { requireSessionActor } from "../../../../../../shared/session-actor";

interface ActorBody {
	actorId?: string;
}

/**
 * Executive Workspace API (WS): the role workspace registry, one
 * aggregated overview read, the cross-module approval inbox whose
 * decisions delegate to documents-approvals, the personal action
 * inbox, and the deterministic daily briefing. The workspace owns
 * no business figures — every number names its source module.
 * Every handler declares its permission.
 */
@Controller({ path: "orgs/:orgId/executive", version: "1" })
export class ExecutiveWorkspaceController {
	constructor(
		@Inject(ExecutiveWorkspaceService)
		private readonly executive: ExecutiveWorkspaceService,
	) {}

	// ── Workspace registry (WS-01/WS-02) ───────────────────────────────

	@Post("workspaces")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.manage")
	async createWorkspace(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			role: string;
			title: string;
			widgetKeys?: string[];
			menuRoutes?: string[];
			actions?: string[];
		} & ActorBody,
	) {
		return {
			data: this.executive.createWorkspace(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("workspaces")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async listWorkspaces(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("role") role?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: paginateListIfRequested(
				this.executive.listWorkspaces(orgId, { role }),
				page,
				pageSize,
			),
		};
	}

	@Get("workspaces/:workspaceId")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async getWorkspace(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
	) {
		return { data: this.executive.getWorkspace(orgId, workspaceId) };
	}

	@Patch("workspaces/:workspaceId")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.manage")
	async updateWorkspace(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("workspaceId", new ParseUUIDPipe()) workspaceId: string,
		@Body()
		body: {
			title?: string;
			widgetKeys?: string[];
			menuRoutes?: string[];
			actions?: string[];
		} & ActorBody,
	) {
		return {
			data: this.executive.updateWorkspace(orgId, workspaceId, body, {
				actorId: body.actorId,
			}),
		};
	}

	// ── Overview & briefing (WS-03) ────────────────────────────────────

	@Get("ceo-dashboard")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async getCeoDashboard(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("from") from: string,
		@Query("to") to: string,
		@Query("channel") channel?: string,
		@Query("branchId") branchId?: string,
	) {
		return {
			data: this.executive.getCeoDashboard(orgId, {
				from,
				to,
				channel,
				branchId,
			}),
		};
	}

	@Get("overview")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async getOverview(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("cycleId") cycleId?: string,
	) {
		return { data: this.executive.getOverview(orgId, { cycleId }) };
	}

	@Get("briefing")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async getBriefing(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("cycleId") cycleId?: string,
	) {
		return { data: this.executive.getBriefing(orgId, { cycleId }) };
	}

	// ── Approval inbox (WS-05) ─────────────────────────────────────────

	@Get("approvals")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async listApprovals(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("approverId") approverId?: string,
		@Query("role") role?: string,
	) {
		return {
			data: this.executive.listApprovals(orgId, { approverId, role }),
		};
	}

	@Post("approvals/:workflowId/decide")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.act")
	async decideApproval(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("workflowId", new ParseUUIDPipe()) workflowId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body()
		body: {
			decision: "approved" | "rejected";
			note?: string;
		} & ActorBody,
	) {
		return {
			data: this.executive.decideApproval(orgId, workflowId, body, {
				actorId: requireSessionActor(actorHeader),
			}),
		};
	}

	// ── Action items (WS-04/WS-05) ─────────────────────────────────────

	@Get("action-items")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async listActionItems(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("actorId") actorId?: string,
		@Query("role") role?: string,
	) {
		return {
			data: this.executive.listActionItems(orgId, { actorId, role }),
		};
	}

	@Get("digest")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async digest(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("cycleId") cycleId?: string,
	) {
		return { data: this.executive.getExecutiveDigest(orgId, { cycleId }) };
	}

	@Post("ask")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async ask(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { question: string; cycleId?: string },
	) {
		return { data: this.executive.askMetrics(orgId, body) };
	}

	@Get("prioritized-inbox")
	@SetMetadata(EXECUTIVE_WORKSPACE_PERMISSION, "executive.read")
	async prioritizedInbox(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("actorId") actorId?: string,
		@Query("role") role?: string,
	) {
		return {
			data: this.executive.prioritizedInbox(orgId, { actorId, role }),
		};
	}
}
