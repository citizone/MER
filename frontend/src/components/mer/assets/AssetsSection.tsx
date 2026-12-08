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
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  assetsOrgId,
  cancelTicket,
  checkDue,
  completeTicket,
  createAsset,
  createSchedule,
  createTicket,
  getDepreciation,
  listAssets,
  listSchedules,
  listTickets,
  retireAsset,
  startTicket,
  type Asset,
  type DepreciationSnapshot,
  type MaintenanceSchedule,
  type MaintenanceTicket,
} from "@/lib/mer/assets";

// ─────────────────────────────────────────────────────────────────────────────
// assets-maintenance admin screens (frontend Phase 5 — Industry,
// FE-13). Submenus: assets / maintenance / schedules.
// ─────────────────────────────────────────────────────────────────────────────

const toDateInput = (ms: number): string => {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const AssetsView = () => {
  const orgId = useOrgId(assetsOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<Asset> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [depreciation, setDepreciation] = useState<DepreciationSnapshot | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    category: "",
    purchasedAt: toDateInput(Date.now()),
    purchasePrice: "",
    depreciationMonths: "60",
    location: "",
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      setPage(
        await listAssets(
          orgId,
          { status: (status || undefined) as Asset["status"] | undefined },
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
                <h5 className="card-title mb-0 flex-grow-1">Sổ tài sản cố định</h5>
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
                  <option value="active">Đang sử dụng</option>
                  <option value="retired">Đã thanh lý</option>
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
                          <th>Mã</th>
                          <th>Tài sản</th>
                          <th>Nguyên giá</th>
                          <th>Khấu hao</th>
                          <th>Vị trí</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 190 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(a => (
                          <tr key={a.id}>
                            <td className="fw-medium">{a.code}</td>
                            <td>
                              {a.name}
                              <div className="text-muted fs-11">{a.category}</div>
                            </td>
                            <td>{fmtVnd(a.purchasePrice)}</td>
                            <td>{a.depreciationMonths} tháng</td>
                            <td>{a.location ?? "—"}</td>
                            <td>
                              <Badge color={a.status === "active" ? "success" : "dark"}>
                                {a.status === "active" ? "Đang sử dụng" : "Đã thanh lý"}
                              </Badge>
                            </td>
                            <td>
                              <div className="d-flex gap-1">
                                <Button
                                  size="sm"
                                  color="info"
                                  outline
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    setError(null);
                                    try {
                                      setDepreciation(
                                        await getDepreciation(orgId!, a.id)
                                      );
                                    } catch (e) {
                                      setError(errText(e));
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  Khấu hao
                                </Button>
                                {a.status === "active" && (
                                  <Button
                                    size="sm"
                                    color="danger"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => retireAsset(orgId!, a.id),
                                        `Đã thanh lý tài sản ${a.code}.`
                                      )
                                    }
                                  >
                                    Thanh lý
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={7} className="text-muted">
                              Chưa có tài sản nào.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </Table>
                  </div>
                  <Pager page={page} onChange={setPageNum} />
                </React.Fragment>
              )}
              {depreciation && (
                <div className="border rounded p-3 mt-3">
                  <h6 className="mb-2">
                    Khấu hao đường thẳng — tài sản{" "}
                    {page?.items.find(a => a.id === depreciation.assetId)?.code ??
                      depreciation.assetId.slice(0, 8)}
                  </h6>
                  <Row className="fs-13">
                    <Col md={4}>
                      Mỗi tháng: <strong>{fmtVnd(depreciation.monthlyAmount)}</strong>
                    </Col>
                    <Col md={4}>
                      Đã khấu hao ({depreciation.elapsedMonths} tháng):{" "}
                      <strong>{fmtVnd(depreciation.accumulated)}</strong>
                    </Col>
                    <Col md={4}>
                      Giá trị còn lại: <strong>{fmtVnd(depreciation.bookValue)}</strong>
                      {depreciation.fullyDepreciated && (
                        <Badge color="secondary" className="ms-2">
                          Đã khấu hao hết
                        </Badge>
                      )}
                    </Col>
                  </Row>
                  <p className="text-muted fs-12 mt-2 mb-0">
                    Bút toán khấu hao định kỳ được ghi ở module Kế toán; màn hình
                    này là sổ đăng ký vận hành phục vụ tra cứu và bảo trì.
                  </p>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Thêm tài sản</h5>
              <FormGroup>
                <Label>Mã tài sản</Label>
                <Input
                  value={form.code}
                  onChange={e => setForm({ ...form, code: e.target.value })}
                  placeholder="VD: TS-003"
                />
              </FormGroup>
              <FormGroup>
                <Label>Tên tài sản</Label>
                <Input
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Loại tài sản</Label>
                <Input
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  placeholder="VD: Máy móc thiết bị"
                />
              </FormGroup>
              <FormGroup>
                <Label>Ngày mua</Label>
                <Input
                  type="date"
                  value={form.purchasedAt}
                  onChange={e => setForm({ ...form, purchasedAt: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Nguyên giá (VNĐ)</Label>
                <Input
                  type="number"
                  value={form.purchasePrice}
                  onChange={e => setForm({ ...form, purchasePrice: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Thời gian khấu hao (tháng)</Label>
                <Input
                  type="number"
                  value={form.depreciationMonths}
                  onChange={e =>
                    setForm({ ...form, depreciationMonths: e.target.value })
                  }
                />
              </FormGroup>
              <FormGroup>
                <Label>Vị trí</Label>
                <Input
                  value={form.location}
                  onChange={e => setForm({ ...form, location: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createAsset(orgId!, {
                        code: form.code,
                        name: form.name,
                        category: form.category,
                        purchasedAt: new Date(form.purchasedAt).getTime(),
                        purchasePrice: Number(form.purchasePrice),
                        depreciationMonths: Number(form.depreciationMonths),
                        location: form.location || undefined,
                      }),
                    "Đã thêm tài sản vào sổ."
                  )
                }
              >
                Thêm tài sản
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const TICKET_BADGE: Record<MaintenanceTicket["status"], string> = {
  reported: "secondary",
  "in-progress": "warning",
  done: "success",
  cancelled: "dark",
};

const TICKET_LABEL: Record<MaintenanceTicket["status"], string> = {
  reported: "Mới báo",
  "in-progress": "Đang xử lý",
  done: "Hoàn thành",
  cancelled: "Đã huỷ",
};

const MaintenanceView = () => {
  const orgId = useOrgId(assetsOrgId);
  const [status, setStatus] = useState("");
  const [page, setPage] = useState<PageResult<MaintenanceTicket> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [costs, setCosts] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ assetId: "", title: "", description: "" });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [tickets, assetPage] = await Promise.all([
        listTickets(
          orgId,
          { status: (status || undefined) as MaintenanceTicket["status"] | undefined },
          pageNum,
          20
        ),
        listAssets(orgId, {}, 1, 100),
      ]);
      setPage(tickets);
      setAssets(assetPage.items);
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

  const assetName = (id: string) =>
    assets.find(a => a.id === id)?.code ?? id.slice(0, 8);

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
                <h5 className="card-title mb-0 flex-grow-1">Phiếu bảo trì / sửa chữa</h5>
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
                          <th>Tài sản</th>
                          <th>Nội dung</th>
                          <th>Chi phí</th>
                          <th>Trạng thái</th>
                          <th style={{ width: 290 }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(t => (
                          <tr key={t.id}>
                            <td className="fw-medium">{t.number}</td>
                            <td>{assetName(t.assetId)}</td>
                            <td>
                              {t.title}
                              {t.description && (
                                <div className="text-muted fs-11">{t.description}</div>
                              )}
                              {t.scheduleId && (
                                <div className="text-muted fs-11">
                                  Từ lịch định kỳ
                                </div>
                              )}
                            </td>
                            <td>{t.cost > 0 ? fmtVnd(t.cost) : "—"}</td>
                            <td>
                              <Badge color={TICKET_BADGE[t.status]}>
                                {TICKET_LABEL[t.status]}
                              </Badge>
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1 align-items-center">
                                {t.status === "reported" && (
                                  <Button
                                    size="sm"
                                    color="warning"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => startTicket(orgId!, t.id),
                                        `Đã bắt đầu xử lý phiếu ${t.number}.`
                                      )
                                    }
                                  >
                                    Bắt đầu
                                  </Button>
                                )}
                                {t.status === "in-progress" && (
                                  <React.Fragment>
                                    <Input
                                      type="number"
                                      bsSize="sm"
                                      style={{ width: 130 }}
                                      placeholder="Chi phí (VNĐ)"
                                      value={costs[t.id] ?? ""}
                                      onChange={e =>
                                        setCosts({ ...costs, [t.id]: e.target.value })
                                      }
                                    />
                                    <Button
                                      size="sm"
                                      color="success"
                                      outline
                                      disabled={busy}
                                      onClick={() =>
                                        void act(
                                          () =>
                                            completeTicket(
                                              orgId!,
                                              t.id,
                                              Number(costs[t.id] ?? 0)
                                            ),
                                          `Đã hoàn thành phiếu ${t.number}.`
                                        )
                                      }
                                    >
                                      Hoàn thành
                                    </Button>
                                  </React.Fragment>
                                )}
                                {(t.status === "reported" ||
                                  t.status === "in-progress") && (
                                  <Button
                                    size="sm"
                                    color="danger"
                                    outline
                                    disabled={busy}
                                    onClick={() =>
                                      void act(
                                        () => cancelTicket(orgId!, t.id),
                                        `Đã huỷ phiếu ${t.number}.`
                                      )
                                    }
                                  >
                                    Huỷ
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={6} className="text-muted">
                              Chưa có phiếu bảo trì nào.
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
              <h5 className="card-title mb-3">Báo hỏng / tạo phiếu mới</h5>
              <FormGroup>
                <Label>Tài sản</Label>
                <Input
                  type="select"
                  value={form.assetId}
                  onChange={e => setForm({ ...form, assetId: e.target.value })}
                >
                  <option value="">— Chọn tài sản —</option>
                  {assets
                    .filter(a => a.status === "active")
                    .map(a => (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Nội dung</Label>
                <Input
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Mô tả chi tiết</Label>
                <Input
                  type="textarea"
                  rows={3}
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      createTicket(orgId!, {
                        assetId: form.assetId,
                        title: form.title,
                        description: form.description || undefined,
                      }),
                    "Đã tạo phiếu bảo trì."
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

const SchedulesView = () => {
  const orgId = useOrgId(assetsOrgId);
  const [page, setPage] = useState<PageResult<MaintenanceSchedule> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    assetId: "",
    intervalMonths: "6",
    firstDueAt: toDateInput(Date.now() + 30 * 86400000),
  });

  const load = useCallback(async () => {
    if (!orgId) return;
    setError(null);
    try {
      const [schedules, assetPage] = await Promise.all([
        listSchedules(orgId, {}, pageNum, 20),
        listAssets(orgId, {}, 1, 100),
      ]);
      setPage(schedules);
      setAssets(assetPage.items);
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId, pageNum]);

  useEffect(() => {
    void load();
  }, [load]);

  const assetName = (id: string) =>
    assets.find(a => a.id === id)?.code ?? id.slice(0, 8);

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
                <h5 className="card-title mb-0 flex-grow-1">Lịch bảo trì định kỳ</h5>
                <Button
                  size="sm"
                  color="primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      const due = await checkDue(orgId!);
                      setSuccess(
                        due.length > 0
                          ? `Có ${due.length} lịch đến hạn bảo trì.`
                          : "Không có lịch nào đến hạn."
                      );
                      await load();
                    } catch (e) {
                      setError(errText(e));
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Kiểm tra đến hạn
                </Button>
              </div>
              {!page ? (
                <Spinner size="sm" />
              ) : (
                <React.Fragment>
                  <div className="table-responsive">
                    <Table className="align-middle mb-0" hover>
                      <thead>
                        <tr>
                          <th>Tài sản</th>
                          <th>Chu kỳ</th>
                          <th>Lần tới</th>
                          <th>Lần gần nhất</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {page.items.map(s => {
                          const due = s.nextDueAt <= Date.now();
                          return (
                            <tr key={s.id}>
                              <td className="fw-medium">{assetName(s.assetId)}</td>
                              <td>{s.intervalMonths} tháng</td>
                              <td>{fmtTime(s.nextDueAt)}</td>
                              <td>{s.lastDoneAt ? fmtTime(s.lastDoneAt) : "—"}</td>
                              <td>
                                <Badge color={due ? "danger" : "success"}>
                                  {due ? "Đến hạn" : "Chưa đến hạn"}
                                </Badge>
                                {s.lastNotifiedDueAt === s.nextDueAt && (
                                  <span className="text-muted fs-11 ms-1">
                                    (đã thông báo)
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {page.items.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-muted">
                              Chưa có lịch bảo trì nào.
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
                &quot;Kiểm tra đến hạn&quot; đánh dấu mỗi lịch đến hạn đúng một
                lần cho mỗi chu kỳ (tránh thông báo lặp); khi phiếu bảo trì gắn
                với lịch hoàn thành, lịch tự lăn sang chu kỳ tiếp theo.
              </p>
            </CardBody>
          </Card>
        </Col>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo lịch bảo trì</h5>
              <FormGroup>
                <Label>Tài sản</Label>
                <Input
                  type="select"
                  value={form.assetId}
                  onChange={e => setForm({ ...form, assetId: e.target.value })}
                >
                  <option value="">— Chọn tài sản —</option>
                  {assets
                    .filter(a => a.status === "active")
                    .map(a => (
                      <option key={a.id} value={a.id}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                </Input>
              </FormGroup>
              <FormGroup>
                <Label>Chu kỳ (tháng)</Label>
                <Input
                  type="number"
                  value={form.intervalMonths}
                  onChange={e => setForm({ ...form, intervalMonths: e.target.value })}
                />
              </FormGroup>
              <FormGroup>
                <Label>Lần bảo trì đầu tiên</Label>
                <Input
                  type="date"
                  value={form.firstDueAt}
                  onChange={e => setForm({ ...form, firstDueAt: e.target.value })}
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
                    await createSchedule(orgId!, {
                      assetId: form.assetId,
                      intervalMonths: Number(form.intervalMonths),
                      firstDueAt: new Date(form.firstDueAt).getTime(),
                    });
                    setSuccess("Đã tạo lịch bảo trì.");
                    await load();
                  } catch (e) {
                    setError(errText(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Tạo lịch
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const AssetsSection = ({ section }: { section: string }) => {
  const titles: Record<string, string> = {
    assets: "Tài sản cố định",
    maintenance: "Bảo trì & sửa chữa",
    schedules: "Lịch bảo trì định kỳ",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? "Tài sản & bảo trì"}
          pageTitle="Ngành · Tài sản & bảo trì"
        />
        {section === "assets" && <AssetsView />}
        {section === "maintenance" && <MaintenanceView />}
        {section === "schedules" && <SchedulesView />}
      </div>
    </div>
  );
};

export default AssetsSection;
