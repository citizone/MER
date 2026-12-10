"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  ListGroup,
  ListGroupItem,
  Row,
  Spinner,
} from "reactstrap";
import { getStoredSession } from "@/lib/mer/api";
import {
  loadOnboardingChecklist,
  onboardingOrgId,
  syncOnboardingProgress,
  type OnboardingChecklist as Checklist,
  type OnboardingStep,
} from "@/lib/mer/onboarding";

// Onboarding checklist card (UX-07 / UX-07-T1 / UX-07-T2 / UX-NC02).
//
// Completion is derived from the owning modules on every load; the
// resume point is persisted per user so leaving mid-flow and coming
// back lands on the same unfinished step. Steps the caller cannot
// perform show "cần quản trị viên" instead of a dead link. The card
// hides itself once every flow is complete (unless `alwaysShow`).
const STATUS_BADGE: Record<
  OnboardingStep["status"],
  { color: string; label: string }
> = {
  done: { color: "success", label: "Đã xong" },
  pending: { color: "warning", label: "Chưa làm" },
  "needs-admin": { color: "secondary", label: "Cần quản trị viên" },
  unknown: { color: "danger", label: "Chưa kiểm tra được" },
};

export default function OnboardingChecklist({
  alwaysShow = false,
}: {
  alwaysShow?: boolean;
}) {
  const [checklist, setChecklist] = useState<Checklist | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncErrors, setSyncErrors] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const orgId = onboardingOrgId();
      const permissions = getStoredSession()?.permissions as
        string[] | undefined;
      const result = await loadOnboardingChecklist(orgId, permissions);
      setChecklist(result);
      // Persist the resume point (next unfinished step per flow).
      setSyncErrors(await syncOnboardingProgress(orgId, result));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !checklist) {
    return (
      <Card className="mb-3">
        <CardBody className="d-flex align-items-center gap-2 text-muted">
          <Spinner size="sm" /> Đang kiểm tra tiến độ thiết lập…
        </CardBody>
      </Card>
    );
  }
  if (!checklist) return null;

  const allDone = checklist.flows.every(flow => flow.nextStep === null);
  if (allDone && !alwaysShow) return null;

  const errors = [...checklist.errors, ...syncErrors];

  return (
    <Card className="mb-3">
      <CardBody>
        <div className="d-flex align-items-center justify-content-between mb-2">
          <h5 className="card-title mb-0">Hướng dẫn thiết lập</h5>
          <Button color="light" size="sm" onClick={() => void load()}>
            Kiểm tra lại
          </Button>
        </div>
        <p className="text-muted fs-13">
          Trạng thái từng bước được đọc từ dữ liệu thật của module sở hữu; tiến
          độ của bạn được lưu để quay lại đúng bước còn thiếu.
        </p>
        {allDone && (
          <Alert color="success" className="py-2">
            Đã hoàn tất cả ba luồng thiết lập, nhập danh mục và bán hàng đầu
            tiên.
          </Alert>
        )}
        {errors.length > 0 && (
          <Alert color="warning" className="py-2">
            Một số bước chưa kiểm tra hoặc chưa lưu được tiến độ:{" "}
            {errors.join(" · ")}
          </Alert>
        )}
        <Row>
          {checklist.flows.map(flow => (
            <Col key={flow.flowId} lg={4} className="mb-3">
              <h6 className="mb-2">{flow.title}</h6>
              <ListGroup flush>
                {flow.steps.map(step => {
                  const badge = STATUS_BADGE[step.status];
                  const isNext = flow.nextStep?.code === step.code;
                  const blocked =
                    step.status === "needs-admin" || step.canAct === false;
                  return (
                    <ListGroupItem
                      key={step.code}
                      className={isNext ? "bg-light" : undefined}
                    >
                      <div className="d-flex align-items-start justify-content-between gap-2">
                        <div>
                          <div className="fw-medium fs-13">
                            {step.title}{" "}
                            <span className="text-muted">({step.code})</span>
                          </div>
                          <div className="text-muted fs-12">
                            {step.description}
                            {step.detail ? ` · ${step.detail}` : ""}
                          </div>
                          {isNext && (
                            <div className="fs-12 mt-1">{step.guidance}</div>
                          )}
                          {isNext && blocked && (
                            <div className="text-muted fs-12 mt-1">
                              Bước này cần quản trị viên thực hiện — bạn chưa có
                              quyền {step.actionPermission}.
                            </div>
                          )}
                          {isNext && !blocked && step.status !== "done" && (
                            <Link
                              href={step.href}
                              className="btn btn-sm btn-primary mt-2"
                            >
                              Làm bước này
                            </Link>
                          )}
                        </div>
                        <Badge color={badge.color}>{badge.label}</Badge>
                      </div>
                    </ListGroupItem>
                  );
                })}
              </ListGroup>
              {flow.savedProgress && flow.nextStep && (
                <p className="text-muted fs-12 mt-2 mb-0">
                  Đang tiếp tục từ bước {flow.savedProgress.currentStepCode}
                  {flow.savedProgress.draftRef
                    ? ` · bản nháp ${flow.savedProgress.draftRef}`
                    : ""}
                  .
                </p>
              )}
            </Col>
          ))}
        </Row>
      </CardBody>
    </Card>
  );
}
