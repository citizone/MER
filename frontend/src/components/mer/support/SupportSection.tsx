"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  approveExchange,
  closeTicket,
  completeClaim,
  createCenter,
  createClaim,
  createTicketFromConversation,
  diagnoseClaim,
  getPolicy,
  listCenters,
  listClaims,
  listPacks,
  listSerials,
  listTickets,
  lookupSerial,
  registerSerial,
  registerSerialsFromSale,
  rejectClaim,
  resolveTicket,
  sellExtendedWarranty,
  startRepair,
  startTicket,
  supportOrgId,
  updatePolicy,
  type ExtendedWarrantyPack,
  type SerialRecord,
  type SupportTicket,
  type WarrantyCenter,
  type WarrantyClaim,
  type WarrantyLookup,
  type WarrantyPolicy,
} from "@/lib/mer/support";

// ─────────────────────────────────────────────────────────────────────────────
// support-warranty admin screens (frontend Phase 5 — FE-14 part).
// Submenus: centers / serials / lookup / packs / claims / tickets /
// policy.
// ─────────────────────────────────────────────────────────────────────────────

const CentersView = () => {
  const orgId = useOrgId(supportOrgId);
  const [page, setPage] = useState<PageResult<WarrantyCenter> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", address: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(await listCenters(orgId, pageNum, 20));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Trung tâm bảo hành</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Tên trung tâm</th>
                          <th>Địa chỉ</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(c => (
                          <tr key={c.id}>
                            <td className="fw-medium">{c.name}</td>
                            <td>{c.address ?? "—"}</td>
                            <td>
                              <Badge color={c.active ? "success" : "secondary"}>
                                {c.active ? "Đang hoạt động" : "Ngừng"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={3} className="text-muted">
                              Chưa có trung tâm bảo hành nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thêm trung tâm</h5>
              <FormGroup>
                <Label>Tên trung tâm</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Địa chỉ</Label>
                <Input
                  value={form.address}
                  onChange={e => setForm({ ...form, address: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setSuccess(null);
                  try {
                    await createCenter(orgId!, {
                      name: form.name,
                      address: form.address || undefined,
                    });
                    setSuccess("Đã thêm trung tâm bảo hành.");
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Thêm trung tâm
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const SerialsView = () => {
  const orgId = useOrgId(supportOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<SerialRecord> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    serial: "",
    sku: "",
    category: "",
    customerId: "",
    warrantyMonths: "12",
  });
  const [saleForm, setSaleForm] = useState({
    sourceType: "pos-order",
    sourceId: "",
    lines: "IMEI-356938035643810:DT-XIAOMI-14",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listSerials(
          orgId,
          { status: (status || undefined) as SerialRecord["status"] | undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Sổ serial / IMEI</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 160 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  <option value="active">Đang hiệu lực</option>
                  <option value="exchanged">Đã đổi máy</option>
                  <option value="retired">Đã thu hồi</option>
                </Input>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Serial</th>
                          <th>SKU</th>
                          <th>Nguồn bán</th>
                          <th>Ngày bán</th>
                          <th>Hết bảo hành</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(s => (
                          <tr key={s.id}>
                            <td className="fw-medium font-monospace fs-12">{s.serial}</td>
                            <td>{s.sku}</td>
                            <td>
                              {s.sourceType}
                              {s.sourceId && (
                                <div className="text-muted fs-11">{s.sourceId}</div>
                              )}
                            </td>
                            <td>{fmtTime(s.soldAt)}</td>
                            <td>{fmtTime(s.warrantyExpiresAt)}</td>
                            <td>
                              <Badge
                                color={
                                  s.status === "active"
                                    ? "success"
                                    : s.status === "exchanged"
                                      ? "info"
                                      : "dark"
                                }
                              >
                                {s.status === "active"
                                  ? "Đang hiệu lực"
                                  : s.status === "exchanged"
                                    ? "Đã đổi máy"
                                    : "Đã thu hồi"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có serial nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
              <p className="text-muted fs-12 mt-3 mb-0">
                POS, B2B và omnichannel tự đăng ký serial khi bán qua cùng một
                service — màn hình này dùng cho đăng ký thủ công và tra cứu.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Đăng ký serial thủ công</h5>
              <FormGroup>
                <Label>Serial / IMEI</Label>
                <Input
                  value={form.serial}
                  onChange={e => setForm({ ...form, serial: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>SKU</Label>
                <Input
                  value={form.sku}
                  onChange={e => setForm({ ...form, sku: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Danh mục (cho cửa sổ đổi trả theo chính sách)</Label>
                <Input
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  placeholder="VD: dien-thoai"
                />
              </FormGroup>
              <FormGroup>
                <Label>ID khách hàng (tuỳ chọn)</Label>
                <Input
                  value={form.customerId}
                  onChange={e => setForm({ ...form, customerId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Số tháng bảo hành</Label>
                <Input
                  type="number"
                  value={form.warrantyMonths}
                  onChange={e => setForm({ ...form, warrantyMonths: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      registerSerial(orgId!, {
                        serial: form.serial,
                        sku: form.sku,
                        category: form.category || undefined,
                        customerId: form.customerId || undefined,
                        warrantyMonths: Number(form.warrantyMonths),
                      }),
                    "Đã đăng ký serial."
                  )
                }
              >
                Đăng ký serial
              </Button>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Đăng ký hàng loạt từ đơn bán</h5>
              <FormGroup>
                <Label>Nguồn đơn</Label>
                <Input
                  type="select"
                  value={saleForm.sourceType}
                  onChange={e => setSaleForm({ ...saleForm, sourceType: e.target.value })}
                >
                  <option value="pos-order">Đơn POS</option>
                  <option value="b2b-order">Đơn B2B</option>
                  <option value="omni-order">Đơn omnichannel</option>
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Mã đơn nguồn</Label>
                <Input
                  value={saleForm.sourceId}
                  onChange={e => setSaleForm({ ...saleForm, sourceId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Dòng serial (mỗi dòng: SERIAL:SKU)</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={saleForm.lines}
                  onChange={e => setSaleForm({ ...saleForm, lines: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      registerSerialsFromSale(orgId!, {
                        sourceType: saleForm.sourceType as SerialRecord["sourceType"],
                        sourceId: saleForm.sourceId,
                        lines: saleForm.lines
                          .split("\n")
                          .map(l => l.trim())
                          .filter(Boolean)
                          .map(l => {
                            const [serial, sku] = l.split(":");
                            return {
                              serial: (serial ?? "").trim(),
                              sku: (sku ?? "").trim(),
                            };
                          }),
                      }),
                    "Đã đăng ký serial từ đơn bán."
                  )
                }
              >
                Đăng ký từ đơn
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const LookupView = () => {
  const orgId = useOrgId(supportOrgId);
  const [serial, setSerial] = useState("");
  const [result, setResult] = useState<WarrantyLookup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!orgId || !serial) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await lookupSerial(orgId, serial));
    } catch (e) {
      setError(errText(e));
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  const COVERAGE: Record<WarrantyLookup["coverage"], { color: string; label: string }> = {
    "in-warranty": { color: "success", label: "Còn bảo hành" },
    expired: { color: "danger", label: "Hết bảo hành" },
    exchanged: { color: "info", label: "Đã đổi máy" },
    retired: { color: "dark", label: "Đã thu hồi" },
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Tra cứu bảo hành theo serial</h5>
          <div className="d-flex gap-2 mb-3" style={{ maxWidth: 560 }}>
            <Input
              value={serial}
              onChange={e => setSerial(e.target.value)}
              placeholder="Nhập serial / IMEI"
              onKeyDown={e => {
                if (e.key === "Enter") void run();
              }}
            />
            <Button color="primary" disabled={busy || !serial} onClick={() => void run()}>
              Tra cứu
            </Button>
          </div>
          {result && (
            <React.Fragment>
              <Alert
                color={COVERAGE[result.coverage].color === "dark" ? "dark" : COVERAGE[result.coverage].color}
                className="py-2"
              >
                Tình trạng bảo hành:{" "}
                <strong>{COVERAGE[result.coverage].label}</strong> — hết hạn{" "}
                {fmtTime(result.serial.warrantyExpiresAt)} (gói {result.serial.warrantyMonths}{" "}
                tháng, bán ngày {fmtTime(result.serial.soldAt)})
              </Alert>
              <Row>
                <Col md={6}>
                  <h6>Linh kiện con (bundle)</h6>
                  {result.components.length === 0 ? (
                    <p className="text-muted fs-13">Không có linh kiện con.</p>
                  ) : (
                    <Table size="sm" className="align-middle">
                      <thead>
                        <tr>
                          <th>Serial</th>
                          <th>SKU</th>
                          <th>Hết BH</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.components.map(c => (
                          <tr key={c.serial}>
                            <td className="font-monospace fs-12">{c.serial}</td>
                            <td>{c.sku}</td>
                            <td>{fmtTime(c.warrantyExpiresAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </Col>
                <Col md={6}>
                  <h6>Lịch sử yêu cầu bảo hành</h6>
                  {result.claims.length === 0 ? (
                    <p className="text-muted fs-13">Chưa có yêu cầu nào.</p>
                  ) : (
                    <Table size="sm" className="align-middle">
                      <thead>
                        <tr>
                          <th>Số</th>
                          <th>Vấn đề</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.claims.map(c => (
                          <tr key={c.id}>
                            <td>{c.number}</td>
                            <td>{c.issue}</td>
                            <td>{c.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                </Col>
              </Row>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PacksView = () => {
  const orgId = useOrgId(supportOrgId);
  const [page, setPage] = useState<PageResult<ExtendedWarrantyPack> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [serials, setSerials] = useState<SerialRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ serialId: "", extraMonths: "12", fee: "499000" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [packs, serialPage] = await Promise.all([
        listPacks(orgId, {}, pageNum, 20),
        listSerials(orgId, {}, 1, 100),
      ]);
      setPage(packs);
      setSerials(serialPage.items);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Gói bảo hành mở rộng đã bán</h5>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Serial</th>
                          <th>Tháng cộng thêm</th>
                          <th>Phí gói</th>
                          <th>Ngày bán</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(p => (
                          <tr key={p.id}>
                            <td className="font-monospace fs-12">
                              {serials.find(s => s.id === p.serialId)?.serial ??
                                p.serialId.slice(0, 8)}
                            </td>
                            <td>+{p.extraMonths} tháng</td>
                            <td>{fmtVnd(p.fee)}</td>
                            <td>{fmtTime(p.soldAt)}</td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={4} className="text-muted">
                              Chưa bán gói mở rộng nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Bán gói bảo hành mở rộng</h5>
              <FormGroup>
                <Label>Serial</Label>
                <Input
                  type="select"
                  value={form.serialId}
                  onChange={e => setForm({ ...form, serialId: e.target.value })}
                >
                  <option value="">— Chọn serial —</option>
                  {serials
                    .filter(s => s.status === "active")
                    .map(s => (
                      <option key={s.id} value={s.id}>
                        {s.serial} ({s.sku})
                      </option>
                    ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Số tháng cộng thêm</Label>
                <Input
                  type="number"
                  value={form.extraMonths}
                  onChange={e => setForm({ ...form, extraMonths: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Phí gói (VNĐ)</Label>
                <Input
                  type="number"
                  value={form.fee}
                  onChange={e => setForm({ ...form, fee: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  setSuccess(null);
                  try {
                    await sellExtendedWarranty(orgId!, form.serialId, {
                      extraMonths: Number(form.extraMonths),
                      fee: Number(form.fee),
                    });
                    setSuccess(
                      "Đã bán gói mở rộng — hạn bảo hành của serial đã được cộng thêm."
                    );
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Bán gói
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CLAIM_BADGE: Record<WarrantyClaim["status"], string> = {
  reported: "secondary",
  diagnosed: "info",
  "in-repair": "warning",
  done: "success",
  rejected: "danger",
};

const CLAIM_LABEL: Record<WarrantyClaim["status"], string> = {
  reported: "Mới tiếp nhận",
  diagnosed: "Đã chẩn đoán",
  "in-repair": "Đang sửa",
  done: "Hoàn thành",
  rejected: "Từ chối",
};

const ClaimsView = () => {
  const orgId = useOrgId(supportOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<WarrantyClaim> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [centers, setCenters] = useState<WarrantyCenter[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<WarrantyClaim | null>(null);
  const [form, setForm] = useState({ serial: "", issue: "", issueType: "manufacturer-defect", centerId: "" });
  const [diag, setDiag] = useState({ diagnosis: "", estimatedCost: "" });
  const [actualCost, setActualCost] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [replacementSerial, setReplacementSerial] = useState("");

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [claims, centerPage] = await Promise.all([
        listClaims(
          orgId,
          { status: (status || undefined) as WarrantyClaim["status"] | undefined },
          pageNum,
          20
        ),
        listCenters(orgId, 1, 100),
      ]);
      setPage(claims);
      setCenters(centerPage.items);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const result = (await fn()) as WarrantyClaim | undefined;
      if (result && typeof result === "object" && "id" in result) setSelected(result);
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={selected ? 7 : 12}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Yêu cầu bảo hành</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 180 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(CLAIM_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Số phiếu</th>
                          <th>Vấn đề</th>
                          <th>Trong BH?</th>
                          <th>Ước tính</th>
                          <th>BH chi trả</th>
                          <th>Khách trả</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(c => (
                          <tr
                            key={c.id}
                            onClick={() => setSelected(c)}
                            style={{ cursor: "pointer" }}
                            className={selected?.id === c.id ? "table-active" : ""}
                          >
                            <td className="fw-medium">{c.number}</td>
                            <td>
                              {c.issue}
                              <div className="text-muted fs-11">{c.issueType}</div>
                            </td>
                            <td>
                              <Badge color={c.inWarranty ? "success" : "warning"}>
                                {c.inWarranty ? "Còn BH" : "Hết BH"}
                              </Badge>
                            </td>
                            <td>{fmtVnd(c.estimatedCost)}</td>
                            <td>{fmtVnd(c.coveredAmount)}</td>
                            <td>{fmtVnd(c.customerCharge)}</td>
                            <td>
                              <Badge color={CLAIM_BADGE[c.status]}>
                                {CLAIM_LABEL[c.status]}
                              </Badge>
                              {c.outcome && (
                                <div className="text-muted fs-11">
                                  Kết quả: {c.outcome}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={7} className="text-muted">
                              Chưa có yêu cầu bảo hành nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tiếp nhận yêu cầu mới</h5>
              <Row>
                <Col md={4}>
                  <FormGroup>
                    <Label>Serial</Label>
                    <Input
                      value={form.serial}
                      onChange={e => setForm({ ...form, serial: e.target.value })}
                    />
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Loại lỗi</Label>
                    <Input
                      type="select"
                      value={form.issueType}
                      onChange={e => setForm({ ...form, issueType: e.target.value })}
                    >
                      <option value="manufacturer-defect">Lỗi nhà sản xuất</option>
                      <option value="accidental">Tai nạn (rơi vỡ, vào nước)</option>
                      <option value="wear">Hao mòn tự nhiên</option>
                      <option value="other">Khác</option>
                    </Input>
                  </FormGroup>
                </Col>
                <Col md={4}>
                  <FormGroup>
                    <Label>Trung tâm tiếp nhận</Label>
                    <Input
                      type="select"
                      value={form.centerId}
                      onChange={e => setForm({ ...form, centerId: e.target.value })}
                    >
                      <option value="">— Chọn trung tâm —</option>
                      {centers.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Input>
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup>
                <Label>Mô tả vấn đề</Label>
                <Input
                  value={form.issue}
                  onChange={e => setForm({ ...form, issue: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createClaim(orgId!, {
                        serial: form.serial,
                        issue: form.issue,
                        issueType: form.issueType as WarrantyClaim["issueType"],
                        centerId: form.centerId || undefined,
                      }),
                    "Đã tiếp nhận yêu cầu bảo hành."
                  )
                }
              >
                Tiếp nhận
              </Button>
            </CardBody>
          </Card>
        </Col>
        {selected && (
          <Col xl={5}>
            <Card>
              <CardBody>
                <div className="d-flex align-items-center mb-3">
                  <h5 className="card-title mb-0 flex-grow-1">
                    {selected.number} — xử lý bảo hành
                  </h5>
                  <Button size="sm" close onClick={() => setSelected(null)} />
                </div>
                <p className="fs-13 mb-1">
                  Vấn đề: <strong>{selected.issue}</strong> ({selected.issueType})
                </p>
                <p className="fs-13">
                  {selected.inWarranty ? (
                    <Badge color="success">Còn bảo hành — BH chi trả</Badge>
                  ) : (
                    <Badge color="warning">Hết bảo hành — khách trả</Badge>
                  )}{" "}
                  <Badge color={CLAIM_BADGE[selected.status]}>
                    {CLAIM_LABEL[selected.status]}
                  </Badge>
                </p>
                {selected.diagnosis && (
                  <p className="fs-13">
                    Chẩn đoán: {selected.diagnosis} · Ước tính{" "}
                    {fmtVnd(selected.estimatedCost)}
                    {selected.actualCost !== undefined &&
                      ` · Thực tế ${fmtVnd(selected.actualCost)}`}
                  </p>
                )}
                {selected.status === "reported" && (
                  <React.Fragment>
                    <h6 className="mt-3">Chẩn đoán</h6>
                    <FormGroup>
                      <Label>Kết luận chẩn đoán</Label>
                      <Input
                        value={diag.diagnosis}
                        onChange={e => setDiag({ ...diag, diagnosis: e.target.value })}
                      />
                    </FormGroup>
                    <FormGroup>
                      <Label>Chi phí ước tính (VNĐ)</Label>
                      <Input
                        type="number"
                        value={diag.estimatedCost}
                        onChange={e =>
                          setDiag({ ...diag, estimatedCost: e.target.value })
                        }
                      />
                    </FormGroup>
                    <Button
                      size="sm"
                      color="primary"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () =>
                            diagnoseClaim(orgId!, selected.id, {
                              diagnosis: diag.diagnosis,
                              estimatedCost: Number(diag.estimatedCost || 0),
                            }),
                          "Đã ghi chẩn đoán — phần BH chi trả/khách trả đã được tính."
                        )
                      }
                    >
                      Ghi chẩn đoán
                    </Button>
                  </React.Fragment>
                )}
                {selected.status === "diagnosed" && (
                  <div className="d-flex gap-1 mt-3">
                    <Button
                      size="sm"
                      color="warning"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          () => startRepair(orgId!, selected.id),
                          "Đã chuyển sang đang sửa chữa."
                        )
                      }
                    >
                      Bắt đầu sửa
                    </Button>
                  </div>
                )}
                {selected.status === "in-repair" && (
                  <React.Fragment>
                    <h6 className="mt-3">Hoàn thành sửa chữa</h6>
                    <div className="d-flex gap-2">
                      <Input
                        type="number"
                        placeholder="Chi phí thực tế (VNĐ)"
                        value={actualCost}
                        onChange={e => setActualCost(e.target.value)}
                      />
                      <Button
                        color="success"
                        disabled={busy || !actualCost}
                        onClick={() =>
                          void act(
                            () => completeClaim(orgId!, selected.id, Number(actualCost)),
                            "Đã hoàn thành yêu cầu bảo hành."
                          )
                        }
                      >
                        Hoàn thành
                      </Button>
                    </div>
                  </React.Fragment>
                )}
                {(selected.status === "reported" || selected.status === "diagnosed") && (
                  <React.Fragment>
                    <h6 className="mt-4">Duyệt đổi máy (theo cửa sổ đổi trả của chính sách)</h6>
                    <div className="d-flex gap-2 mb-3">
                      <Input
                        placeholder="Serial máy thay thế (tuỳ chọn)"
                        value={replacementSerial}
                        onChange={e => setReplacementSerial(e.target.value)}
                      />
                      <Button
                        color="info"
                        disabled={busy}
                        onClick={() =>
                          void act(
                            () =>
                              approveExchange(
                                orgId!,
                                selected.id,
                                replacementSerial || undefined
                              ),
                            "Đã duyệt đổi máy — serial cũ thu hồi, máy mới kế thừa hạn BH còn lại."
                          )
                        }
                      >
                        Duyệt đổi
                      </Button>
                    </div>
                    <h6>Từ chối bảo hành</h6>
                    <div className="d-flex gap-2">
                      <Input
                        placeholder="Lý do từ chối"
                        value={rejectReason}
                        onChange={e => setRejectReason(e.target.value)}
                      />
                      <Button
                        color="danger"
                        outline
                        disabled={busy || !rejectReason}
                        onClick={() =>
                          void act(
                            () => rejectClaim(orgId!, selected.id, rejectReason),
                            "Đã từ chối yêu cầu bảo hành."
                          )
                        }
                      >
                        Từ chối
                      </Button>
                    </div>
                  </React.Fragment>
                )}
                {selected.rejectionReason && (
                  <p className="text-danger fs-13 mt-3 mb-0">
                    Lý do từ chối: {selected.rejectionReason}
                  </p>
                )}
              </CardBody>
            </Card>
          </Col>
        )}
      </Row>
    </React.Fragment>
  );
};

const TICKET_BADGE: Record<SupportTicket["status"], string> = {
  open: "secondary",
  "in-progress": "warning",
  resolved: "success",
  closed: "dark",
};

const TICKET_LABEL: Record<SupportTicket["status"], string> = {
  open: "Mới mở",
  "in-progress": "Đang xử lý",
  resolved: "Đã giải quyết",
  closed: "Đã đóng",
};

const PRIORITY_LABEL: Record<SupportTicket["priority"], string> = {
  low: "Thấp",
  normal: "Thường",
  high: "Cao",
  urgent: "Khẩn",
};

const TicketsView = () => {
  const orgId = useOrgId(supportOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<SupportTicket> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    conversationId: "",
    subject: "",
    priority: "normal",
    customerId: "",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listTickets(
          orgId,
          { status: (status || undefined) as SupportTicket["status"] | undefined },
          pageNum,
          20
        )
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, status, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      await fn();
      setSuccess(message);
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center gap-2 mb-3">
                <h5 className="card-title mb-0 flex-grow-1">Phiếu hỗ trợ (support tickets)</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 170 }}
                  value={status}
                  onChange={e => {
                    setStatus(e.target.value);
                    setPageNum(1);
                  }}
                >
                  <option value="">Mọi trạng thái</option>
                  {Object.entries(TICKET_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Số phiếu</th>
                          <th>Chủ đề</th>
                          <th>Ưu tiên</th>
                          <th>Hạn SLA</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 230 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(t => {
                          const overdue =
                            t.slaDueAt < Date.now() &&
                            t.status !== "resolved" &&
                            t.status !== "closed";
                          return (
                            <tr key={t.id}>
                              <td className="fw-medium">{t.number}</td>
                              <td>
                                {t.subject}
                                <div className="text-muted fs-11">
                                  Hội thoại: {t.conversationId}
                                </div>
                              </td>
                              <td>
                                <Badge
                                  color={
                                    t.priority === "urgent"
                                      ? "danger"
                                      : t.priority === "high"
                                        ? "warning"
                                        : "secondary"
                                  }
                                >
                                  {PRIORITY_LABEL[t.priority]}
                                </Badge>
                              </td>
                              <td className={overdue ? "text-danger fw-medium" : ""}>
                                {fmtTime(t.slaDueAt)}
                                {overdue && " (quá hạn)"}
                              </td>
                              <td>
                                <Badge color={TICKET_BADGE[t.status]}>
                                  {TICKET_LABEL[t.status]}
                                </Badge>
                              </td>
                              <td>
                                <div className="d-flex gap-1">
                                  {t.status === "open" && (
                                    <Button
                                      size="sm"
                                      color="warning"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => startTicket(orgId!, t.id),
                                          `Đã nhận xử lý phiếu ${t.number}.`
                                        )
                                      }
                                    >
                                      Nhận xử lý
                                    </Button>
                                  )}
                                  {t.status === "in-progress" && (
                                    <Button
                                      size="sm"
                                      color="success"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => resolveTicket(orgId!, t.id),
                                          `Đã giải quyết phiếu ${t.number}.`
                                        )
                                      }
                                    >
                                      Giải quyết
                                    </Button>
                                  )}
                                  {t.status === "resolved" && (
                                    <Button
                                      size="sm"
                                      color="dark"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () => closeTicket(orgId!, t.id),
                                          `Đã đóng phiếu ${t.number}.`
                                        )
                                      }
                                    >
                                      Đóng phiếu
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có phiếu hỗ trợ nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo phiếu từ hội thoại</h5>
              <FormGroup>
                <Label>ID hội thoại (omnichannel)</Label>
                <Input
                  value={form.conversationId}
                  onChange={e => setForm({ ...form, conversationId: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Chủ đề</Label>
                <Input
                  value={form.subject}
                  onChange={e => setForm({ ...form, subject: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Mức ưu tiên</Label>
                <Input
                  type="select"
                  value={form.priority}
                  onChange={e => setForm({ ...form, priority: e.target.value })}
                >
                  {Object.entries(PRIORITY_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>ID khách hàng (tuỳ chọn)</Label>
                <Input
                  value={form.customerId}
                  onChange={e => setForm({ ...form, customerId: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createTicketFromConversation(orgId!, {
                        conversationId: form.conversationId,
                        subject: form.subject,
                        priority: form.priority as SupportTicket["priority"],
                        customerId: form.customerId || undefined,
                      }),
                    "Đã tạo phiếu hỗ trợ — hạn SLA được tính từ mức ưu tiên."
                  )
                }
              >
                Tạo phiếu
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const PolicyView = () => {
  const orgId = useOrgId(supportOrgId);
  const [policy, setPolicy] = useState<WarrantyPolicy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [windowDays, setWindowDays] = useState("");
  const [categoryText, setCategoryText] = useState("");

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const p = await getPolicy(orgId);
      setPolicy(p);
      setWindowDays(String(p.exchangeWindowDays));
      setCategoryText(
        Object.entries(p.categoryExchangeWindows)
          .map(([k, v]) => `${k}:${v}`)
          .join("\n")
      );
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!orgId) return;
    const windows: Record<string, number> = {};
    for (const line of categoryText.split("\n").map(l => l.trim()).filter(Boolean)) {
      const [key, value] = line.split(":");
      if (key && value) windows[key.trim()] = Number(value);
    }
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const saved = await updatePolicy(orgId, {
        exchangeWindowDays: Number(windowDays),
        categoryExchangeWindows: windows,
      });
      setPolicy(saved);
      setSuccess("Đã lưu chính sách bảo hành.");
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      {error && <ErrorNotice error={error} />}
      {success && <SuccessNotice message={success} />}
      <Row>
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Chính sách đổi trả / bảo hành</h5>
              {!policy ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <FormGroup>
                    <Label>Cửa sổ đổi trả mặc định (ngày)</Label>
                    <Input
                      type="number"
                      value={windowDays}
                      onChange={e => setWindowDays(e.target.value)}
                    />
                  </FormGroup>
                  <FormGroup>
                    <Label>
                      Cửa sổ theo danh mục (mỗi dòng: danh-muc:số ngày)
                    </Label>
                    <Input
                      type="textarea"
                      rows={4}
                      value={categoryText}
                      onChange={e => setCategoryText(e.target.value)}
                      placeholder={"dien-thoai:30\nphu-kien:7"}
                    />
                  </FormGroup>
                  <Button color="primary" disabled={busy} onClick={() => void save()}>
                    Lưu chính sách
                  </Button>
                  <p className="text-muted fs-12 mt-3 mb-0">
                    Cập nhật lúc {fmtTime(policy.updatedAt)}. Cửa sổ đổi trả quyết
                    định nút &quot;Duyệt đổi máy&quot; ở phiếu bảo hành: quá cửa
                    sổ, backend từ chối đổi và yêu cầu đi đường sửa chữa.
                  </p>
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Chính sách hiện hành</h5>
              {!policy ? (
                <Spinner size="sm" />
              ) : (
                <Table size="sm" className="align-middle mb-0">
                  <tbody>
                    <tr>
                      <td>Mặc định</td>
                      <td>{policy.exchangeWindowDays} ngày</td>
                    </tr>
                    {Object.entries(policy.categoryExchangeWindows).map(([k, v]) => (
                      <tr key={k}>
                        <td className="font-monospace fs-12">{k}</td>
                        <td>{v} ngày</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const SupportSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    centers: "Trung tâm bảo hành",
    serials: "Sổ serial / IMEI",
    lookup: "Tra cứu bảo hành",
    packs: "Gói bảo hành mở rộng",
    claims: "Yêu cầu bảo hành",
    tickets: "Phiếu hỗ trợ",
    policy: "Chính sách bảo hành",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Hỗ trợ & bảo hành"}
          pageTitle="Hậu mãi · Hỗ trợ & bảo hành"
        />
        {section === "centers" && <CentersView />}
        {section === "serials" && <SerialsView />}
        {section === "lookup" && <LookupView />}
        {section === "packs" && <PacksView />}
        {section === "claims" && <ClaimsView />}
        {section === "tickets" && <TicketsView />}
        {section === "policy" && <PolicyView />}
      </div>
    </div>
  );
};

export default SupportSection;
