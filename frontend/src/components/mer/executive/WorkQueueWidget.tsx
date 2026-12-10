"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardBody, Spinner } from "reactstrap";
import { errText, fmtTime } from "@/components/mer/shared";
import {
  decideApproval,
  executiveOrgId,
  listActionItems,
  listApprovals,
  type ActionItem,
  type ApprovalInboxItem,
} from "@/lib/mer/executive";
import {
  canAccessAny,
  getSessionPermissions,
} from "@/lib/mer/permissions";

// ─────────────────────────────────────────────────────────────────────────────
// Work queue (FE-UP26): the five most urgent things waiting for the
// signed-in role, merged from executive action-items + the approval
// inbox, on the dashboard. Approvals can be decided in place with
// the existing decideApproval client. Hidden when the session's
// known permissions exclude the executive surface (owner/admin and
// unknown-permission sessions still see it — lib/mer/permissions).
// ─────────────────────────────────────────────────────────────────────────────

interface QueueItem {
  key: string;
  title: string;
  sublabel?: string;
  href: string;
  badge: string;
  badgeColor: string;
  /** Lower sorts first: severity, then oldest first. */
  rank: number;
  createdAt: number;
  workflowId?: string;
}

const SEVERITY_RANK: Record<string, number> = {
  critical: 0,
  warning: 2,
  info: 3,
};

function toQueue(
  approvals: ApprovalInboxItem[],
  actionItems: ActionItem[]
): QueueItem[] {
  const items: QueueItem[] = approvals.map(a => ({
    key: `approval:${a.workflowId}`,
    title: a.documentTitle,
    sublabel: `Phê duyệt · bước ${a.currentStep}/${a.stepCount}`,
    href: a.deeplink || "/modules/executive-workspace/approvals",
    badge: "Chờ duyệt",
    badgeColor: "warning",
    rank: 1,
    createdAt: 0,
    workflowId: a.workflowId,
  }));
  const approvalIds = new Set(approvals.map(a => a.workflowId));
  for (const item of actionItems) {
    // Action items already include approvals; the inbox copy wins
    // because it carries the workflow id needed to decide in place.
    if (item.kind === "approval" && approvalIds.has(item.sourceId)) continue;
    items.push({
      key: item.key,
      title: item.title,
      sublabel: item.createdAt ? fmtTime(item.createdAt) : undefined,
      href: item.deeplink || "/modules/executive-workspace/action-items",
      badge: item.kind === "approval" ? "Chờ duyệt" : "Cảnh báo",
      badgeColor:
        item.severity === "critical"
          ? "danger"
          : item.kind === "approval"
            ? "warning"
            : "info",
      rank: SEVERITY_RANK[item.severity ?? ""] ?? (item.kind === "approval" ? 1 : 3),
      createdAt: item.createdAt ?? 0,
      workflowId: item.kind === "approval" ? item.sourceId : undefined,
    });
  }
  return items
    .sort((a, b) => a.rank - b.rank || a.createdAt - b.createdAt)
    .slice(0, 5);
}

export default function WorkQueueWidget() {
  const [visible] = useState(() =>
    canAccessAny(
      ["executive.read", "executive.act"],
      getSessionPermissions()
    )
  );
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const orgId = executiveOrgId();

  const load = useCallback(async () => {
    if (!visible || !orgId) return;
    const [approvals, actionItems] = await Promise.allSettled([
      listApprovals(orgId),
      listActionItems(orgId),
    ]);
    if (approvals.status === "rejected" && actionItems.status === "rejected") {
      setError(errText(approvals.reason, "Không tải được hàng đợi việc."));
      setItems([]);
      return;
    }
    setError(null);
    setItems(
      toQueue(
        approvals.status === "fulfilled" ? approvals.value : [],
        actionItems.status === "fulfilled" ? actionItems.value : []
      )
    );
  }, [visible, orgId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!visible) return null;

  const decide = async (item: QueueItem, decision: "approved" | "rejected") => {
    if (!item.workflowId) return;
    setBusyKey(item.key);
    try {
      await decideApproval(orgId, item.workflowId, { decision });
      setItems(prev => (prev ?? []).filter(i => i.key !== item.key));
    } catch (e) {
      setError(errText(e, "Không xử lý được phê duyệt này."));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Card className="mb-3">
      <CardBody>
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h5 className="card-title mb-0">Hàng đợi việc của tôi</h5>
          <Link
            href="/modules/executive-workspace/action-items"
            className="btn btn-sm btn-light"
          >
            Xem tất cả
          </Link>
        </div>
        {items === null && !error && (
          <div className="d-flex align-items-center gap-2 text-muted fs-13">
            <Spinner size="sm" /> Đang tải việc cần xử lý…
          </div>
        )}
        {error && <p className="text-danger fs-13 mb-2">{error}</p>}
        {items !== null && items.length === 0 && !error && (
          <p className="text-muted fs-13 mb-0">
            Không có việc nào đang chờ. Mọi phê duyệt và cảnh báo đã được xử
            lý.
          </p>
        )}
        {(items ?? []).map(item => (
          <div
            key={item.key}
            className="d-flex align-items-center gap-2 py-2 border-bottom"
          >
            <Badge color={item.badgeColor} className="flex-shrink-0">
              {item.badge}
            </Badge>
            <div className="flex-grow-1 min-w-0">
              <Link href={item.href} className="fw-medium text-body">
                {item.title}
              </Link>
              {item.sublabel && (
                <div className="text-muted fs-12">{item.sublabel}</div>
              )}
            </div>
            {item.workflowId && (
              <div className="d-flex gap-1 flex-shrink-0">
                <Button
                  size="sm"
                  color="success"
                  className="btn-soft-success"
                  disabled={busyKey === item.key}
                  onClick={() => decide(item, "approved")}
                >
                  Duyệt
                </Button>
                <Button
                  size="sm"
                  color="danger"
                  className="btn-soft-danger"
                  disabled={busyKey === item.key}
                  onClick={() => decide(item, "rejected")}
                >
                  Từ chối
                </Button>
              </div>
            )}
          </div>
        ))}
      </CardBody>
    </Card>
  );
}
