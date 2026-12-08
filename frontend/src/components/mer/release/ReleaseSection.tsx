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
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  addGate,
  createRelease,
  getProgress,
  getReleaseNotes,
  listGateTemplates,
  listGates,
  listReleases,
  releaseOrgId,
  signOffGate,
  updateRelease,
  type GateTemplate,
  type Release,
  type ReleaseGate,
  type ReleaseNotes,
  type ReleaseProgress,
} from "@/lib/mer/release";

// ─────────────────────────────────────────────────────────────────────────────
// release-progress admin screens (frontend Phase 6 — FE-15).
// Submenus (from the generated menu map): releases / gate-templates.
// A release carries quality gates instantiated from the gate
// templates; it is ready to release only when every REQUIRED gate is
// passed or waived — the progress surface computes that, and the SEO
// gate (platform-seo) is one of the templates.
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  planning: "secondary",
  "in-gates": "info",
  released: "success",
  postponed: "warning",
  pending: "secondary",
  passed: "success",
  failed: "danger",
  waived: "warning",
};

const ReleasesView = () => {
  const orgId = useOrgId(releaseOrgId);
  const [page, setPage] = useState<PageResult<Release> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [templates, setTemplates] = useState<GateTemplate[]>([]);
  const [selected, setSelected] = useState<Release | null>(null);
  const [gates, setGates] = useState<ReleaseGate[]>([]);
  const [progress, setProgress] = useState<ReleaseProgress | null>(null);
  const [notes, setNotes] = useState<ReleaseNotes | null>(null);
  const [form, setForm] = useState({ version: "", title: "", targetDate: "" });
  const [gateForm, setGateForm] = useState({ templateKey: "", evidenceRef: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setPage(await listReleases(orgId, pageNum, 20));
      setTemplates(await listGateTemplates(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được danh sách phát hành."));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (release: Release) => {
    setError(null);
    try {
      setSelected(release);
      setGates(await listGates(orgId, release.id));
      setProgress(await getProgress(orgId, release.id));
      setNotes(await getReleaseNotes(orgId, release.id));
    } catch (e) {
      setError(errText(e, "Không mở được chi tiết phát hành."));
    }
  };

  const signOff = async (gate: ReleaseGate, status: "passed" | "failed" | "waived") => {
    if (!selected) return;
    setError(null);
    try {
      await signOffGate(orgId, selected.id, gate.id, {
        status,
        evidenceRef: gateForm.evidenceRef || undefined,
      });
      setSuccess(`Đã ký cổng ${gate.gateKey}: ${status}.`);
      await open(selected);
    } catch (e) {
      setError(errText(e, "Không ký được cổng."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tạo bản phát hành</h5>
          <Row>
            <Col md={2}>
              <FormGroup>
                <Label>Phiên bản</Label>
                <Input value={form.version} onChange={e => setForm({ ...form, version: e.target.value })} placeholder="v1.4.0" />
              </FormGroup>
            </Col>
            <Col md={6}>
              <FormGroup>
                <Label>Tiêu đề</Label>
                <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2}>
              <FormGroup>
                <Label>Ngày mục tiêu</Label>
                <Input type="date" value={form.targetDate} onChange={e => setForm({ ...form, targetDate: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end pb-3">
              <Button
                color="primary"
                disabled={busy || !form.version || !form.title}
                onClick={() =>
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await createRelease(orgId, {
                        version: form.version,
                        title: form.title,
                        targetDate: form.targetDate ? new Date(form.targetDate).getTime() : undefined,
                      });
                      setSuccess("Đã tạo bản phát hành (trạng thái planning).");
                      await load();
                    } catch (e) {
                      setError(errText(e, "Không tạo được bản phát hành."));
                    } finally {
                      setBusy(false);
                    }
                  })()
                }
              >
                {busy ? <Spinner size="sm" /> : "Tạo bản phát hành"}
              </Button>
            </Col>
          </Row>
        </CardBody>
      </Card>
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Bản phát hành</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Phiên bản</th>
                <th>Tiêu đề</th>
                <th>Trạng thái</th>
                <th>Ngày mục tiêu</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(r => (
                <tr key={r.id}>
                  <td>
                    <code>{r.version}</code>
                  </td>
                  <td className="fw-medium">{r.title}</td>
                  <td>
                    <Badge color={STATUS_BADGE[r.status]}>{r.status}</Badge>
                  </td>
                  <td className="fs-13">{r.targetDate ? fmtTime(r.targetDate) : "—"}</td>
                  <td className="text-nowrap">
                    <Button size="sm" color="primary" outline onClick={() => void open(r)}>
                      Cổng chất lượng
                    </Button>{" "}
                    {r.status === "planning" && (
                      <Button
                        size="sm"
                        color="light"
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateRelease(orgId, r.id, { status: "in-gates" });
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không chuyển trạng thái được."));
                            }
                          })()
                        }
                      >
                        Vào kiểm cổng
                      </Button>
                    )}{" "}
                    {r.status === "in-gates" && (
                      <Button
                        size="sm"
                        color="warning"
                        outline
                        onClick={() =>
                          void (async () => {
                            try {
                              await updateRelease(orgId, r.id, { status: "postponed" });
                              await load();
                            } catch (e) {
                              setError(errText(e, "Không hoãn được bản phát hành."));
                            }
                          })()
                        }
                      >
                        Hoãn
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
      {selected && (
        <Card>
          <CardBody>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <h5 className="card-title mb-0">
                {selected.version} — cổng chất lượng
              </h5>
              <Button size="sm" color="light" onClick={() => setSelected(null)}>
                Đóng
              </Button>
            </div>
            {progress && (
              <div className="d-flex align-items-center gap-3 mb-3 flex-wrap">
                <div className="progress flex-grow-1" style={{ height: 8, minWidth: 200 }}>
                  <div className="progress-bar bg-success" style={{ width: `${progress.progressPct}%` }} />
                </div>
                <span className="fs-13">
                  {progress.progressPct}% · đạt {progress.passed} · miễn trừ {progress.waived} · lỗi{" "}
                  {progress.failed} · chờ {progress.pending}
                </span>
                <Badge color={progress.readyToRelease ? "success" : "secondary"}>
                  {progress.readyToRelease
                    ? `Sẵn sàng phát hành (${progress.requiredPassed}/${progress.requiredTotal} cổng bắt buộc)`
                    : `Chưa sẵn sàng (${progress.requiredPassed}/${progress.requiredTotal} cổng bắt buộc)`}
                </Badge>
                {progress.readyToRelease && selected.status !== "released" && (
                  <Button
                    size="sm"
                    color="dark"
                    onClick={() =>
                      void (async () => {
                        try {
                          await updateRelease(orgId, selected.id, { status: "released" });
                          setSuccess("Đã đánh dấu phát hành.");
                          await load();
                          setSelected(null);
                        } catch (e) {
                          setError(errText(e, "Không đánh dấu phát hành được."));
                        }
                      })()
                    }
                  >
                    Đánh dấu đã phát hành
                  </Button>
                )}
              </div>
            )}
            <div className="d-flex gap-2 mb-3 flex-wrap">
              <Input
                type="select"
                style={{ maxWidth: 320 }}
                value={gateForm.templateKey}
                onChange={e => setGateForm({ ...gateForm, templateKey: e.target.value })}
              >
                <option value="">— Thêm cổng từ mẫu —</option>
                {templates.map(t => (
                  <option key={t.gateKey} value={t.gateKey}>
                    {t.gateKey} — {t.title} ({t.card}){t.required ? " · bắt buộc" : ""}
                  </option>
                ))}
              </Input>
              <Button
                color="primary"
                disabled={!gateForm.templateKey}
                onClick={() =>
                  void (async () => {
                    const tpl = templates.find(t => t.gateKey === gateForm.templateKey);
                    if (!tpl) return;
                    try {
                      await addGate(orgId, selected.id, {
                        gateKey: tpl.gateKey,
                        title: tpl.title,
                        required: tpl.required,
                      });
                      setSuccess("Đã thêm cổng từ mẫu.");
                      await open(selected);
                    } catch (e) {
                      setError(errText(e, "Không thêm được cổng."));
                    }
                  })()
                }
              >
                Thêm cổng
              </Button>
              <Input
                style={{ maxWidth: 320 }}
                placeholder="Bằng chứng khi ký (PR / link / ghi chú)"
                value={gateForm.evidenceRef}
                onChange={e => setGateForm({ ...gateForm, evidenceRef: e.target.value })}
              />
            </div>
            <Table hover responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Cổng</th>
                  <th>Bắt buộc</th>
                  <th>Trạng thái</th>
                  <th>Lệch</th>
                  <th>Ký bởi / lúc</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {gates.map(g => (
                  <tr key={g.id}>
                    <td className="fw-medium">
                      {g.title}
                      <div className="text-muted fs-12">
                        <code>{g.gateKey}</code>
                        {g.evidenceRef ? ` · bằng chứng: ${g.evidenceRef}` : ""}
                      </div>
                    </td>
                    <td>{g.required ? "Có" : "Không"}</td>
                    <td>
                      <Badge color={STATUS_BADGE[g.status]}>{g.status}</Badge>
                    </td>
                    <td className="fs-12">
                      {g.deviations.length === 0
                        ? "—"
                        : g.deviations.map((d, i) => (
                            <div key={i}>
                              {d.field}: kỳ vọng {d.expected} · thực tế {d.actual}
                            </div>
                          ))}
                      {g.deviationNote && <div className="text-muted">{g.deviationNote}</div>}
                    </td>
                    <td className="fs-13">
                      {g.signedOffBy ?? "—"}
                      {g.signedOffAt && <div className="text-muted fs-12">{fmtTime(g.signedOffAt)}</div>}
                    </td>
                    <td className="text-nowrap">
                      {g.status === "pending" || g.status === "failed" ? (
                        <React.Fragment>
                          <Button size="sm" color="success" outline onClick={() => void signOff(g, "passed")}>
                            Đạt
                          </Button>{" "}
                          <Button size="sm" color="danger" outline onClick={() => void signOff(g, "failed")}>
                            Không đạt
                          </Button>{" "}
                          <Button size="sm" color="warning" outline onClick={() => void signOff(g, "waived")}>
                            Miễn trừ
                          </Button>
                        </React.Fragment>
                      ) : (
                        <span className="text-muted fs-12">Đã ký</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {notes && (
              <React.Fragment>
                <h6 className="mt-3">Ghi chú phát hành</h6>
                <ul className="fs-13 mb-0">
                  {(notes.lines ?? []).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                  {(notes.gates ?? []).map(g => (
                    <li key={g.gateKey}>
                      Cổng {g.title}: {g.status}
                    </li>
                  ))}
                </ul>
              </React.Fragment>
            )}
            <p className="text-muted fs-13 mt-3 mb-0">
              Đo lường pilot sau phát hành (REL-05) được ghi ở màn hình Đo lường pilot của module này trong các đợt
              trước; thẻ REL-05 chỉ đóng khi có số liệu pilot thật trên môi trường triển khai.
            </p>
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
};

const GateTemplatesView = () => {
  const orgId = useOrgId(releaseOrgId);
  const [templates, setTemplates] = useState<GateTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listGateTemplates(orgId)
      .then(setTemplates)
      .catch(e => setError(errText(e, "Không tải được mẫu cổng.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Mẫu cổng phát hành</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Khoá cổng</th>
                <th>Tên cổng</th>
                <th>Thẻ nguồn</th>
                <th>Bắt buộc</th>
              </tr>
            </thead>
            <tbody>
              {templates.map(t => (
                <tr key={t.gateKey}>
                  <td>
                    <code>{t.gateKey}</code>
                  </td>
                  <td className="fw-medium">{t.title}</td>
                  <td>{t.card}</td>
                  <td>
                    <Badge color={t.required ? "danger" : "secondary"}>{t.required ? "Bắt buộc" : "Tuỳ chọn"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            Mẫu cổng là danh mục cố định của module (mỗi mẫu gắn với một thẻ nghiệm thu của dự án — build/test, cổng SEO,
            kiểm chứng nghiệp vụ…). Khi tạo bản phát hành, các cổng được thêm từ các mẫu này và ký kèm bằng chứng.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ReleaseSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    releases: "Bản phát hành & cổng chất lượng",
    "gate-templates": "Mẫu cổng phát hành",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[section] ?? "Tiến độ phát hành"} pageTitle="Điều hành · Phát hành" />
        {section === "releases" && <ReleasesView />}
        {section === "gate-templates" && <GateTemplatesView />}
      </div>
    </div>
  );
};

export default ReleaseSection;
