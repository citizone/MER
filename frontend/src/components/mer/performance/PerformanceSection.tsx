"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Progress,
  Row,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
} from "@/components/mer/shared/CrudDataTable";
import {
  CrudFormModal,
  type CrudField,
  type CrudFormValues,
} from "@/components/mer/shared/CrudFormModal";
import { DeleteConfirmModal } from "@/components/mer/shared/DeleteConfirmModal";
import {
  CrudToastContainer,
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { ErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  closeCycle,
  completeReview,
  createCommissionRule,
  createCycle,
  createGoal,
  createReview,
  deleteCommissionRule,
  getEmployeeHistory,
  getSalesKpi,
  listCommissionAccruals,
  listCommissionRules,
  listCycles,
  listGoals,
  listReviews,
  openCycle,
  perfOrgId,
  submitManagerReview,
  submitSelfAssessment,
  updateCommissionRule,
  type CommissionAccrual,
  type CommissionRule,
  type PerformanceGoal,
  type PerformanceRating,
  type PerformanceReview,
  type ReviewCycle,
  type SalesKpi,
} from "@/lib/mer/performance";
import { listEmployees, type Employee } from "@/lib/mer/hrm";
import PerformanceDashboard from "./PerformanceDashboard";

// ─────────────────────────────────────────────────────────────────────────────
// performance admin screens, rebuilt on the shared Velzon CRUD
// components: dashboard header with live KPI/charts, auto-search
// newest-first tables, popup create/edit/detail, and employee/cycle
// name selects instead of raw record ids. Review workflow (self →
// manager → complete) runs from popup forms with score validation.
// ─────────────────────────────────────────────────────────────────────────────

type T = (vi: string, en: string) => string;

function useT(): T {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  return useCallback((vi: string, eng: string) => (en ? eng : vi), [en]);
}

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString("vi-VN") : "—";
const toMs = (value: string): number | undefined => {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};
const str = (v: CrudFormValues[string]): string =>
  typeof v === "string" ? v : "";
const num = (v: CrudFormValues[string]): number => Number(str(v)) || 0;
const PAGE_SIZE = 20;
const includes = (haystack: string, needle: string) =>
  haystack.toLowerCase().includes(needle.trim().toLowerCase());

function useClientPage<T>(rows: T[], search: string) {
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [search]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  return {
    page: safePage,
    setPage,
    pageRows: rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
  };
}

interface ReferenceData {
  employees: Employee[];
  cycles: ReviewCycle[];
  employeeName: (id?: string) => string;
  cycleName: (id?: string) => string;
  reloadCycles: () => void;
}

function useReferenceData(orgId: string, t: T): ReferenceData {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [cycles, setCycles] = useState<ReviewCycle[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      listEmployees(orgId, {}, 1, 200),
      listCycles(orgId),
    ]).then(([empRes, cycleRes]) => {
      if (cancelled) return;
      if (empRes.status === "fulfilled") setEmployees(empRes.value.items);
      if (cycleRes.status === "fulfilled") setCycles(cycleRes.value);
    });
    return () => {
      cancelled = true;
    };
  }, [orgId, tick]);

  return {
    employees,
    cycles,
    employeeName: id => {
      const emp = employees.find(e => e.id === id);
      return emp ? `${emp.fullName} (${emp.code})` : t("Nhân viên", "Employee");
    },
    cycleName: id => {
      const cycle = cycles.find(c => c.id === id);
      return cycle
        ? `${cycle.name} (${cycle.period})`
        : t("Chu kỳ đánh giá", "Review cycle");
    },
    reloadCycles: () => setTick(v => v + 1),
  };
}

const employeeOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("— Chọn nhân viên —", "— Select employee —") },
  ...ref.employees.map(e => ({
    value: e.id,
    label: `${e.fullName} (${e.code})`,
  })),
];

const cycleOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("— Chọn chu kỳ —", "— Select cycle —") },
  ...ref.cycles.map(c => ({
    value: c.id,
    label: `${c.name} (${c.period})`,
  })),
];

function DetailModal({
  title,
  rows,
  onClose,
}: {
  title: string | null;
  rows: [string, React.ReactNode][];
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Modal isOpen={title !== null} toggle={onClose} centered>
      <ModalHeader toggle={onClose}>{title}</ModalHeader>
      <ModalBody>
        <dl className="row mb-0">
          {rows.map(([label, value]) => (
            <React.Fragment key={label}>
              <dt className="col-sm-5 text-muted fw-medium">{label}</dt>
              <dd className="col-sm-7">{value ?? "—"}</dd>
            </React.Fragment>
          ))}
        </dl>
      </ModalBody>
      <ModalFooter>
        <Button color="light" onClick={onClose}>
          {t("Đóng", "Close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

const ratingLabel = (t: T, rating?: PerformanceRating): string =>
  rating
    ? {
        outstanding: t("Xuất sắc", "Outstanding"),
        good: t("Tốt", "Good"),
        meets: t("Đạt yêu cầu", "Meets expectations"),
        "needs-improvement": t("Cần cải thiện", "Needs improvement"),
      }[rating]
    : "—";

const ratingColor = (rating?: PerformanceRating): CrudBadgeColor =>
  rating === "outstanding"
    ? "success"
    : rating === "good"
      ? "info"
      : rating === "meets"
        ? "primary"
        : "warning";

const reviewStatus = (
  t: T,
  status: PerformanceReview["status"]
): { label: string; color: CrudBadgeColor } =>
  ({
    draft: { label: t("Nháp", "Draft"), color: "warning" as const },
    "self-submitted": {
      label: t("Đã tự đánh giá", "Self-submitted"),
      color: "info" as const,
    },
    "manager-submitted": {
      label: t("Quản lý đã đánh giá", "Manager-submitted"),
      color: "primary" as const,
    },
    completed: { label: t("Hoàn tất", "Completed"), color: "success" as const },
  })[status];

// ── Review cycles ──────────────────────────────────────────────────────────
const CyclesView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = perfOrgId();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const cycleStatus = (
    status: ReviewCycle["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      draft: { label: t("Nháp", "Draft"), color: "warning" as const },
      open: { label: t("Đang mở", "Open"), color: "success" as const },
      closed: { label: t("Đã đóng", "Closed"), color: "secondary" as const },
    })[status];

  const filtered = useMemo(
    () => refData.cycles.filter(c => includes(`${c.name} ${c.period}`, search)),
    [refData.cycles, search]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const act = async (fn: () => Promise<ReviewCycle>, ok: string) => {
    try {
      await fn();
      notifySuccess(ok);
      refData.reloadCycles();
    } catch (e) {
      notifyError(e, t("Thao tác chu kỳ thất bại.", "Cycle action failed."));
    }
  };

  const fields: CrudField[] = [
    {
      name: "name",
      label: t("Tên chu kỳ", "Cycle name"),
      required: true,
      col: 8,
      placeholder: t("Đánh giá quý 1/2027…", "Q1 2027 review…"),
    },
    {
      name: "period",
      label: t("Kỳ đánh giá", "Period"),
      required: true,
      col: 4,
      placeholder: "2027-Q1",
    },
    {
      name: "startsAt",
      label: t("Ngày bắt đầu", "Start date"),
      type: "date",
      col: 6,
    },
    {
      name: "endsAt",
      label: t("Ngày kết thúc", "End date"),
      type: "date",
      col: 6,
      validate: (value, values) =>
        value && str(values.startsAt) && value < str(values.startsAt)
          ? t(
              "Ngày kết thúc không được trước ngày bắt đầu.",
              "End date must not be before start date."
            )
          : null,
    },
  ];

  return (
    <React.Fragment>
      <CrudDataTable
        title={t("Chu kỳ đánh giá hiệu suất", "Performance review cycles")}
        rows={pageRows}
        rowKey={c => c.id}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm chu kỳ…", "Search cycles…")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Tạo chu kỳ", "New cycle")}
        emptyTitle={t("Chưa có chu kỳ đánh giá nào", "No review cycles yet")}
        columns={[
          {
            key: "name",
            header: t("Tên chu kỳ", "Cycle"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          { key: "period", header: t("Kỳ", "Period"), render: c => c.period },
          {
            key: "range",
            header: t("Thời gian", "Dates"),
            render: c =>
              c.startsAt || c.endsAt
                ? `${fmtDate(c.startsAt)} — ${fmtDate(c.endsAt)}`
                : "—",
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: c => {
              const s = cycleStatus(c.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "actions",
            header: "",
            render: c => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Mở chu kỳ", "Open cycle"),
                    icon: "ri-play-circle-fill",
                    color: "success",
                    hidden: c.status !== "draft",
                    onClick: () =>
                      void act(
                        () => openCycle(orgId, c.id),
                        t("Đã mở chu kỳ đánh giá.", "Review cycle opened.")
                      ),
                  },
                  {
                    label: t("Đóng chu kỳ", "Close cycle"),
                    icon: "ri-stop-circle-fill",
                    hidden: c.status !== "open",
                    onClick: () =>
                      void act(
                        () => closeCycle(orgId, c.id),
                        t("Đã đóng chu kỳ đánh giá.", "Review cycle closed.")
                      ),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Tạo chu kỳ đánh giá", "New review cycle")}
        fields={fields}
        initialValues={{ name: "", period: "", startsAt: "", endsAt: "" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createCycle(orgId, {
            name: str(values.name),
            period: str(values.period),
            startsAt: toMs(str(values.startsAt)),
            endsAt: toMs(str(values.endsAt)),
          });
          notifySuccess(t("Đã tạo chu kỳ đánh giá.", "Review cycle created."));
          refData.reloadCycles();
        }}
      />
    </React.Fragment>
  );
};

// ── Goals / KPIs ───────────────────────────────────────────────────────────
const GoalsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = perfOrgId();
  const [items, setItems] = useState<PerformanceGoal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [cycleFilter, setCycleFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<PerformanceGoal | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(
        await listGoals(orgId, cycleFilter ? { cycleId: cycleFilter } : {})
      );
    } catch (e) {
      setError(
        errText(e, t("Không tải được mục tiêu.", "Could not load goals."))
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, cycleFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(g =>
        includes(
          `${g.title} ${refData.employeeName(g.employeeId)} ${refData.cycleName(g.cycleId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees, refData.cycles]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "cycleId",
      label: t("Chu kỳ đánh giá", "Review cycle"),
      type: "select",
      required: true,
      col: 6,
      options: cycleOptions(refData, t),
    },
    {
      name: "employeeId",
      label: t("Nhân viên", "Employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "title",
      label: t("Tên mục tiêu", "Goal title"),
      required: true,
      col: 8,
    },
    {
      name: "weight",
      label: t("Trọng số (%)", "Weight (%)"),
      type: "number",
      min: 0,
      max: 100,
      col: 4,
    },
    {
      name: "target",
      label: t("Chỉ tiêu đạt", "Target"),
      placeholder: t(
        "Ví dụ: doanh thu 500 triệu/tháng",
        "e.g. revenue 500M/month"
      ),
    },
    { name: "description", label: t("Mô tả", "Description"), type: "textarea" },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Mục tiêu cá nhân", "Individual goals")}
        rows={pageRows}
        rowKey={g => g.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm mục tiêu, nhân viên…",
          "Search goals, employees…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Thêm mục tiêu", "Add goal")}
        emptyTitle={t("Chưa có mục tiêu nào", "No goals yet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 220 }}
            value={cycleFilter}
            onChange={e => setCycleFilter(e.target.value)}
          >
            <option value="">{t("Mọi chu kỳ", "All cycles")}</option>
            {refData.cycles.map(c => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.period})
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "title",
            header: t("Mục tiêu", "Goal"),
            render: g => (
              <div>
                <div className="fw-medium">{g.title}</div>
                {g.target && <div className="text-muted fs-12">{g.target}</div>}
              </div>
            ),
          },
          {
            key: "employee",
            header: t("Nhân viên", "Employee"),
            render: g => refData.employeeName(g.employeeId),
          },
          {
            key: "cycle",
            header: t("Chu kỳ", "Cycle"),
            render: g => refData.cycleName(g.cycleId),
          },
          {
            key: "weight",
            header: t("Trọng số", "Weight"),
            render: g => (
              <div style={{ minWidth: 110 }}>
                <div className="fs-12 text-muted">{g.weight}%</div>
                <Progress
                  value={Math.min(g.weight, 100)}
                  style={{ height: 6 }}
                />
              </div>
            ),
          },
          {
            key: "actions",
            header: "",
            render: g => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(g),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Thêm mục tiêu cá nhân", "Add individual goal")}
        fields={fields}
        initialValues={{
          cycleId: cycleFilter,
          employeeId: "",
          title: "",
          weight: "",
          target: "",
          description: "",
        }}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createGoal(orgId, {
            cycleId: str(values.cycleId),
            employeeId: str(values.employeeId),
            title: str(values.title),
            weight: str(values.weight) ? num(values.weight) : undefined,
            target: str(values.target) || undefined,
            description: str(values.description) || undefined,
          });
          notifySuccess(t("Đã thêm mục tiêu.", "Goal added."));
          void load();
        }}
      />
      <DetailModal
        title={detail ? detail.title : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [
                  t("Nhân viên", "Employee"),
                  refData.employeeName(detail.employeeId),
                ],
                [t("Chu kỳ", "Cycle"), refData.cycleName(detail.cycleId)],
                [t("Trọng số", "Weight"), `${detail.weight}%`],
                [t("Chỉ tiêu đạt", "Target"), detail.target ?? "—"],
                [t("Mô tả", "Description"), detail.description ?? "—"],
                [t("Cập nhật lúc", "Updated"), fmtTime(detail.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Reviews ────────────────────────────────────────────────────────────────
type AssessmentKind = "self" | "manager";

const ReviewsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = perfOrgId();
  const [items, setItems] = useState<PerformanceReview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<PerformanceReview | null>(null);
  const [assessing, setAssessing] = useState<{
    review: PerformanceReview;
    kind: AssessmentKind;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listReviews(orgId, {}, 1, 200);
      setItems(result.items);
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được phiếu đánh giá.", "Could not load reviews.")
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(
        r =>
          (!statusFilter || r.status === statusFilter) &&
          includes(
            `${refData.employeeName(r.employeeId)} ${refData.cycleName(r.cycleId)} ${ratingLabel(t, r.rating)}`,
            search
          )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, statusFilter, refData.employees, refData.cycles]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const complete = async (review: PerformanceReview) => {
    try {
      const done = await completeReview(orgId, review.id);
      notifySuccess(
        t(
          `Đã hoàn tất đánh giá — điểm cuối ${done.finalScore ?? "—"} (${ratingLabel(t, done.rating)}).`,
          `Review completed — final score ${done.finalScore ?? "—"} (${ratingLabel(t, done.rating)}).`
        )
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("Không hoàn tất được đánh giá.", "Could not complete the review.")
      );
    }
  };

  const createFields: CrudField[] = [
    {
      name: "cycleId",
      label: t("Chu kỳ đánh giá", "Review cycle"),
      type: "select",
      required: true,
      col: 6,
      options: cycleOptions(refData, t),
    },
    {
      name: "employeeId",
      label: t("Nhân viên được đánh giá", "Employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "reviewerId",
      label: t("Người đánh giá (quản lý)", "Reviewer (manager)"),
      type: "select",
      options: [
        { value: "", label: t("— Chưa gán —", "— Unassigned —") },
        ...refData.employees.map(e => ({
          value: e.id,
          label: `${e.fullName} (${e.code})`,
        })),
      ],
    },
  ];

  const assessmentFields: CrudField[] = [
    {
      name: "score",
      label: t("Điểm đánh giá (0–100)", "Score (0–100)"),
      type: "number",
      required: true,
      min: 0,
      max: 100,
      col: 6,
    },
    {
      name: "comment",
      label: t("Nhận xét", "Comment"),
      type: "textarea",
    },
  ];

  const scoreCell = (score?: number) =>
    score === undefined ? (
      "—"
    ) : (
      <div style={{ minWidth: 90 }}>
        <div className="fs-12 text-muted">{score}/100</div>
        <Progress
          value={Math.max(0, Math.min(score, 100))}
          color={score >= 80 ? "success" : score >= 60 ? "info" : "warning"}
          style={{ height: 6 }}
        />
      </div>
    );

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Phiếu đánh giá hiệu suất", "Performance reviews")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm theo nhân viên, chu kỳ…",
          "Search employee, cycle…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Tạo phiếu đánh giá", "New review")}
        emptyTitle={t("Chưa có phiếu đánh giá nào", "No reviews yet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 210 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">{t("Mọi trạng thái", "All statuses")}</option>
            <option value="draft">{t("Nháp", "Draft")}</option>
            <option value="self-submitted">
              {t("Đã tự đánh giá", "Self-submitted")}
            </option>
            <option value="manager-submitted">
              {t("Quản lý đã đánh giá", "Manager-submitted")}
            </option>
            <option value="completed">{t("Hoàn tất", "Completed")}</option>
          </Input>
        }
        columns={[
          {
            key: "employee",
            header: t("Nhân viên", "Employee"),
            render: r => (
              <div>
                <div className="fw-medium">
                  {refData.employeeName(r.employeeId)}
                </div>
                <div className="text-muted fs-12">
                  {refData.cycleName(r.cycleId)}
                </div>
              </div>
            ),
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: r => {
              const s = reviewStatus(t, r.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "self",
            header: t("Điểm tự đánh giá", "Self score"),
            render: r => scoreCell(r.selfScore),
          },
          {
            key: "manager",
            header: t("Điểm quản lý", "Manager score"),
            render: r => scoreCell(r.managerScore),
          },
          {
            key: "final",
            header: t("Điểm cuối / Xếp loại", "Final / Rating"),
            render: r =>
              r.finalScore === undefined ? (
                "—"
              ) : (
                <div className="d-flex align-items-center gap-2">
                  <strong>{r.finalScore}</strong>
                  <StatusBadge color={ratingColor(r.rating)}>
                    {ratingLabel(t, r.rating)}
                  </StatusBadge>
                </div>
              ),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(r),
                  },
                  {
                    label: t("Nộp tự đánh giá", "Submit self-assessment"),
                    icon: "ri-user-star-fill",
                    hidden: !(
                      r.status === "draft" || r.status === "self-submitted"
                    ),
                    onClick: () => setAssessing({ review: r, kind: "self" }),
                  },
                  {
                    label: t(
                      "Nộp đánh giá của quản lý",
                      "Submit manager review"
                    ),
                    icon: "ri-team-fill",
                    hidden: !(
                      r.status === "self-submitted" ||
                      r.status === "manager-submitted"
                    ),
                    onClick: () => setAssessing({ review: r, kind: "manager" }),
                  },
                  {
                    label: t("Hoàn tất & tính điểm cuối", "Complete & score"),
                    icon: "ri-checkbox-circle-fill",
                    color: "success",
                    hidden: r.status === "completed",
                    onClick: () => void complete(r),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Tạo phiếu đánh giá", "New performance review")}
        fields={createFields}
        initialValues={{ cycleId: "", employeeId: "", reviewerId: "" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createReview(orgId, {
            cycleId: str(values.cycleId),
            employeeId: str(values.employeeId),
            reviewerId: str(values.reviewerId) || undefined,
          });
          notifySuccess(t("Đã tạo phiếu đánh giá.", "Review created."));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={assessing !== null}
        title={
          assessing
            ? assessing.kind === "self"
              ? t(
                  `Tự đánh giá — ${refData.employeeName(assessing.review.employeeId)}`,
                  `Self-assessment — ${refData.employeeName(assessing.review.employeeId)}`
                )
              : t(
                  `Đánh giá của quản lý — ${refData.employeeName(assessing.review.employeeId)}`,
                  `Manager review — ${refData.employeeName(assessing.review.employeeId)}`
                )
            : ""
        }
        fields={assessmentFields}
        initialValues={{ score: "", comment: "" }}
        submitLabel={t("Nộp đánh giá", "Submit")}
        onClose={() => setAssessing(null)}
        onSubmit={async values => {
          if (!assessing) return;
          const body = {
            score: num(values.score),
            comment: str(values.comment) || undefined,
          };
          if (assessing.kind === "self") {
            await submitSelfAssessment(orgId, assessing.review.id, body);
            notifySuccess(
              t("Đã nộp tự đánh giá.", "Self-assessment submitted.")
            );
          } else {
            await submitManagerReview(orgId, assessing.review.id, body);
            notifySuccess(
              t("Đã nộp đánh giá của quản lý.", "Manager review submitted.")
            );
          }
          void load();
        }}
      />
      <DetailModal
        title={detail ? refData.employeeName(detail.employeeId) : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("Chu kỳ", "Cycle"), refData.cycleName(detail.cycleId)],
                [
                  t("Người đánh giá", "Reviewer"),
                  detail.reviewerId
                    ? refData.employeeName(detail.reviewerId)
                    : t("Chưa gán", "Unassigned"),
                ],
                [
                  t("Trạng thái", "Status"),
                  reviewStatus(t, detail.status).label,
                ],
                [t("Điểm tự đánh giá", "Self score"), detail.selfScore ?? "—"],
                [
                  t("Nhận xét tự đánh giá", "Self comment"),
                  detail.selfComment ?? "—",
                ],
                [
                  t("Điểm quản lý", "Manager score"),
                  detail.managerScore ?? "—",
                ],
                [
                  t("Nhận xét quản lý", "Manager comment"),
                  detail.managerComment ?? "—",
                ],
                [t("Điểm cuối", "Final score"), detail.finalScore ?? "—"],
                [t("Xếp loại", "Rating"), ratingLabel(t, detail.rating)],
                [
                  t("Hoàn tất lúc", "Completed"),
                  detail.completedAt ? fmtTime(detail.completedAt) : "—",
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Employee review history ────────────────────────────────────────────────
const EmployeesHistoryView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = perfOrgId();
  const [employeeId, setEmployeeId] = useState("");
  const [history, setHistory] = useState<PerformanceReview[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (id: string) => {
    setEmployeeId(id);
    setHistory(null);
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setHistory(await getEmployeeHistory(orgId, id));
    } catch (e) {
      setError(
        errText(
          e,
          t(
            "Không tải được lịch sử đánh giá.",
            "Could not load review history."
          )
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const filtered = useMemo(
    () =>
      (history ?? []).filter(r =>
        includes(
          `${refData.cycleName(r.cycleId)} ${ratingLabel(t, r.rating)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history, search, refData.cycles]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t(
          "Lịch sử đánh giá theo nhân viên",
          "Review history by employee"
        )}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm theo chu kỳ, xếp loại…",
          "Search cycle, rating…"
        )}
        emptyTitle={
          employeeId
            ? t(
                "Nhân viên chưa có phiếu đánh giá nào",
                "This employee has no reviews yet"
              )
            : t(
                "Chọn nhân viên để xem lịch sử",
                "Select an employee to view history"
              )
        }
        toolbar={
          <Input
            type="select"
            style={{ width: 240 }}
            value={employeeId}
            onChange={e => void run(e.target.value)}
          >
            {employeeOptions(refData, t).map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "cycle",
            header: t("Chu kỳ", "Cycle"),
            render: r => refData.cycleName(r.cycleId),
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: r => {
              const s = reviewStatus(t, r.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "final",
            header: t("Điểm cuối", "Final score"),
            render: r => r.finalScore ?? "—",
          },
          {
            key: "rating",
            header: t("Xếp loại", "Rating"),
            render: r =>
              r.rating ? (
                <StatusBadge color={ratingColor(r.rating)}>
                  {ratingLabel(t, r.rating)}
                </StatusBadge>
              ) : (
                "—"
              ),
          },
          {
            key: "comment",
            header: t("Nhận xét quản lý", "Manager comment"),
            render: r => r.managerComment ?? "—",
          },
          {
            key: "completed",
            header: t("Hoàn tất lúc", "Completed"),
            render: r => (r.completedAt ? fmtTime(r.completedAt) : "—"),
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Commission rules (settings) ────────────────────────────────────────────
const CommissionRulesView = () => {
  const t = useT();
  const orgId = perfOrgId();
  const [items, setItems] = useState<CommissionRule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CommissionRule | null>(null);
  const [deleting, setDeleting] = useState<CommissionRule | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await listCommissionRules(orgId));
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được luật hoa hồng.", "Could not load commission rules.")
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => items.filter(r => includes(r.name, search)),
    [items, search]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "name",
      label: t("Tên luật hoa hồng", "Rule name"),
      required: true,
      col: 8,
    },
    {
      name: "ratePercent",
      label: t("Tỉ lệ hoa hồng (%)", "Commission rate (%)"),
      type: "number",
      required: true,
      min: 0,
      max: 100,
      step: "0.1",
      col: 4,
    },
    {
      name: "minOrderTotal",
      label: t(
        "Giá trị đơn tối thiểu (VNĐ, tuỳ chọn)",
        "Minimum order total (VND, optional)"
      ),
      type: "number",
      min: 0,
      col: 6,
    },
    ...(editing
      ? [
          {
            name: "active",
            label: t("Đang áp dụng", "Active"),
            type: "checkbox" as const,
            col: 6,
          },
        ]
      : []),
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Luật hoa hồng bán hàng", "Sales commission rules")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm luật hoa hồng…", "Search rules…")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("Thêm luật hoa hồng", "Add rule")}
        emptyTitle={t("Chưa có luật hoa hồng nào", "No commission rules yet")}
        columns={[
          {
            key: "name",
            header: t("Tên luật", "Rule"),
            render: r => <span className="fw-medium">{r.name}</span>,
          },
          {
            key: "rate",
            header: t("Tỉ lệ", "Rate"),
            render: r => `${r.ratePercent}%`,
          },
          {
            key: "scope",
            header: t("Phạm vi áp dụng", "Scope"),
            render: r =>
              r.categoryId
                ? t("Theo danh mục sản phẩm", "By product category")
                : t("Mọi sản phẩm", "All products"),
          },
          {
            key: "min",
            header: t("Đơn tối thiểu", "Minimum order"),
            render: r => (r.minOrderTotal ? fmtVnd(r.minOrderTotal) : "—"),
          },
          {
            key: "active",
            header: t("Trạng thái", "Status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active
                  ? t("Đang áp dụng", "Active")
                  : t("Đã tắt", "Inactive")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: r => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Chỉnh sửa", "Edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: r.active
                      ? t("Tắt luật", "Deactivate")
                      : t("Bật luật", "Activate"),
                    icon: r.active
                      ? "ri-pause-circle-fill"
                      : "ri-play-circle-fill",
                    onClick: () =>
                      void updateCommissionRule(orgId, r.id, {
                        active: !r.active,
                      })
                        .then(() => {
                          notifySuccess(
                            t(
                              "Đã cập nhật luật hoa hồng.",
                              "Commission rule updated."
                            )
                          );
                          void load();
                        })
                        .catch(e =>
                          notifyError(
                            e,
                            t(
                              "Không cập nhật được luật hoa hồng.",
                              "Could not update the rule."
                            )
                          )
                        ),
                  },
                  {
                    label: t("Xóa luật", "Delete rule"),
                    icon: "ri-delete-bin-fill",
                    color: "danger",
                    onClick: () => setDeleting(r),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? t("Chỉnh sửa luật hoa hồng", "Edit commission rule")
            : t("Thêm luật hoa hồng", "Add commission rule")
        }
        fields={fields}
        initialValues={{
          name: editing?.name ?? "",
          ratePercent: editing ? String(editing.ratePercent) : "",
          minOrderTotal: editing?.minOrderTotal
            ? String(editing.minOrderTotal)
            : "",
          active: editing?.active ?? true,
        }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            name: str(values.name),
            ratePercent: num(values.ratePercent),
            minOrderTotal: str(values.minOrderTotal)
              ? num(values.minOrderTotal)
              : undefined,
          };
          if (editing) {
            await updateCommissionRule(orgId, editing.id, {
              ...body,
              active: values.active === true,
            });
            notifySuccess(
              t("Đã cập nhật luật hoa hồng.", "Commission rule updated.")
            );
          } else {
            await createCommissionRule(orgId, body);
            notifySuccess(
              t("Đã tạo luật hoa hồng.", "Commission rule created.")
            );
          }
          void load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("Xóa luật hoa hồng?", "Delete commission rule?")}
        message={
          deleting
            ? t(
                `Luật “${deleting.name}” sẽ bị xóa. Hoa hồng đã phát sinh không bị ảnh hưởng.`,
                `Rule “${deleting.name}” will be deleted. Accrued commission is unaffected.`
              )
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteCommissionRule(orgId, deleting.id);
          notifySuccess(t("Đã xóa luật hoa hồng.", "Commission rule deleted."));
          void load();
        }}
      />
    </React.Fragment>
  );
};

// ── Commission accruals (logs) ─────────────────────────────────────────────
const CommissionAccrualsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = perfOrgId();
  const [items, setItems] = useState<CommissionAccrual[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listCommissionAccruals(
        orgId,
        {
          status: (statusFilter || undefined) as
            | CommissionAccrual["status"]
            | undefined,
        },
        1,
        200
      );
      setItems(result.items);
    } catch (e) {
      setError(
        errText(
          e,
          t(
            "Không tải được hoa hồng phát sinh.",
            "Could not load commission accruals."
          )
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, statusFilter, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      items.filter(a =>
        includes(`${refData.employeeName(a.salespersonId)} ${a.period}`, search)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);
  const pendingTotal = items
    .filter(a => a.status === "accrued")
    .reduce((sum, a) => sum + a.amount, 0);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Col md={4}>
          <Card className="h-100">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                {t("Hoa hồng chờ vào lương", "Commission pending payroll")}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2">
                {fmtVnd(pendingTotal)}
              </h4>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <CrudDataTable
        title={t("Hoa hồng phát sinh", "Commission accruals")}
        rows={pageRows}
        rowKey={a => a.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm theo nhân viên bán, kỳ…",
          "Search salesperson, period…"
        )}
        emptyTitle={t(
          "Chưa có hoa hồng phát sinh nào",
          "No commission accruals yet"
        )}
        toolbar={
          <Input
            type="select"
            style={{ width: 220 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">{t("Mọi trạng thái", "All statuses")}</option>
            <option value="accrued">
              {t("Chờ vào lương", "Pending payroll")}
            </option>
            <option value="included-in-payroll">
              {t("Đã vào kỳ lương", "Included in payroll")}
            </option>
          </Input>
        }
        columns={[
          {
            key: "salesperson",
            header: t("Nhân viên bán hàng", "Salesperson"),
            render: a => refData.employeeName(a.salespersonId),
          },
          { key: "period", header: t("Kỳ", "Period"), render: a => a.period },
          {
            key: "orderTotal",
            header: t("Giá trị đơn hàng", "Order total"),
            render: a => fmtVnd(a.orderTotal),
          },
          {
            key: "rate",
            header: t("Tỉ lệ", "Rate"),
            render: a => `${a.ratePercent}%`,
          },
          {
            key: "amount",
            header: t("Hoa hồng", "Commission"),
            render: a => <strong>{fmtVnd(a.amount)}</strong>,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: a => (
              <StatusBadge
                color={a.status === "accrued" ? "warning" : "success"}
              >
                {a.status === "accrued"
                  ? t("Chờ vào lương", "Pending payroll")
                  : t("Đã vào kỳ lương", "Included in payroll")}
              </StatusBadge>
            ),
          },
          {
            key: "created",
            header: t("Phát sinh lúc", "Accrued"),
            render: a => fmtTime(a.createdAt),
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Sales KPI per salesperson ──────────────────────────────────────────────
const SalespeopleView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = perfOrgId();
  const [employeeId, setEmployeeId] = useState("");
  const [period, setPeriod] = useState("");
  const [kpi, setKpi] = useState<SalesKpi | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (id: string, periodValue: string) => {
    setEmployeeId(id);
    setPeriod(periodValue);
    setKpi(null);
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setKpi(await getSalesKpi(orgId, id, periodValue || undefined));
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được KPI bán hàng.", "Could not load sales KPI.")
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const cards: [string, string, string][] = kpi
    ? [
        [
          t("Số đơn hàng", "Orders"),
          kpi.orderCount.toLocaleString("vi-VN"),
          "ri-shopping-bag-line",
        ],
        [
          t("Doanh số", "Gross sales"),
          fmtVnd(kpi.grossSales),
          "ri-money-dollar-circle-line",
        ],
        [
          t("Tổng hoa hồng", "Total commission"),
          fmtVnd(kpi.commissionTotal),
          "ri-hand-coin-line",
        ],
        [
          t("Hoa hồng chờ vào lương", "Pending commission"),
          fmtVnd(kpi.commissionPending),
          "ri-time-line",
        ],
        [
          t("Hoa hồng đã vào lương", "Commission in payroll"),
          fmtVnd(kpi.commissionIncluded),
          "ri-checkbox-circle-line",
        ],
      ]
    : [];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Card>
        <CardBody>
          <h5 className="card-title mb-3">
            {t("KPI nhân viên bán hàng", "Salesperson KPI")}
          </h5>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <Input
                type="select"
                value={employeeId}
                aria-label={t("Nhân viên bán hàng", "Salesperson")}
                onChange={e => void run(e.target.value, period)}
              >
                {employeeOptions(refData, t).map(o => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Input>
            </Col>
            <Col md={3}>
              <Input
                type="month"
                value={period}
                aria-label={t("Kỳ (tuỳ chọn)", "Period (optional)")}
                onChange={e => void run(employeeId, e.target.value)}
              />
            </Col>
          </Row>
          {loading && (
            <p className="text-muted mb-0">
              {t("Đang tải KPI…", "Loading KPI…")}
            </p>
          )}
          {!loading && !kpi && (
            <p className="text-muted mb-0">
              {t(
                "Chọn nhân viên bán hàng để xem doanh số và hoa hồng.",
                "Select a salesperson to see sales and commission."
              )}
            </p>
          )}
          {kpi && (
            <Row className="g-3">
              {cards.map(([label, value, icon]) => (
                <Col key={label} xl={2} md={4} sm={6}>
                  <Card className="h-100 mb-0">
                    <CardBody>
                      <div className="d-flex align-items-center">
                        <div className="flex-grow-1">
                          <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                            {label}
                          </p>
                          <h4 className="fs-20 fw-semibold mb-0 mt-2">
                            {value}
                          </h4>
                        </div>
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title rounded fs-3 bg-primary-subtle">
                            <i className={`text-primary ${icon}`}></i>
                          </span>
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                </Col>
              ))}
            </Row>
          )}
        </CardBody>
      </Card>
    </React.Fragment>
  );
};

const PerformanceSection = ({ section }: { section: string }) => {
  const t = useT();
  const orgId = perfOrgId();
  const refData = useReferenceData(orgId, t);
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb
            title={t("Hiệu suất & hoa hồng", "Performance & commission")}
            pageTitle={t("Con người & Vận hành", "People & Operations")}
          />
          <CrudToastContainer />
          <PerformanceDashboard />
          {section === "cycles" && <CyclesView refData={refData} />}
          {section === "goals" && <GoalsView refData={refData} />}
          {section === "reviews" && <ReviewsView refData={refData} />}
          {section === "employees" && (
            <EmployeesHistoryView refData={refData} />
          )}
          {section === "commission-rules" && <CommissionRulesView />}
          {section === "commission-accruals" && (
            <CommissionAccrualsView refData={refData} />
          )}
          {section === "salespeople" && <SalespeopleView refData={refData} />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default PerformanceSection;
