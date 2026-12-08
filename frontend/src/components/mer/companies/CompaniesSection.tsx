"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  FormGroup,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  companiesOrgId,
  consolidate,
  listCompanies,
  listIntercompanyTransactions,
  listSubsidiaries,
  recordIntercompanyTransaction,
  recordPointsSettlement,
  registerCompany,
  updateCompany,
  type Company,
  type ConsolidationReport,
  type IntercompanyTransaction,
  type IntercompanyTransactionType,
} from "@/lib/mer/companies";
import {
  ErrorNotice,
  MockNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtTime,
  fmtVnd,
} from "@/components/mer/shared";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString("vi-VN") : "—";

const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const TX_TYPE_LABEL: Record<string, string> = {
  sale: "Bán hàng nội bộ",
  purchase: "Mua hàng nội bộ",
  loan: "Cho vay nội bộ",
  service: "Dịch vụ nội bộ",
  dividend: "Cổ tức",
  other: "Khác (gồm quyết toán điểm)",
};

// ─────────────────────────────────────────────────────────────────────────────
// Multi-company — the tenant's own group structure: companies and
// subsidiaries, intercompany transactions recorded with a mirror
// note for the receiving side, a reduced consolidation report and
// cross-chain loyalty-points settlement (GAP-17).
//
// Consolidation honesty (from the backend domain doc): the report is
// a plain SUM of the trial balances of the given org ids —
// intercompany eliminations are NOT performed and ownership
// percentages are not modelled. The screen repeats that note.
// ─────────────────────────────────────────────────────────────────────────────

const CompaniesView = () => {
  const orgId = companiesOrgId();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [statusFilter, setStatusFilter] = useState("");
  const [subsidiaries, setSubsidiaries] = useState<Company[] | null>(null);
  const [subsOf, setSubsOf] = useState<Company | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [taxCode, setTaxCode] = useState("");
  const [parentId, setParentId] = useState("");
  const [editing, setEditing] = useState<Company | null>(null);
  const [editName, setEditName] = useState("");
  const [editTaxCode, setEditTaxCode] = useState("");
  const [editStatus, setEditStatus] = useState<"active" | "inactive">("active");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listCompanies(
        orgId,
        {
          status: (statusFilter || undefined) as Company["status"] | undefined,
        },
        page,
        pageSize
      );
      setCompanies(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await registerCompany(orgId, {
        code,
        name,
        taxCode: taxCode || undefined,
        parentCompanyId: parentId || undefined,
      });
      setCode("");
      setName("");
      setTaxCode("");
      setNotice("Đã đăng ký công ty vào tập đoàn.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setError(null);
    try {
      await updateCompany(orgId, editing.id, {
        name: editName,
        taxCode: editTaxCode || undefined,
        status: editStatus,
      });
      setEditing(null);
      setNotice("Đã cập nhật công ty.");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  const showSubsidiaries = async (company: Company) => {
    setError(null);
    try {
      setSubsidiaries(await listSubsidiaries(orgId, company.id));
      setSubsOf(company);
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Công ty trong tập đoàn</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 180 }}
                  value={statusFilter}
                  onChange={e => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả</option>
                  <option value="active">Hoạt động</option>
                  <option value="inactive">Ngừng</option>
                </Input>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tên công ty</th>
                      <th>Mã số thuế</th>
                      <th>Công ty mẹ</th>
                      <th>Trạng thái</th>
                      <th style={{ width: 190 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {companies.map(c => (
                      <tr key={c.id}>
                        <td className="fw-medium">{c.code}</td>
                        <td>{c.name}</td>
                        <td>{c.taxCode ?? "—"}</td>
                        <td>
                          {c.parentCompanyId
                            ? (companies.find(p => p.id === c.parentCompanyId)
                                ?.name ?? c.parentCompanyId)
                            : "— (cao nhất)"}
                        </td>
                        <td>
                          <Badge color={c.status === "active" ? "success" : "secondary"}>
                            {c.status === "active" ? "Hoạt động" : "Ngừng"}
                          </Badge>
                        </td>
                        <td>
                          <Button
                            size="sm"
                            color="light"
                            className="me-1"
                            onClick={() => void showSubsidiaries(c)}
                          >
                            Công ty con
                          </Button>
                          <Button
                            size="sm"
                            color="light"
                            onClick={() => {
                              setEditing(c);
                              setEditName(c.name);
                              setEditTaxCode(c.taxCode ?? "");
                              setEditStatus(c.status);
                            }}
                          >
                            Sửa
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {companies.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có công ty nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: page,
                  total: total,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(total / pageSize)),
                }}
                onChange={setPage}
              />
              {subsOf && subsidiaries && (
                <div className="border rounded p-3 mt-3">
                  <div className="d-flex justify-content-between">
                    <h6 className="mb-1">Công ty con trực thuộc {subsOf.name}</h6>
                    <Button size="sm" onClick={() => setSubsOf(null)}>
                      Đóng
                    </Button>
                  </div>
                  {subsidiaries.length === 0 ? (
                    <p className="text-muted mb-0">
                      Công ty này chưa có công ty con trực thuộc.
                    </p>
                  ) : (
                    <ul className="mb-0">
                      {subsidiaries.map(s => (
                        <li key={s.id}>
                          {s.code} — {s.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              {editing && (
                <div className="border rounded p-3 mt-3">
                  <h6>Sửa công ty {editing.code}</h6>
                  <Row>
                    <Col md={5}>
                      <FormGroup>
                        <Label>Tên công ty</Label>
                        <Input
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={3}>
                      <FormGroup>
                        <Label>Mã số thuế</Label>
                        <Input
                          value={editTaxCode}
                          onChange={e => setEditTaxCode(e.target.value)}
                        />
                      </FormGroup>
                    </Col>
                    <Col md={2}>
                      <FormGroup>
                        <Label>Trạng thái</Label>
                        <Input
                          type="select"
                          value={editStatus}
                          onChange={e =>
                            setEditStatus(e.target.value as "active" | "inactive")
                          }
                        >
                          <option value="active">Hoạt động</option>
                          <option value="inactive">Ngừng</option>
                        </Input>
                      </FormGroup>
                    </Col>
                    <Col md={2} className="d-flex align-items-end gap-2">
                      <Button color="primary" size="sm" onClick={() => void saveEdit()}>
                        Lưu
                      </Button>
                      <Button size="sm" onClick={() => setEditing(null)}>
                        Huỷ
                      </Button>
                    </Col>
                  </Row>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Đăng ký công ty / pháp nhân con</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã công ty</Label>
                  <Input
                    required
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder="MER-HCM / MER-HN…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tên công ty</Label>
                  <Input
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Mã số thuế</Label>
                  <Input
                    value={taxCode}
                    onChange={e => setTaxCode(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Công ty mẹ (để trống nếu là công ty mẹ cao nhất)</Label>
                  <Input
                    type="select"
                    value={parentId}
                    onChange={e => setParentId(e.target.value)}
                  >
                    <option value="">— Không —</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <Button color="primary" type="submit">
                  Đăng ký công ty
                </Button>
              </Form>
              <p className="text-muted mt-3 mb-0">
                API không có endpoint xoá công ty — ngừng hoạt động bằng cách
                chuyển trạng thái sang Ngừng.
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const IntercompanyView = () => {
  const orgId = companiesOrgId();
  const [txs, setTxs] = useState<IntercompanyTransaction[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [typeFilter, setTypeFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [fromCompanyId, setFromCompanyId] = useState("");
  const [toCompanyId, setToCompanyId] = useState("");
  const [type, setType] = useState<IntercompanyTransactionType>("sale");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listIntercompanyTransactions(
        orgId,
        {
          type: (typeFilter || undefined) as IntercompanyTransactionType | undefined,
        },
        page,
        pageSize
      );
      setTxs(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, typeFilter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listCompanies(orgId, {}, 1, 100)
      .then(r => setCompanies(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const companyName = (id: string) =>
    companies.find(c => c.id === id)?.name ?? id;

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const tx = await recordIntercompanyTransaction(orgId, {
        fromCompanyId,
        toCompanyId,
        type,
        amount: Number(amount) || 0,
        date: toMs(date),
        reference: reference || undefined,
        note: note || undefined,
      });
      setAmount("");
      setReference("");
      setNote("");
      setNotice(`Đã ghi giao dịch nội bộ. Ghi chú đối ứng: ${tx.mirrorNote}`);
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <div className="d-flex align-items-center justify-content-between mb-3">
                <h5 className="card-title mb-0">Giao dịch nội bộ tập đoàn</h5>
                <Input
                  type="select"
                  bsSize="sm"
                  style={{ width: 220 }}
                  value={typeFilter}
                  onChange={e => {
                    setTypeFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả loại</option>
                  {Object.keys(TX_TYPE_LABEL).map(t => (
                    <option key={t} value={t}>
                      {TX_TYPE_LABEL[t]}
                    </option>
                  ))}
                </Input>
              </div>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Từ công ty</th>
                      <th>Đến công ty</th>
                      <th>Loại</th>
                      <th className="text-end">Số tiền</th>
                      <th>Tham chiếu</th>
                      <th>Ghi chú đối ứng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txs.map(tx => (
                      <tr key={tx.id}>
                        <td>{fmtDate(tx.date)}</td>
                        <td>{companyName(tx.fromCompanyId)}</td>
                        <td>{companyName(tx.toCompanyId)}</td>
                        <td>{TX_TYPE_LABEL[tx.type] ?? tx.type}</td>
                        <td className="text-end">{fmtVnd(tx.amount)}</td>
                        <td>{tx.reference ?? "—"}</td>
                        <td className="text-muted">{tx.mirrorNote}</td>
                      </tr>
                    ))}
                    {txs.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-muted">
                          Chưa có giao dịch nội bộ nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: page,
                  total: total,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(total / pageSize)),
                }}
                onChange={setPage}
              />
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Ghi giao dịch nội bộ</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Bên bán / chuyển</Label>
                  <Input
                    type="select"
                    required
                    value={fromCompanyId}
                    onChange={e => setFromCompanyId(e.target.value)}
                  >
                    <option value="">— Chọn công ty —</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Bên mua / nhận</Label>
                  <Input
                    type="select"
                    required
                    value={toCompanyId}
                    onChange={e => setToCompanyId(e.target.value)}
                  >
                    <option value="">— Chọn công ty —</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Loại giao dịch</Label>
                  <Input
                    type="select"
                    value={type}
                    onChange={e =>
                      setType(e.target.value as IntercompanyTransactionType)
                    }
                  >
                    {Object.keys(TX_TYPE_LABEL).map(t => (
                      <option key={t} value={t}>
                        {TX_TYPE_LABEL[t]}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Số tiền</Label>
                  <Input
                    type="number"
                    min={0}
                    required
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Ngày phát sinh</Label>
                  <Input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Tham chiếu</Label>
                  <Input
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                    placeholder="IC-2024-001…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Ghi chú</Label>
                  <Input value={note} onChange={e => setNote(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit">
                  Ghi giao dịch
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const ConsolidationView = () => {
  const orgId = companiesOrgId();
  const [orgIdsText, setOrgIdsText] = useState("");
  const [period, setPeriod] = useState("");
  const [report, setReport] = useState<ConsolidationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    const orgIds = orgIdsText
      .split(/[,\s]+/)
      .map(s => s.trim())
      .filter(Boolean);
    if (orgIds.length === 0) {
      setError("Cần ít nhất một org id để hợp nhất.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setReport(await consolidate(orgId, orgIds, period || undefined));
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title">Báo cáo hợp nhất rút gọn</h5>
          <p className="text-muted">
            Báo cáo này là tổng cộng dồn bảng cân đối phát sinh của các org
            được chọn — hệ thống KHÔNG thực hiện loại trừ giao dịch nội bộ và
            không mô hình hoá tỷ lệ sở hữu/lợi ích thiểu số. Đây là số liệu
            quản trị tham khảo, không phải báo cáo hợp nhất theo chuẩn mực kế
            toán.
          </p>
          <Row>
            <Col md={7}>
              <FormGroup>
                <Label>Danh sách org id (phân tách bằng dấu phẩy)</Label>
                <Input
                  type="textarea"
                  rows={2}
                  value={orgIdsText}
                  onChange={e => setOrgIdsText(e.target.value)}
                  placeholder="org-id-1, org-id-2…"
                />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Kỳ (YYYY-MM)</Label>
                <Input
                  value={period}
                  onChange={e => setPeriod(e.target.value)}
                  placeholder="2024-12"
                />
              </FormGroup>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button color="primary" onClick={() => void run()}>
                Lập báo cáo
              </Button>
            </Col>
          </Row>
          {loading && <Spinner size="sm" />}
          {report && (
            <React.Fragment>
              <p className="mb-2">
                Gồm {report.orgIds.length} org · Lập lúc{" "}
                {fmtTime(report.generatedAt)} ·{" "}
                <Badge color={report.balanced ? "success" : "danger"}>
                  {report.balanced ? "Cân đối" : "Chưa cân đối"}
                </Badge>
              </p>
              <Table responsive hover className="align-middle">
                <thead>
                  <tr>
                    <th>Mã TK</th>
                    <th>Tên tài khoản</th>
                    <th className="text-end">Tổng Nợ</th>
                    <th className="text-end">Tổng Có</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map(row => (
                    <tr key={row.accountCode}>
                      <td className="fw-medium">{row.accountCode}</td>
                      <td>{row.name}</td>
                      <td className="text-end">{fmtVnd(row.totalDebit)}</td>
                      <td className="text-end">{fmtVnd(row.totalCredit)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan={2}>Tổng cộng</th>
                    <th className="text-end">{fmtVnd(report.totalDebit)}</th>
                    <th className="text-end">{fmtVnd(report.totalCredit)}</th>
                  </tr>
                </tfoot>
              </Table>
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PointsSettlementsView = () => {
  const orgId = companiesOrgId();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [records, setRecords] = useState<IntercompanyTransaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [chainId, setChainId] = useState("");
  const [fromCompanyId, setFromCompanyId] = useState("");
  const [toCompanyId, setToCompanyId] = useState("");
  const [netPoints, setNetPoints] = useState("");
  const [pointsToVnd, setPointsToVnd] = useState("1");
  const [reference, setReference] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listIntercompanyTransactions(
        orgId,
        { type: "other" },
        page,
        pageSize
      );
      setRecords(result.items);
      setTotal(result.total);
    } catch (e) {
      setError(errText(e));
    } finally {
      setLoading(false);
    }
  }, [orgId, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listCompanies(orgId, {}, 1, 100)
      .then(r => setCompanies(r.items))
      .catch(() => undefined);
  }, [orgId]);

  const companyName = (id: string) =>
    companies.find(c => c.id === id)?.name ?? id;

  const create = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const tx = await recordPointsSettlement(orgId, {
        chainId,
        fromCompanyId,
        toCompanyId,
        netPoints: Number(netPoints) || 0,
        pointsToVnd: Number(pointsToVnd) || 0,
        reference: reference || undefined,
      });
      setNotice(
        `Đã ghi quyết toán điểm: ${netPoints} điểm tương đương ${fmtVnd(tx.amount)}.`
      );
      setNetPoints("");
      await load();
    } catch (e) {
      setError(errText(e));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col xl={8}>
          <Card>
            <CardBody>
              <h5 className="card-title">
                Quyết toán điểm liên chuỗi (GAP-17) — bản ghi đã ghi nhận
              </h5>
              <p className="text-muted">
                Mỗi quyết toán điểm được ghi như một giao dịch nội bộ loại
                &quot;Khác&quot; kèm tham chiếu POINTS-… — bảng này lọc đúng các
                bản ghi đó từ sổ giao dịch nội bộ. Điểm khách tích ở công ty A
                nhưng tiêu ở công ty B được tính ròng theo cặp công ty.
              </p>
              {loading ? (
                <Spinner size="sm" />
              ) : (
                <Table responsive hover className="align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Từ công ty</th>
                      <th>Đến công ty</th>
                      <th>Tham chiếu</th>
                      <th className="text-end">Giá trị quyết toán</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map(tx => (
                      <tr key={tx.id}>
                        <td>{fmtDate(tx.date)}</td>
                        <td>{companyName(tx.fromCompanyId)}</td>
                        <td>{companyName(tx.toCompanyId)}</td>
                        <td>{tx.reference ?? "—"}</td>
                        <td className="text-end">{fmtVnd(tx.amount)}</td>
                        <td className="text-muted">{tx.note ?? "—"}</td>
                      </tr>
                    ))}
                    {records.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-muted">
                          Chưa có bản ghi quyết toán điểm nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
              )}
              <Pager
                page={{
                  items: [],
                  page: page,
                  total: total,
                  pageSize: pageSize,
                  totalPages: Math.max(1, Math.ceil(total / pageSize)),
                }}
                onChange={setPage}
              />
            </CardBody>
          </Card>
        </Col>
        <Col xl={4}>
          <Card>
            <CardBody>
              <h5 className="card-title">Ghi quyết toán điểm</h5>
              <Form onSubmit={create}>
                <FormGroup>
                  <Label>Mã chuỗi (chainId)</Label>
                  <Input
                    required
                    value={chainId}
                    onChange={e => setChainId(e.target.value)}
                    placeholder="MER-CHAIN…"
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Công ty tích điểm (bên chuyển)</Label>
                  <Input
                    type="select"
                    required
                    value={fromCompanyId}
                    onChange={e => setFromCompanyId(e.target.value)}
                  >
                    <option value="">— Chọn công ty —</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>Công ty tiêu điểm (bên nhận)</Label>
                  <Input
                    type="select"
                    required
                    value={toCompanyId}
                    onChange={e => setToCompanyId(e.target.value)}
                  >
                    <option value="">— Chọn công ty —</option>
                    {companies.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <Row>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Điểm ròng</Label>
                      <Input
                        type="number"
                        required
                        value={netPoints}
                        onChange={e => setNetPoints(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                  <Col md={6}>
                    <FormGroup>
                      <Label>Giá trị 1 điểm (VND)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={pointsToVnd}
                        onChange={e => setPointsToVnd(e.target.value)}
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Tham chiếu (để trống = POINTS-&lt;chainId&gt;)</Label>
                  <Input
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit">
                  Ghi quyết toán
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
};

const CompaniesSection = ({ section }: { section: string }) => {
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb title="Đa công ty" pageTitle="Hệ thống" />
          {section === "companies" && <CompaniesView />}
          {section === "intercompany-transactions" && <IntercompanyView />}
          {section === "consolidation" && <ConsolidationView />}
          {section === "points-settlements" && <PointsSettlementsView />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default CompaniesSection;
