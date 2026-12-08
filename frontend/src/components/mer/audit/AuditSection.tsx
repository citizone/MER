"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Row,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  auditOrgId,
  getAuditEvent,
  getUserTimeline,
  listAuditAlerts,
  queryAuditLogs,
  type AuditAlert,
  type AuditEvent,
} from "@/lib/mer/audit";

// ─────────────────────────────────────────────────────────────────────────────
// audit-activity admin screens (frontend Phase 6 — FE-15, hệ thống).
// Submenus: audit-logs / alerts / timeline. Read-only by design: the
// audit store is append-only and hash-chained (AUD-01/AUD-05); the
// detail view shows the field-level diff and the chain hashes.
// ─────────────────────────────────────────────────────────────────────────────

const LogsView = () => {
  const orgId = useOrgId(auditOrgId);
  const [filter, setFilter] = useState({ actorId: "", action: "", objectType: "", objectId: "" });
  const [page, setPage] = useState<PageResult<AuditEvent> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const result = await queryAuditLogs(
        orgId,
        {
          actorId: filter.actorId || undefined,
          action: filter.action || undefined,
          objectType: filter.objectType || undefined,
          objectId: filter.objectId || undefined,
        },
        pageNum,
        20
      );
      setPage(result);
    } catch (e) {
      setError(errText(e, "Không tải được nhật ký audit."));
    }
  }, [orgId, filter, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = async (event: AuditEvent) => {
    try {
      setSelected(await getAuditEvent(orgId, event.id));
    } catch (e) {
      setError(errText(e, "Không tải được chi tiết sự kiện."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Row>
        <Col xl={selected ? 7 : 12}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Nhật ký audit</h5>
              <Row className="mb-3">
                {(
                  [
                    ["actorId", "Người thực hiện (ID)"],
                    ["action", "Hành động"],
                    ["objectType", "Loại đối tượng"],
                    ["objectId", "ID đối tượng"],
                  ] as const
                ).map(([key, label]) => (
                  <Col md={3} key={key}>
                    <FormGroup className="mb-0">
                      <Label className="fs-12">{label}</Label>
                      <Input
                        bsSize="sm"
                        value={filter[key]}
                        onChange={e => {
                          setFilter({ ...filter, [key]: e.target.value });
                          setPageNum(1);
                        }}
                      />
                    </FormGroup>
                  </Col>
                ))}
              </Row>
              <Table hover responsive className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Hành động</th>
                    <th>Đối tượng</th>
                    <th>Người thực hiện</th>
                    <th>Tầng</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {(page?.items ?? []).map(ev => (
                    <tr key={ev.id}>
                      <td className="fs-13">{fmtTime(ev.timestamp)}</td>
                      <td>
                        <Badge color="primary">{ev.action}</Badge>
                      </td>
                      <td className="fs-13">
                        {ev.objectType} · {ev.objectId}
                      </td>
                      <td className="fs-12">{ev.actorId}</td>
                      <td>{ev.tier}</td>
                      <td>
                        <Button size="sm" color="light" onClick={() => void openDetail(ev)}>
                          Chi tiết
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {(page?.items ?? []).length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Không có sự kiện nào khớp bộ lọc.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <Pager page={page} onChange={setPageNum} />
            </CardBody>
          </Card>
        </Col>
        {selected && (
          <Col xl={5}>
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Chi tiết sự kiện</h5>
                <p className="fs-13 mb-2">
                  <strong>{selected.action}</strong> · {fmtTime(selected.timestamp)}
                  {selected.correlationId && (
                    <span className="text-muted"> · correlation {selected.correlationId}</span>
                  )}
                </p>
                <h6>Thay đổi theo trường</h6>
                {selected.changes.length === 0 ? (
                  <p className="text-muted fs-13">Không có diff trường (sự kiện dạng tín hiệu).</p>
                ) : (
                  <Table size="sm" className="align-middle">
                    <thead>
                      <tr>
                        <th>Trường</th>
                        <th>Từ</th>
                        <th>Thành</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.changes.map((c, i) => (
                        <tr key={i}>
                          <td>{c.field}</td>
                          <td className="fs-12">{JSON.stringify(c.from)}</td>
                          <td className="fs-12">{JSON.stringify(c.to)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                <h6 className="mt-3">Chuỗi băm (AUD-05)</h6>
                <p className="fs-12 text-break mb-1">prev: {selected.prevHash}</p>
                <p className="fs-12 text-break mb-0">hash: {selected.hash}</p>
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>
    </React.Fragment>
  );
};

const AlertsView = () => {
  const orgId = useOrgId(auditOrgId);
  const [page, setPage] = useState<PageResult<AuditAlert> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listAuditAlerts(orgId, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, "Không tải được cảnh báo audit.")));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Cảnh báo hành động nhạy cảm (AUD-07)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Người thực hiện</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map((a, i) => (
                <tr key={`${a.eventId}-${i}`}>
                  <td className="fs-13">{fmtTime(a.timestamp)}</td>
                  <td>
                    <Badge color="danger">{a.action}</Badge>
                  </td>
                  <td className="fs-13">
                    {a.objectType} · {a.objectId}
                  </td>
                  <td className="fs-12">{a.actorId}</td>
                </tr>
              ))}
              {(page?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    Chưa có cảnh báo nào.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
          <p className="text-muted fs-13 mt-3 mb-0">
            Cảnh báo phát sinh từ các hành động nhạy cảm: xuất dữ liệu, thay đổi quyền, xoá bản ghi, đăng nhập thất bại.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const TimelineView = () => {
  const orgId = useOrgId(auditOrgId);
  const [userId, setUserId] = useState("");
  const [page, setPage] = useState<PageResult<AuditEvent> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (p = 1) => {
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      setPage(await getUserTimeline(orgId, userId, p, 20));
      setPageNum(p);
    } catch (e) {
      setError(errText(e, "Không tải được dòng thời gian."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Dòng thời gian theo người dùng (AUD-04)</h5>
          <div className="d-flex gap-2 mb-3">
            <Input
              placeholder="ID người dùng (account id)"
              value={userId}
              onChange={e => setUserId(e.target.value)}
            />
            <Button color="primary" disabled={busy || !userId} onClick={() => void load(1)}>
              Tra cứu
            </Button>
          </div>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(ev => (
                <tr key={ev.id}>
                  <td className="fs-13">{fmtTime(ev.timestamp)}</td>
                  <td>
                    <Badge color="primary">{ev.action}</Badge>
                  </td>
                  <td className="fs-13">
                    {ev.objectType} · {ev.objectId}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={p => void load(p)} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AuditSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    "audit-logs": "Nhật ký audit",
    alerts: "Cảnh báo nhạy cảm",
    timeline: "Dòng thời gian người dùng",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Nhật ký & Audit"}
          pageTitle="Hệ thống · Audit"
        />
        {section === "audit-logs" && <LogsView />}
        {section === "alerts" && <AlertsView />}
        {section === "timeline" && <TimelineView />}
      </div>
    </div>
  );
};

export default AuditSection;
