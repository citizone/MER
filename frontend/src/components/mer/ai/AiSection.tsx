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
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";
import type { PageResult } from "@/lib/mer/api";
import {
  aiOrgId,
  askAi,
  createDraft,
  createProposal,
  decideProposal,
  extractDocument,
  getExtraction,
  listAiAuditLog,
  listAnomalies,
  listDrafts,
  listSuggestions,
  runForecast,
  type AccountingProposal,
  type AiDocumentExtraction,
  type AiQueryLog,
  type AiSuggestion,
  type AnomalyAlert,
  type AskResult,
  type DraftContent,
  type DraftKind,
  type ForecastRun,
} from "@/lib/mer/ai";

// ─────────────────────────────────────────────────────────────────────────────
// ai-copilot admin screens (frontend Phase 6).
// Submenus (from the generated menu map): documents /
// accounting-proposals / ask / suggestions / forecasts / drafts /
// anomalies / audit-log. AI output is always a draft: proposals post
// to the ledger only after an explicit human decision, and the OCR
// adapter is a deterministic mock behind the extraction interface
// until the pilot — stated in the UI.
// ─────────────────────────────────────────────────────────────────────────────

const CONFIDENCE_BADGE = (v: number): string => (v >= 0.8 ? "success" : v >= 0.5 ? "warning" : "danger");
const pct = (v: number): string => `${Math.round(v * 100)}%`;

const DocumentsView = ({ onPropose }: { onPropose: (e: AiDocumentExtraction) => void }) => {
  const orgId = useOrgId(aiOrgId);
  const [extractions, setExtractions] = useState<AiDocumentExtraction[]>([]);
  const [form, setForm] = useState({ documentType: "purchase-invoice", invoiceNumber: "", supplierName: "", totalAmount: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const extract = async () => {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const doc = await extractDocument(orgId, {
        documentType: form.documentType,
        invoiceNumber: form.invoiceNumber || undefined,
        supplierName: form.supplierName || undefined,
        totalAmount: form.totalAmount ? Number(form.totalAmount) : undefined,
      });
      setExtractions(prev => [doc, ...prev]);
      setSuccess(
        `Đã trích xuất hoá đơn ${doc.invoiceNumber ?? ""}: ${doc.lines.length} dòng, tổng ${fmtVnd(doc.totalAmount)}, độ tin cậy ${pct(doc.confidence)}${doc.requiresManualConfirmation ? " — cần người xác nhận" : ""}.`
      );
    } catch (e) {
      setError(errText(e, "Không trích xuất được tài liệu."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Trích xuất tài liệu (OCR — AIC-01)</h5>
          <Row>
            <Col md={3}>
              <FormGroup>
                <Label>Loại tài liệu</Label>
                <Input type="select" value={form.documentType} onChange={e => setForm({ ...form, documentType: e.target.value })}>
                  {["purchase-invoice", "sales-invoice", "receipt", "other"].map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Input>
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Số hoá đơn</Label>
                <Input value={form.invoiceNumber} onChange={e => setForm({ ...form, invoiceNumber: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Nhà cung cấp</Label>
                <Input value={form.supplierName} onChange={e => setForm({ ...form, supplierName: e.target.value })} />
              </FormGroup>
            </Col>
            <Col md={3}>
              <FormGroup>
                <Label>Tổng tiền khai báo (đ)</Label>
                <Input type="number" value={form.totalAmount} onChange={e => setForm({ ...form, totalAmount: e.target.value })} />
              </FormGroup>
            </Col>
          </Row>
          <Button color="primary" disabled={busy} onClick={() => void extract()}>
            {busy ? <Spinner size="sm" /> : "Trích xuất"}
          </Button>
          <p className="text-muted fs-13 mt-3 mb-0">
            Adapter OCR hiện là bản mô phỏng xác định (deterministic mock) sau một interface rõ ràng — nhà cung cấp
            OCR thật sẽ được nối ở giai đoạn pilot; giao diện và API không đổi. Kết quả trích xuất luôn là bản nháp:
            các vấn đề (lệch tổng, trùng hoá đơn, thiếu mã số thuế, dòng không khớp, độ tin cậy thấp) được liệt kê để
            người kiểm tra trước khi lập đề xuất hạch toán.
          </p>
        </CardBody>
      </Card>
      {extractions.map(doc => (
        <Card key={doc.id}>
          <CardBody>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <h5 className="card-title mb-0">
                {doc.documentType} · {doc.invoiceNumber ?? "—"}{" "}
                <Badge color={CONFIDENCE_BADGE(doc.confidence)}>{pct(doc.confidence)}</Badge>{" "}
                <Badge color={doc.status === "extracted" ? "success" : "warning"}>{doc.status}</Badge>
              </h5>
              <Button size="sm" color="primary" outline onClick={() => onPropose(doc)}>
                Lập đề xuất hạch toán
              </Button>
            </div>
            <p className="text-muted fs-13">
              {doc.supplierName ?? "—"} {doc.supplierTaxCode ? `· MST ${doc.supplierTaxCode}` : ""} · adapter{" "}
              {doc.adapterName} · {fmtTime(doc.createdAt)}
            </p>
            <Table size="sm" className="align-middle mb-2">
              <thead>
                <tr>
                  <th>Diễn giải</th>
                  <th>SKU</th>
                  <th className="text-end">SL</th>
                  <th className="text-end">Đơn giá</th>
                  <th className="text-end">Thành tiền</th>
                  <th>Độ tin cậy</th>
                </tr>
              </thead>
              <tbody>
                {doc.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.description}</td>
                    <td className="fs-12">{l.sku ?? "—"}</td>
                    <td className="text-end">{fmtNum(l.quantity)}</td>
                    <td className="text-end">{fmtVnd(l.unitPrice)}</td>
                    <td className="text-end">{fmtVnd(l.amount)}</td>
                    <td>
                      <Badge color={CONFIDENCE_BADGE(l.confidence)}>{pct(l.confidence)}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <p className="fs-13 mb-1">
              Tạm tính {fmtVnd(doc.subtotal)} · VAT {fmtVnd(doc.vatAmount)} · tổng {fmtVnd(doc.totalAmount)}
              {doc.declaredTotalAmount !== undefined && ` · khai báo ${fmtVnd(doc.declaredTotalAmount)}`}
            </p>
            {doc.issues.length > 0 && (
              <ul className="fs-13 text-danger mb-0">
                {doc.issues.map((issue, i) => (
                  <li key={i}>
                    [{issue.code}] {issue.message}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      ))}
    </React.Fragment>
  );
};

const ProposalsView = ({ extraction }: { extraction: AiDocumentExtraction | null }) => {
  const orgId = useOrgId(aiOrgId);
  const [proposals, setProposals] = useState<AccountingProposal[]>([]);
  const [extractionId, setExtractionId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (extraction) setExtractionId(extraction.id);
  }, [extraction]);

  const create = async () => {
    if (!extractionId) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const p = await createProposal(orgId, extractionId);
      setProposals(prev => [p, ...prev]);
      setSuccess("Đã lập đề xuất hạch toán — chờ người có thẩm quyền duyệt.");
    } catch (e) {
      setError(errText(e, "Không lập được đề xuất."));
    } finally {
      setBusy(false);
    }
  };

  const decide = async (p: AccountingProposal, decision: "approve" | "reject") => {
    setError(null);
    setSuccess(null);
    try {
      const updated = await decideProposal(orgId, p.id, decision, { manualConfirmed: true });
      setProposals(prev => prev.map(x => (x.id === p.id ? updated : x)));
      setSuccess(
        decision === "approve"
          ? `Đã duyệt — bút toán ${updated.journalEntryId ?? ""} đã ghi vào sổ cái của module Kế toán.`
          : "Đã từ chối đề xuất."
      );
    } catch (e) {
      setError(errText(e, "Không quyết định được đề xuất."));
    }
  };

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Đề xuất hạch toán từ trích xuất (AIC-05)</h5>
          <div className="d-flex gap-2 mb-3">
            <Input value={extractionId} onChange={e => setExtractionId(e.target.value)} placeholder="extractionId" />
            <Button color="primary" disabled={busy || !extractionId} onClick={() => void create()}>
              {busy ? <Spinner size="sm" /> : "Lập đề xuất"}
            </Button>
          </div>
          {proposals.map(p => (
            <div key={p.id} className="border rounded p-3 mb-3">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <strong>{p.memo}</strong>{" "}
                  <Badge color={p.status === "approved" ? "success" : p.status === "rejected" ? "danger" : "warning"}>
                    {p.status}
                  </Badge>
                  <div className="text-muted fs-12">
                    Từ trích xuất {p.extractionId} · {fmtTime(p.createdAt)}
                    {p.journalEntryId ? ` · bút toán ${p.journalEntryId}` : ""}
                    {p.decidedBy ? ` · quyết bởi ${p.decidedBy}` : ""}
                  </div>
                </div>
                {p.status === "pending" && (
                  <div className="d-flex gap-1">
                    <Button size="sm" color="success" outline onClick={() => void decide(p, "approve")}>
                      Duyệt & ghi sổ
                    </Button>
                    <Button size="sm" color="danger" outline onClick={() => void decide(p, "reject")}>
                      Từ chối
                    </Button>
                  </div>
                )}
              </div>
              <Table size="sm" className="align-middle mt-2 mb-0">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th className="text-end">Nợ</th>
                    <th className="text-end">Có</th>
                  </tr>
                </thead>
                <tbody>
                  {p.lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <code>{l.accountCode}</code>
                      </td>
                      <td className="text-end">{l.debit ? fmtVnd(l.debit) : "—"}</td>
                      <td className="text-end">{l.credit ? fmtVnd(l.credit) : "—"}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="fw-medium">Tổng</td>
                    <td className="text-end fw-medium">{fmtVnd(p.totalDebit)}</td>
                    <td className="text-end fw-medium">{fmtVnd(p.totalCredit)}</td>
                  </tr>
                </tbody>
              </Table>
            </div>
          ))}
          {proposals.length === 0 && (
            <p className="text-muted fs-13 mb-0">
              Chưa có đề xuất nào trong phiên này — lập từ một trích xuất ở màn hình Tài liệu, hoặc nhập extractionId.
            </p>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AskView = () => {
  const orgId = useOrgId(aiOrgId);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await askAi(orgId, question));
    } catch (e) {
      setError(errText(e, "Trợ lý chưa trả lời được."));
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
          <h5 className="card-title mb-3">Hỏi đáp số liệu (AIC-04)</h5>
          <div className="d-flex gap-2 mb-3">
            <Input
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder="VD: Doanh thu 7 ngày gần nhất? Mặt hàng nào sắp hết?"
              onKeyDown={e => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void ask();
                }
              }}
            />
            <Button color="primary" disabled={busy || !question} onClick={() => void ask()}>
              {busy ? <Spinner size="sm" /> : "Hỏi"}
            </Button>
          </div>
          {result && (
            <div className="border rounded p-3">
              {result.blocked ? (
                <p className="text-danger fs-13 mb-0">
                  Câu hỏi bị chặn theo phạm vi quyền: {result.detail ?? "ngoài phạm vi dữ liệu được phép"}.
                </p>
              ) : (
                <React.Fragment>
                  <p className="fs-13 mb-1">{result.answer}</p>
                  <p className="text-muted fs-12 mb-0">
                    Phạm vi dữ liệu: {result.scope ?? "—"} · số liệu đọc trực tiếp qua bề mặt đọc của module sở hữu.
                  </p>
                </React.Fragment>
              )}
            </div>
          )}
          <p className="text-muted fs-13 mt-3 mb-0">
            Mọi câu hỏi đều bị giới hạn theo phạm vi quyền của người hỏi và được ghi vào nhật ký AI (màn hình Nhật ký
            AI) kèm correlation id.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const SuggestionsView = () => {
  const orgId = useOrgId(aiOrgId);
  const [suggestions, setSuggestions] = useState<AiSuggestion[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listSuggestions(orgId)
      .then(setSuggestions)
      .catch(e => setError(errText(e, "Không tải được gợi ý.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Gợi ý nhập hàng / điều chuyển (AIC-03)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Loại</th>
                <th>SKU</th>
                <th>Kho</th>
                <th>Khả dụng</th>
                <th>Bán/ngày</th>
                <th>Đủ dùng</th>
                <th>Số gợi ý</th>
                <th>Lý do</th>
              </tr>
            </thead>
            <tbody>
              {suggestions.map(s => (
                <tr key={s.id}>
                  <td>
                    <Badge color={s.kind === "purchase" ? "info" : "secondary"}>{s.kind}</Badge>
                  </td>
                  <td>
                    <code>{s.sku}</code>
                  </td>
                  <td className="fs-12">
                    {s.warehouseId}
                    {s.targetWarehouseId ? ` → ${s.targetWarehouseId}` : ""}
                  </td>
                  <td>{fmtNum(s.available)}</td>
                  <td>{fmtNum(s.dailySales)}</td>
                  <td>{s.daysOfCover === null ? "—" : `${fmtNum(s.daysOfCover)} ngày`}</td>
                  <td className="fw-bold">{fmtNum(s.suggestedQuantity)}</td>
                  <td className="fs-12" style={{ maxWidth: 260 }}>{s.reason}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <p className="text-muted fs-13 mt-3 mb-0">
            Gợi ý chỉ là bản nháp phân tích: đơn mua thật được tạo ở module Mua hàng, điều chuyển ở module Kho nâng
            cao — AI không tự thực thi.
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const ForecastsView = () => {
  const orgId = useOrgId(aiOrgId);
  const [forecast, setForecast] = useState<ForecastRun | null>(null);
  const [form, setForm] = useState({ horizonDays: "14", windowDays: "30" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <div className="d-flex gap-2 align-items-end mb-3 flex-wrap">
            <h5 className="card-title mb-0 flex-grow-1">Dự báo doanh thu (AIC-06)</h5>
            <FormGroup className="mb-0">
              <Label className="fs-12">Cửa sổ lịch sử (ngày)</Label>
              <Input type="number" bsSize="sm" value={form.windowDays} onChange={e => setForm({ ...form, windowDays: e.target.value })} />
            </FormGroup>
            <FormGroup className="mb-0">
              <Label className="fs-12">Tầm dự báo (ngày)</Label>
              <Input type="number" bsSize="sm" value={form.horizonDays} onChange={e => setForm({ ...form, horizonDays: e.target.value })} />
            </FormGroup>
            <Button
              size="sm"
              color="primary"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    setForecast(
                      await runForecast(orgId, {
                        horizonDays: Number(form.horizonDays) || 14,
                        windowDays: Number(form.windowDays) || 30,
                      })
                    );
                  } catch (e) {
                    setError(errText(e, "Không chạy được dự báo."));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Chạy dự báo"}
            </Button>
          </div>
          {forecast && (
            <React.Fragment>
              <p className="fs-13">
                Phương pháp {forecast.method} · trung bình ngày lịch sử {fmtVnd(forecast.baselineDailyAverage)} ·
                tổng dự báo {fmtVnd(forecast.totalForecast)} · chạy lúc {fmtTime(forecast.createdAt)}
              </p>
              <Table size="sm" className="align-middle mb-3" style={{ maxWidth: 520 }}>
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th className="text-end">Dự báo</th>
                  </tr>
                </thead>
                <tbody>
                  {forecast.forecast.map(d => (
                    <tr key={d.date}>
                      <td>{d.date}</td>
                      <td className="text-end">{fmtVnd(d.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {forecast.stockRisks.length > 0 && (
                <React.Fragment>
                  <h6>Rủi ro hết hàng trong tầm dự báo</h6>
                  <ul className="fs-13 mb-0">
                    {forecast.stockRisks.map((r, i) => (
                      <li key={i}>
                        {r.sku} tại kho {r.warehouseId}: chỉ đủ {fmtNum(r.daysOfCover)} ngày
                      </li>
                    ))}
                  </ul>
                </React.Fragment>
              )}
            </React.Fragment>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AnomaliesView = () => {
  const orgId = useOrgId(aiOrgId);
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listAnomalies(orgId)
      .then(setAnomalies)
      .catch(e => setError(errText(e, "Không tải được cảnh báo bất thường.")));
  }, [orgId]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Bất thường (AIC-07)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Loại</th>
                <th>Chỉ số</th>
                <th>Quan sát / nền</th>
                <th>Lệch</th>
                <th>Chi tiết</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {anomalies.map(a => (
                <tr key={a.id}>
                  <td>
                    <Badge color={a.kind.startsWith("revenue") ? "warning" : "danger"}>{a.kind}</Badge>
                  </td>
                  <td className="fs-12">{a.metric}</td>
                  <td>
                    {fmtNum(a.observedValue)} / {fmtNum(a.baselineValue)}
                  </td>
                  <td>{Math.round(a.deviationRatio * 1000) / 10}%</td>
                  <td className="fs-13">{a.detail}</td>
                  <td className="fs-13">{fmtTime(a.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const DraftsView = () => {
  const orgId = useOrgId(aiOrgId);
  const [drafts, setDrafts] = useState<DraftContent[]>([]);
  const [form, setForm] = useState({ kind: "product-description" as DraftKind, context: "" });
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setDrafts(await listDrafts(orgId));
    } catch (e) {
      setError(errText(e, "Không tải được bản nháp."));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <SuccessNotice message={success} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Bản nháp nội dung AI (AIC-08)</h5>
          <div className="d-flex gap-2 mb-3 flex-wrap">
            <Input type="select" style={{ maxWidth: 220 }} value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as DraftKind })}>
              {["product-description", "debt-reminder", "customer-reply"].map(k => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Input>
            <Input value={form.context} onChange={e => setForm({ ...form, context: e.target.value })} placeholder="Ngữ cảnh (tên sản phẩm / khách / tình huống)" />
            <Button
              color="primary"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await createDraft(orgId, { kind: form.kind, context: { note: form.context } });
                    setSuccess("Đã tạo bản nháp — trạng thái luôn là draft, cần người duyệt trước khi dùng.");
                    await load();
                  } catch (e) {
                    setError(errText(e, "Không tạo được bản nháp."));
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              {busy ? <Spinner size="sm" /> : "Soạn nháp"}
            </Button>
          </div>
          {drafts.map(d => (
            <div key={d.id} className="border rounded p-3 mb-2">
              <div className="d-flex justify-content-between">
                <strong>{d.title}</strong>
                <span className="text-muted fs-12">
                  {d.kind} · {fmtTime(d.createdAt)}
                </span>
              </div>
              <p className="fs-13 mb-0 mt-1">{d.body}</p>
            </div>
          ))}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AuditLogView = () => {
  const orgId = useOrgId(aiOrgId);
  const [page, setPage] = useState<PageResult<AiQueryLog> | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId) return;
    listAiAuditLog(orgId, {}, pageNum, 20)
      .then(setPage)
      .catch(e => setError(errText(e, "Không tải được nhật ký AI.")));
  }, [orgId, pageNum]);

  return (
    <React.Fragment>
      <MockNotice />
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Nhật ký AI (AIC-09)</h5>
          <Table hover responsive className="align-middle mb-0">
            <thead>
              <tr>
                <th>Loại</th>
                <th>Người dùng / vai trò</th>
                <th>Phạm vi</th>
                <th>Câu hỏi / chi tiết</th>
                <th>Bị chặn</th>
                <th>Thời gian</th>
              </tr>
            </thead>
            <tbody>
              {(page?.items ?? []).map(l => (
                <tr key={l.id}>
                  <td>{l.kind}</td>
                  <td className="fs-13">
                    {l.actorId ?? "—"}
                    {l.role ? ` · ${l.role}` : ""}
                  </td>
                  <td>{l.scope}</td>
                  <td className="fs-12" style={{ maxWidth: 320 }}>
                    {l.question ?? l.detail ?? "—"}
                  </td>
                  <td>
                    {l.blocked ? <Badge color="danger">Bị chặn</Badge> : <Badge color="success">Cho phép</Badge>}
                  </td>
                  <td className="fs-13">{fmtTime(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={page} onChange={setPageNum} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const AiSection = ({ section }: { section: string }) => {
  const [extraction, setExtraction] = useState<AiDocumentExtraction | null>(null);
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  const titles: Record<string, string> = {
    documents: "Trích xuất tài liệu (OCR)",
    "accounting-proposals": "Đề xuất hạch toán",
    ask: "Hỏi đáp số liệu",
    suggestions: "Gợi ý AI",
    forecasts: "Dự báo doanh thu",
    drafts: "Bản nháp nội dung",
    anomalies: "Bất thường",
    "audit-log": "Nhật ký AI",
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb title={titles[active] ?? "AI Copilot"} pageTitle="Vận hành · AI" />
        {active === "documents" && (
          <DocumentsView
            onPropose={doc => {
              setExtraction(doc);
              setActive("accounting-proposals");
            }}
          />
        )}
        {active === "accounting-proposals" && <ProposalsView extraction={extraction} />}
        {active === "ask" && <AskView />}
        {active === "suggestions" && <SuggestionsView />}
        {active === "forecasts" && <ForecastsView />}
        {active === "drafts" && <DraftsView />}
        {active === "anomalies" && <AnomaliesView />}
        {active === "audit-log" && <AuditLogView />}
      </div>
    </div>
  );
};

export default AiSection;
