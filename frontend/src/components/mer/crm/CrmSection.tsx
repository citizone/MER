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
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import type { PageResult } from "@/lib/mer/api";
import {
  adjustPoints,
  assignSegment,
  configureChain,
  createCustomer,
  deleteCustomer,
  createSegment,
  createWinbackCampaign,
  crmOrgId,
  getBenefits,
  getChain,
  getChainSettlement,
  getClv,
  getCustomer,
  getPointsBalance,
  listChainTransfers,
  listCustomers,
  listPointTransactions,
  listPurchases,
  listSegments,
  listWinbackCampaigns,
  listWinbackOutreaches,
  mergeCustomers,
  runWinbackCampaign,
  updateCustomer,
  type ChainConfig,
  type ChainSettlement,
  type ChainTransfer,
  type Customer,
  type CustomerBenefits,
  type CustomerClv,
  type CustomerSegment,
  type MembershipTier,
  type PointTransaction,
  type PointsBalance,
  type PurchaseRecord,
  type WinbackCampaign,
  type WinbackChannel,
  type WinbackOutreach,
} from "@/lib/mer/crm";
import {
  ErrorNotice,
  Pager,
  SuccessNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  useOrgId,
} from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// customer-crm screens (frontend Phase 2, FE-08). One dispatcher per
// module, one component per submenu — the catalog-inventory pattern.
// The customer detail is the module's workbench: master record, points
// ledger (lots + transactions, GAP-06), tiers & benefits (GAP-05),
// purchase history and CLV (CRM-CLV-01) in one place.
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_TITLE = "CRM — Khách hàng";

const TIER_LABELS: Record<MembershipTier, string> = {
  standard: "Thường",
  silver: "Bạc",
  gold: "Vàng",
  platinum: "Bạch kim",
};

const TIER_COLORS: Record<MembershipTier, string> = {
  standard: "secondary",
  silver: "info",
  gold: "warning",
  platinum: "dark",
};

function TierBadge({ tier }: { tier: MembershipTier }) {
  return <Badge color={TIER_COLORS[tier]}>{TIER_LABELS[tier]}</Badge>;
}

const TX_LABELS: Record<string, string> = {
  earn: "Tích điểm",
  spend: "Tiêu điểm",
  expire: "Hết hạn",
  adjust: "Điều chỉnh",
};

// ── Customer detail (loaded when a row is selected) ────────────────────────
function CustomerDetail({ customerId }: { customerId: string }) {
  const orgId = useOrgId(crmOrgId);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [benefits, setBenefits] = useState<CustomerBenefits | null>(null);
  const [clv, setClv] = useState<CustomerClv | null>(null);
  const [points, setPoints] = useState<PointsBalance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txPage, setTxPage] = useState(1);
  const [txs, setTxs] = useState<PageResult<PointTransaction> | null>(null);
  const [purPage, setPurPage] = useState(1);
  const [purchases, setPurchases] = useState<PageResult<PurchaseRecord> | null>(null);
  const [adjPoints, setAdjPoints] = useState("");
  const [adjRef, setAdjRef] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadCore = useCallback(() => {
    setError(null);
    Promise.all([
      getCustomer(orgId, customerId),
      getBenefits(orgId, customerId),
      getClv(orgId, customerId),
      getPointsBalance(orgId, customerId),
    ])
      .then(([c, b, v, p]) => {
        setCustomer(c);
        setBenefits(b);
        setClv(v);
        setPoints(p);
      })
      .catch(e => setError(errText(e, "Không tải được chi tiết khách hàng.")));
  }, [orgId, customerId]);

  useEffect(loadCore, [loadCore]);

  useEffect(() => {
    listPointTransactions(orgId, customerId, txPage, 10)
      .then(setTxs)
      .catch(() => setTxs(null));
  }, [orgId, customerId, txPage]);

  useEffect(() => {
    listPurchases(orgId, customerId, purPage, 10)
      .then(setPurchases)
      .catch(() => setPurchases(null));
  }, [orgId, customerId, purPage]);

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await adjustPoints(orgId, customerId, {
        points: Number(adjPoints),
        reference: adjRef,
        reason: adjReason || undefined,
      });
      setNotice("Đã ghi điều chỉnh điểm vào sổ (GAP-06).");
      setAdjPoints("");
      setAdjRef("");
      setAdjReason("");
      loadCore();
      setTxPage(1);
      listPointTransactions(orgId, customerId, 1, 10).then(setTxs);
    } catch (err) {
      setError(errText(err, "Không điều chỉnh được điểm."));
    } finally {
      setBusy(false);
    }
  };

  if (!customer) {
    return (
      <Card>
        <CardBody>
          <ErrorNotice error={error} />
          <span className="text-muted">Đang tải chi tiết khách hàng…</span>
        </CardBody>
      </Card>
    );
  }

  return (
    <React.Fragment>
      <SuccessNotice message={notice} />
      <ErrorNotice error={error} />
      <Row>
        <Col lg={4}>
          <Card className="h-100">
            <CardBody>
              <h5 className="card-title mb-3">{customer.name}</h5>
              <Table className="table-sm mb-0">
                <tbody>
                  <tr>
                    <td className="text-muted">Loại</td>
                    <td>{customer.type === "business" ? "Doanh nghiệp" : "Cá nhân"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Điện thoại</td>
                    <td>{customer.phone || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Email</td>
                    <td>{customer.email || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Mã số thuế</td>
                    <td>{customer.taxCode || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Địa chỉ</td>
                    <td>{customer.address || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Ngày sinh</td>
                    <td>{customer.birthDate || "—"}</td>
                  </tr>
                  <tr>
                    <td className="text-muted">Trạng thái</td>
                    <td>
                      <Badge color={customer.status === "active" ? "success" : "secondary"}>
                        {customer.status === "active" ? "Đang hoạt động" : "Đã gộp"}
                      </Badge>
                    </td>
                  </tr>
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={4}>
          <Card className="h-100">
            <CardBody>
              <h5 className="card-title mb-3">Hạng &amp; quyền lợi (GAP-05)</h5>
              {benefits ? (
                <Table className="table-sm mb-0">
                  <tbody>
                    <tr>
                      <td className="text-muted">Hạng theo điểm</td>
                      <td>
                        <TierBadge tier={benefits.pointsTier} />
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Hạng theo chi tiêu</td>
                      <td>
                        <TierBadge tier={benefits.spendTier} />
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Hạng hiệu lực</td>
                      <td>
                        <TierBadge tier={benefits.effectiveTier} />
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Chi tiêu năm nay</td>
                      <td>{fmtVnd(benefits.spendCurrentYear)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Chi tiêu năm trước</td>
                      <td>{fmtVnd(benefits.spendPreviousYear)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Giảm giá theo danh mục</td>
                      <td>
                        {Object.entries(benefits.discountPercentByCategory)
                          .map(([cat, pct]) => `${cat}: ${pct}%`)
                          .join(" · ")}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Voucher sinh nhật</td>
                      <td>
                        {benefits.birthdayVoucherEligible
                          ? benefits.birthdayVoucherClaimedThisYear
                            ? "Đã nhận năm nay"
                            : "Đủ điều kiện"
                          : "Chưa đủ điều kiện"}
                      </td>
                    </tr>
                  </tbody>
                </Table>
              ) : (
                <span className="text-muted">—</span>
              )}
            </CardBody>
          </Card>
        </Col>
        <Col lg={4}>
          <Card className="h-100">
            <CardBody>
              <h5 className="card-title mb-3">Giá trị vòng đời (CLV)</h5>
              {clv ? (
                <Table className="table-sm mb-0">
                  <tbody>
                    <tr>
                      <td className="text-muted">CLV</td>
                      <td className="fw-semibold">{fmtVnd(clv.clv)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Đã chi (ròng)</td>
                      <td>{fmtVnd(clv.historicalValue)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Số đơn / đơn trả</td>
                      <td>
                        {clv.orderCount} / {clv.returnCount}
                      </td>
                    </tr>
                    <tr>
                      <td className="text-muted">Giá trị đơn TB</td>
                      <td>{fmtVnd(clv.averageOrderValue)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Dự phóng 12 tháng</td>
                      <td>{fmtVnd(clv.projectedNext12MonthsValue)}</td>
                    </tr>
                    <tr>
                      <td className="text-muted">Hệ số giữ chân</td>
                      <td>{clv.retentionFactor}</td>
                    </tr>
                  </tbody>
                </Table>
              ) : (
                <span className="text-muted">—</span>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Sổ điểm thưởng (GAP-06)</h5>
          {points && (
            <p className="mb-3">
              Số dư <strong>{fmtNum(points.balance)}</strong> điểm · khả dụng{" "}
              <strong>{fmtNum(points.spendable)}</strong> · chờ hết hạn{" "}
              {fmtNum(points.expiredPending)} · 1 điểm = {points.pointsToVnd} ₫
            </p>
          )}
          <Row>
            <Col lg={7}>
              <h6>Các lô điểm</h6>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tham chiếu</th>
                    <th className="text-end">Được tặng</th>
                    <th className="text-end">Còn lại</th>
                    <th>Hết hạn</th>
                  </tr>
                </thead>
                <tbody>
                  {(points?.lots ?? []).map(lot => (
                    <tr key={lot.id}>
                      <td>
                        <code>{lot.reference}</code>
                      </td>
                      <td className="text-end">{fmtNum(lot.pointsGranted)}</td>
                      <td className="text-end">{fmtNum(lot.pointsRemaining)}</td>
                      <td>{fmtTime(lot.expiresAt)}</td>
                    </tr>
                  ))}
                  {(points?.lots ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-muted">
                        Chưa có lô điểm nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Col>
            <Col lg={5}>
              <h6>Điều chỉnh điểm thủ công</h6>
              <Form onSubmit={submitAdjust}>
                <Row>
                  <Col md={4}>
                    <FormGroup>
                      <Label>Số điểm (+/-)</Label>
                      <Input
                        type="number"
                        value={adjPoints}
                        onChange={e => setAdjPoints(e.target.value)}
                        required
                      />
                    </FormGroup>
                  </Col>
                  <Col md={8}>
                    <FormGroup>
                      <Label>Tham chiếu (idempotency)</Label>
                      <Input
                        value={adjRef}
                        onChange={e => setAdjRef(e.target.value)}
                        placeholder="VD: CSKH-2025-001"
                        required
                      />
                    </FormGroup>
                  </Col>
                </Row>
                <FormGroup>
                  <Label>Lý do</Label>
                  <Input
                    value={adjReason}
                    onChange={e => setAdjReason(e.target.value)}
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy} size="sm">
                  {busy ? <Spinner size="sm" /> : "Ghi điều chỉnh"}
                </Button>
              </Form>
            </Col>
          </Row>
          <h6 className="mt-4">Giao dịch điểm</h6>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Loại</th>
                <th className="text-end">Điểm</th>
                <th>Tham chiếu</th>
                <th>Lý do</th>
              </tr>
            </thead>
            <tbody>
              {(txs?.items ?? []).map(tx => (
                <tr key={tx.id}>
                  <td>{fmtTime(tx.createdAt)}</td>
                  <td>{TX_LABELS[tx.type] || tx.type}</td>
                  <td className="text-end">{tx.points > 0 ? `+${tx.points}` : tx.points}</td>
                  <td>
                    <code>{tx.reference}</code>
                  </td>
                  <td>{tx.reason || "—"}</td>
                </tr>
              ))}
              {(txs?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted">
                    Chưa có giao dịch điểm.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={txs} onChange={setTxPage} />
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Lịch sử mua hàng</h5>
          <Table className="table-striped align-middle mb-0">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Đơn hàng</th>
                <th className="text-end">Tổng tiền</th>
                <th className="text-end">Điểm cộng</th>
              </tr>
            </thead>
            <tbody>
              {(purchases?.items ?? []).map(p => (
                <tr key={p.id}>
                  <td>{fmtTime(p.occurredAt)}</td>
                  <td>
                    <code>{p.orderId}</code>
                  </td>
                  <td className="text-end">{fmtVnd(p.total)}</td>
                  <td className="text-end">{p.pointsEarned}</td>
                </tr>
              ))}
              {(purchases?.items ?? []).length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted">
                    Chưa có lịch sử mua hàng.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
          <Pager page={purchases} onChange={setPurPage} />
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Customers (functions) ──────────────────────────────────────────────────
// ── Customers (WS-D: full CRUD via shared Velzon components) ───────────────
const CUSTOMER_FIELDS: CrudField[] = [
  {
    name: "type",
    label: "Loại khách",
    type: "select",
    col: 6,
    options: [
      { value: "individual", label: "Cá nhân" },
      { value: "business", label: "Doanh nghiệp" },
    ],
  },
  { name: "name", label: "Tên khách hàng", required: true, col: 6 },
  {
    name: "phone",
    label: "Điện thoại",
    type: "tel",
    col: 6,
    placeholder: "0901 234 567",
    pattern: /^[0-9+\s.()-]{8,15}$/,
    patternMessage: "Số điện thoại chưa đúng định dạng.",
  },
  { name: "email", label: "Email", type: "email", col: 6 },
  { name: "taxCode", label: "Mã số thuế", col: 6 },
  { name: "birthDate", label: "Ngày sinh", type: "date", col: 6 },
  { name: "address", label: "Địa chỉ", type: "textarea" },
];

function CustomersSection() {
  const orgId = useOrgId(crmOrgId);
  const [search, setSearch] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [segments, setSegments] = useState<CustomerSegment[]>([]);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<Customer> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);

  useEffect(() => {
    listSegments(orgId).then(setSegments).catch(() => setSegments([]));
  }, [orgId]);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    listCustomers(
      orgId,
      { search: search || undefined, segmentId: segmentId || undefined },
      page,
      20
    )
      .then(setResult)
      .catch(e => setError(errText(e, "Không tải được danh sách khách hàng.")))
      .finally(() => setLoading(false));
  }, [orgId, search, segmentId, page]);

  useEffect(load, [load]);

  return (
    <React.Fragment>
      <CrudToastContainer />
      <BreadCrumb title="Khách hàng" pageTitle={PAGE_TITLE} />
      <ErrorNotice error={error} />
      <CrudDataTable<Customer>
        title="Danh sách khách hàng"
        rows={result?.items ?? []}
        rowKey={c => c.id}
        loading={loading}
        total={result?.total ?? 0}
        page={page}
        pageSize={20}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Tìm theo tên / điện thoại / email…"
        toolbar={
          <Input
            type="select"
            style={{ width: 200 }}
            value={segmentId}
            onChange={e => {
              setSegmentId(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo phân khúc"
          >
            <option value="">Mọi phân khúc</option>
            {segments.map(seg => (
              <option key={seg.id} value={seg.id}>
                {seg.name}
              </option>
            ))}
          </Input>
        }
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel="Thêm khách hàng"
        emptyTitle="Chưa có khách hàng nào"
        emptyHint="Thêm khách hàng đầu tiên hoặc đổi bộ lọc tìm kiếm."
        selectedKey={selectedId}
        onRowClick={c => setSelectedId(c.id)}
        columns={[
          {
            key: "name",
            header: "Khách hàng",
            render: c => (
              <React.Fragment>
                <div className="fw-medium">
                  {c.name}
                  {c.isWalkIn && (
                    <Badge color="light" className="text-muted ms-2">
                      Khách lẻ
                    </Badge>
                  )}
                </div>
                <div className="text-muted fs-12">
                  {c.type === "business" ? "Doanh nghiệp" : "Cá nhân"}
                  {c.email ? ` · ${c.email}` : ""}
                </div>
              </React.Fragment>
            ),
          },
          { key: "phone", header: "Điện thoại", render: c => c.phone || "—" },
          {
            key: "tier",
            header: "Hạng",
            render: c => <TierBadge tier={c.tier} />,
          },
          {
            key: "points",
            header: "Điểm",
            headerClassName: "text-end",
            className: "text-end",
            render: c => fmtNum(c.loyaltyPoints),
          },
          {
            key: "spend",
            header: "Chi tiêu 2 năm",
            headerClassName: "text-end",
            className: "text-end",
            render: c => fmtVnd(c.spendCurrentYear + c.spendPreviousYear),
          },
          {
            key: "status",
            header: "Trạng thái",
            render: c => (
              <StatusBadge color={c.status === "active" ? "success" : "secondary"}>
                {c.status === "active"
                  ? "Đang hoạt động"
                  : c.status === "merged"
                    ? "Đã gộp"
                    : "Đã lưu trữ"}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "Thao tác",
            headerClassName: "text-end",
            className: "text-end",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: "Chi tiết",
                    icon: "ri-eye-line",
                    onClick: () => setSelectedId(c.id),
                  },
                  {
                    label: "Sửa",
                    icon: "ri-pencil-fill",
                    disabled: c.status !== "active",
                    onClick: () => {
                      setEditing(c);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: "Xóa",
                    icon: "ri-delete-bin-line",
                    color: "danger",
                    disabled: c.isWalkIn || c.status !== "active",
                    onClick: () => setDeleting(c),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {selectedId && <CustomerDetail key={selectedId} customerId={selectedId} />}
      <CrudFormModal
        isOpen={formOpen}
        title={editing ? "Sửa khách hàng" : "Thêm khách hàng mới"}
        fields={
          editing
            ? CUSTOMER_FIELDS.map(f =>
                f.name === "type"
                  ? { ...f, disabled: true, helpText: "Loại khách không đổi được." }
                  : f
              )
            : CUSTOMER_FIELDS
        }
        initialValues={
          editing
            ? {
                type: editing.type,
                name: editing.name,
                phone: editing.phone ?? "",
                email: editing.email ?? "",
                taxCode: editing.taxCode ?? "",
                birthDate: editing.birthDate ?? "",
                address: editing.address ?? "",
              }
            : {
                type: "individual",
                name: "",
                phone: "",
                email: "",
                taxCode: "",
                birthDate: "",
                address: "",
              }
        }
        submitLabel={editing ? "Lưu thay đổi" : "Tạo khách hàng"}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            name: String(values.name),
            phone: String(values.phone) || undefined,
            email: String(values.email) || undefined,
            taxCode: String(values.taxCode) || undefined,
            birthDate: String(values.birthDate) || undefined,
            address: String(values.address) || undefined,
          };
          if (editing) {
            await updateCustomer(orgId, editing.id, body);
            notifySuccess("Đã cập nhật khách hàng.");
          } else {
            await createCustomer(orgId, {
              type: values.type === "business" ? "business" : "individual",
              ...body,
            });
            notifySuccess("Đã tạo khách hàng.");
          }
          load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title="Xóa khách hàng?"
        message={
          deleting
            ? `Khách hàng ${deleting.name} sẽ bị lưu trữ và không còn xuất hiện trong danh sách. Lịch sử mua hàng và điểm thưởng vẫn được giữ để đối soát.`
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteCustomer(orgId, deleting.id);
          notifySuccess("Đã xóa khách hàng.");
          if (selectedId === deleting.id) setSelectedId(null);
          load();
        }}
      />
    </React.Fragment>
  );
}

// ── Segments (configuration) ───────────────────────────────────────────────
function SegmentsSection() {
  const orgId = useOrgId(crmOrgId);
  const [segments, setSegments] = useState<CustomerSegment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [assignCustomerId, setAssignCustomerId] = useState("");
  const [assignSegmentId, setAssignSegmentId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listSegments(orgId)
      .then(setSegments)
      .catch(e => setError(errText(e, "Không tải được phân khúc.")));
  }, [orgId]);

  useEffect(load, [load]);

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createSegment(orgId, { name, description: description || undefined });
      setNotice("Đã tạo phân khúc.");
      setName("");
      setDescription("");
      load();
    } catch (err) {
      setError(errText(err, "Không tạo được phân khúc."));
    } finally {
      setBusy(false);
    }
  };

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await assignSegment(orgId, assignCustomerId, assignSegmentId);
      setNotice("Đã gán khách hàng vào phân khúc.");
    } catch (err) {
      setError(errText(err, "Không gán được phân khúc."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Phân khúc khách hàng" pageTitle={PAGE_TITLE} />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Danh sách phân khúc</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th>Mô tả</th>
                    <th>Ngày tạo</th>
                  </tr>
                </thead>
                <tbody>
                  {segments.map(s => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{s.description || "—"}</td>
                      <td>{fmtTime(s.createdAt)}</td>
                    </tr>
                  ))}
                  {segments.length === 0 && (
                    <tr>
                      <td colSpan={3} className="text-center text-muted">
                        Chưa có phân khúc nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </Col>
        <Col lg={6}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo phân khúc</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>Tên phân khúc</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Mô tả</Label>
                  <Input value={description} onChange={e => setDescription(e.target.value)} />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo phân khúc"}
                </Button>
              </Form>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Gán khách vào phân khúc</h5>
              <Form onSubmit={submitAssign}>
                <FormGroup>
                  <Label>Mã khách hàng (customerId)</Label>
                  <Input value={assignCustomerId} onChange={e => setAssignCustomerId(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Phân khúc</Label>
                  <Input
                    type="select"
                    value={assignSegmentId}
                    onChange={e => setAssignSegmentId(e.target.value)}
                    required
                  >
                    <option value="">— Chọn phân khúc —</option>
                    {segments.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Input>
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Gán phân khúc"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Merge (functions) ──────────────────────────────────────────────────────
function MergeSection() {
  const orgId = useOrgId(crmOrgId);
  const [primaryId, setPrimaryId] = useState("");
  const [duplicateId, setDuplicateId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await mergeCustomers(orgId, { primaryId, duplicateId });
      setNotice(
        "Đã gộp: hồ sơ trùng chuyển sang trạng thái merged, điểm và lịch sử mua dồn về hồ sơ chính."
      );
      setDuplicateId("");
    } catch (err) {
      setError(errText(err, "Không gộp được khách hàng."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Gộp khách hàng trùng" pageTitle={PAGE_TITLE} />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <p className="text-muted">
            Gộp hai hồ sơ trùng (CRM-01) về một hồ sơ chính: điểm thưởng,
            lịch sử mua và phân khúc của hồ sơ trùng được dồn sang hồ sơ
            chính; hồ sơ trùng giữ lại với trạng thái <em>merged</em> để
            truy vết. Thao tác không xoá dữ liệu.
          </p>
          <Form onSubmit={submit}>
            <Row>
              <Col md={5}>
                <FormGroup>
                  <Label>Hồ sơ chính (primaryId)</Label>
                  <Input value={primaryId} onChange={e => setPrimaryId(e.target.value)} required />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup>
                  <Label>Hồ sơ trùng (duplicateId)</Label>
                  <Input value={duplicateId} onChange={e => setDuplicateId(e.target.value)} required />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end">
                <FormGroup className="w-100">
                  <Button color="warning" type="submit" disabled={busy} block>
                    {busy ? <Spinner size="sm" /> : "Gộp hồ sơ"}
                  </Button>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          <p className="text-muted mb-0 fs-13">
            POST /orgs/:orgId/customers/merge · quyền{" "}
            <code>customer-crm.manage</code>
          </p>
        </CardBody>
      </Card>
    </React.Fragment>
  );
}

// ── Winback campaigns (functions, CRM-WINBACK-01) ──────────────────────────
function WinbackSection() {
  const orgId = useOrgId(crmOrgId);
  const [campaigns, setCampaigns] = useState<WinbackCampaign[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [inactiveDays, setInactiveDays] = useState("90");
  const [channel, setChannel] = useState<WinbackChannel>("sms");
  const [template, setTemplate] = useState("");
  const [busy, setBusy] = useState(false);
  const [outreachCampaign, setOutreachCampaign] = useState<string | null>(null);
  const [outPage, setOutPage] = useState(1);
  const [outreaches, setOutreaches] = useState<PageResult<WinbackOutreach> | null>(null);

  const load = useCallback(() => {
    listWinbackCampaigns(orgId)
      .then(setCampaigns)
      .catch(e => setError(errText(e, "Không tải được chiến dịch winback.")));
  }, [orgId]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!outreachCampaign) return;
    listWinbackOutreaches(orgId, outreachCampaign, outPage, 10)
      .then(setOutreaches)
      .catch(() => setOutreaches(null));
  }, [orgId, outreachCampaign, outPage]);

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await createWinbackCampaign(orgId, {
        name,
        inactiveDays: Number(inactiveDays),
        channel,
        messageTemplate: template,
      });
      setNotice("Đã tạo chiến dịch winback.");
      setName("");
      setTemplate("");
      load();
    } catch (err) {
      setError(errText(err, "Không tạo được chiến dịch."));
    } finally {
      setBusy(false);
    }
  };

  const run = async (campaign: WinbackCampaign) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await runWinbackCampaign(orgId, campaign.id);
      setNotice(
        `Đã chạy chiến dịch "${campaign.name}": gửi ${result.sent} lượt tiếp cận mới.`
      );
      setOutreachCampaign(campaign.id);
      setOutPage(1);
    } catch (err) {
      setError(errText(err, "Không chạy được chiến dịch."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Chiến dịch winback" pageTitle={PAGE_TITLE} />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Row>
        <Col lg={8}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Chiến dịch kéo khách quay lại</h5>
              <Table className="table-striped align-middle mb-0">
                <thead>
                  <tr>
                    <th>Tên</th>
                    <th className="text-end">Ngưỡng im lặng (ngày)</th>
                    <th>Kênh</th>
                    <th>Trạng thái</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map(c => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td className="text-end">{c.inactiveDays}</td>
                      <td>{c.channel}</td>
                      <td>
                        <Badge color={c.active ? "success" : "secondary"}>
                          {c.active ? "Đang bật" : "Tắt"}
                        </Badge>
                      </td>
                      <td className="text-end">
                        <div className="d-flex gap-2 justify-content-end">
                          <Button size="sm" color="light" onClick={() => { setOutreachCampaign(c.id); setOutPage(1); }}>
                            Lượt gửi
                          </Button>
                          <Button size="sm" color="primary" disabled={busy} onClick={() => run(c)}>
                            Chạy ngay
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {campaigns.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted">
                        Chưa có chiến dịch nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
              <p className="text-muted mt-3 mb-0 fs-13">
                Mỗi khách chỉ được tiếp cận một lần cho tới khi mua lại;
                khách mua trong 7 ngày gần nhất không bao giờ bị nhắm tới
                (sàn cứng của backend).
              </p>
            </CardBody>
          </Card>
          {outreachCampaign && (
            <Card>
              <CardBody>
                <h5 className="card-title mb-3">Lượt tiếp cận của chiến dịch</h5>
                <Table className="table-striped align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Gửi lúc</th>
                      <th>Khách hàng</th>
                      <th className="text-end">Ngày chưa mua</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(outreaches?.items ?? []).map(o => (
                      <tr key={o.id}>
                        <td>{fmtTime(o.sentAt)}</td>
                        <td>
                          <code>{o.customerId.slice(0, 8)}…</code>
                        </td>
                        <td className="text-end">{o.daysSinceLastPurchase}</td>
                        <td>
                          <Badge color={o.status === "reactivated" ? "success" : "info"}>
                            {o.status === "reactivated" ? "Đã quay lại mua" : "Đã gửi"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                    {(outreaches?.items ?? []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-muted">
                          Chưa có lượt tiếp cận nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </Table>
                <Pager page={outreaches} onChange={setOutPage} />
              </CardBody>
            </Card>
          )}
        </Col>
        <Col lg={4}>
          <Card>
            <CardBody>
              <h5 className="card-title mb-3">Tạo chiến dịch</h5>
              <Form onSubmit={submitCreate}>
                <FormGroup>
                  <Label>Tên chiến dịch</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} required />
                </FormGroup>
                <FormGroup>
                  <Label>Số ngày không mua thì nhắm tới</Label>
                  <Input
                    type="number"
                    min={8}
                    value={inactiveDays}
                    onChange={e => setInactiveDays(e.target.value)}
                    required
                  />
                </FormGroup>
                <FormGroup>
                  <Label>Kênh gửi</Label>
                  <Input
                    type="select"
                    value={channel}
                    onChange={e => setChannel(e.target.value as WinbackChannel)}
                  >
                    <option value="sms">SMS</option>
                    <option value="email">Email</option>
                    <option value="zalo">Zalo</option>
                    <option value="in-app">Trong ứng dụng</option>
                  </Input>
                </FormGroup>
                <FormGroup>
                  <Label>
                    Mẫu tin nhắn ({"{name}"}, {"{days}"} được thay tự động)
                  </Label>
                  <Input
                    type="textarea"
                    rows={3}
                    value={template}
                    onChange={e => setTemplate(e.target.value)}
                    required
                  />
                </FormGroup>
                <Button color="primary" type="submit" disabled={busy}>
                  {busy ? <Spinner size="sm" /> : "Tạo chiến dịch"}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

// ── Chains (functions, GAP-17) ─────────────────────────────────────────────
function ChainsSection() {
  const orgId = useOrgId(crmOrgId);
  const [chainId, setChainId] = useState("");
  const [members, setMembers] = useState("");
  const [pointsToVnd, setPointsToVnd] = useState("1");
  const [config, setConfig] = useState<ChainConfig | null>(null);
  const [settlement, setSettlement] = useState<ChainSettlement | null>(null);
  const [transfers, setTransfers] = useState<PageResult<ChainTransfer> | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lookup = useCallback(() => {
    if (!chainId) return;
    setError(null);
    Promise.all([
      getChain(orgId, chainId),
      getChainSettlement(orgId, chainId),
      listChainTransfers(orgId, chainId, page, 10),
    ])
      .then(([c, s, t]) => {
        setConfig(c);
        setSettlement(s);
        setTransfers(t);
      })
      .catch(e =>
        setError(errText(e, "Không tìm thấy chuỗi hoặc tổ chức chưa thuộc chuỗi này."))
      );
  }, [orgId, chainId, page]);

  useEffect(() => {
    if (config) lookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const submitConfigure = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await configureChain(orgId, {
        chainId,
        memberTenantIds: members.split(",").map(s => s.trim()).filter(Boolean),
        pointsToVnd: Number(pointsToVnd),
        enabled: true,
      });
      setConfig(saved);
      setNotice("Đã lưu cấu hình chuỗi.");
      setPage(1);
      lookup();
    } catch (err) {
      setError(errText(err, "Không lưu được cấu hình chuỗi."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <React.Fragment>
      <BreadCrumb title="Chuỗi cửa hàng (điểm liên thông)" pageTitle={PAGE_TITLE} />
      <ErrorNotice error={error} />
      <SuccessNotice message={notice} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">Cấu hình / tra cứu chuỗi (GAP-17)</h5>
          <Form onSubmit={submitConfigure}>
            <Row>
              <Col md={3}>
                <FormGroup>
                  <Label>Mã chuỗi (chainId)</Label>
                  <Input value={chainId} onChange={e => setChainId(e.target.value)} placeholder="MER-CHAIN" required />
                </FormGroup>
              </Col>
              <Col md={5}>
                <FormGroup>
                  <Label>Các tenant thành viên (cách nhau dấu phẩy)</Label>
                  <Input value={members} onChange={e => setMembers(e.target.value)} placeholder="tenant-hcm, tenant-hn" />
                </FormGroup>
              </Col>
              <Col md={2}>
                <FormGroup>
                  <Label>1 điểm = ? VND quyết toán</Label>
                  <Input type="number" min={0} value={pointsToVnd} onChange={e => setPointsToVnd(e.target.value)} />
                </FormGroup>
              </Col>
              <Col md={2} className="d-flex align-items-end gap-2">
                <FormGroup className="w-100">
                  <div className="d-flex gap-2">
                    <Button color="light" type="button" onClick={() => { setPage(1); lookup(); }}>
                      Tra cứu
                    </Button>
                    <Button color="primary" type="submit" disabled={busy}>
                      {busy ? <Spinner size="sm" /> : "Lưu cấu hình"}
                    </Button>
                  </div>
                </FormGroup>
              </Col>
            </Row>
          </Form>
          {config && (
            <p className="text-muted mb-0 fs-13">
              Chuỗi <code>{config.chainId}</code> · chủ chuỗi{" "}
              <code>{config.ownerTenantId}</code> · thành viên:{" "}
              {config.memberTenantIds.join(", ")} ·{" "}
              {config.enabled ? "đang bật" : "đang tắt"} · 1 điểm ={" "}
              {config.pointsToVnd} ₫ khi quyết toán.
            </p>
          )}
        </CardBody>
      </Card>
      {settlement && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">Quyết toán liên cửa hàng</h5>
            <Table className="table-striped align-middle mb-0">
              <thead>
                <tr>
                  <th>Cửa hàng (tenant)</th>
                  <th className="text-end">Điểm vào</th>
                  <th className="text-end">Điểm ra</th>
                  <th className="text-end">Ròng (điểm)</th>
                  <th className="text-end">Voucher phát hành</th>
                  <th className="text-end">Voucher đã dùng</th>
                  <th className="text-end">Quyết toán ròng</th>
                </tr>
              </thead>
              <tbody>
                {settlement.stores.map(s => (
                  <tr key={s.tenantId}>
                    <td>
                      <code>{s.tenantId}</code>
                    </td>
                    <td className="text-end">{fmtNum(s.pointsIn)}</td>
                    <td className="text-end">{fmtNum(s.pointsOut)}</td>
                    <td className="text-end">{fmtNum(s.netPoints)}</td>
                    <td className="text-end">{fmtVnd(s.vouchersIssuedValue)}</td>
                    <td className="text-end">{fmtVnd(s.vouchersRedeemedValue)}</td>
                    <td className="text-end">{fmtVnd(s.netSettlementVnd)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
      {transfers && (
        <Card>
          <CardBody>
            <h5 className="card-title mb-3">Sổ chuyển điểm giữa các cửa hàng</h5>
            <Table className="table-striped align-middle mb-0">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Từ tenant</th>
                  <th>Đến tenant</th>
                  <th>Khách (khóa SĐT)</th>
                  <th className="text-end">Điểm</th>
                  <th>Tham chiếu</th>
                </tr>
              </thead>
              <tbody>
                {transfers.items.map(t => (
                  <tr key={t.id}>
                    <td>{fmtTime(t.createdAt)}</td>
                    <td>
                      <code>{t.fromTenantId}</code>
                    </td>
                    <td>
                      <code>{t.toTenantId}</code>
                    </td>
                    <td>
                      <code>{t.chainCustomerKey}</code>
                    </td>
                    <td className="text-end">{fmtNum(t.points)}</td>
                    <td>
                      <code>{t.reference}</code>
                    </td>
                  </tr>
                ))}
                {transfers.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-muted">
                      Chưa có lượt chuyển điểm nào.
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
            <Pager page={transfers} onChange={setPage} />
          </CardBody>
        </Card>
      )}
    </React.Fragment>
  );
}

// ── Dispatcher ─────────────────────────────────────────────────────────────
export default function CrmSection({ section }: { section: string }) {
  switch (section) {
    case "customers":
      return <CustomersSection />;
    case "segments":
      return <SegmentsSection />;
    case "merge":
      return <MergeSection />;
    case "winback-campaigns":
      return <WinbackSection />;
    case "chains":
      return <ChainsSection />;
    default:
      return <CustomersSection />;
  }
}
