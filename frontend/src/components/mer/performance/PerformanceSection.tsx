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
import i18n from "@/components/Common/data/i18n";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { matchesSearch } from "@/lib/mer/text";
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


type T = (key: string) => string;

const fmtLocale = (): string =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";

const fmtDate = (ms?: number) =>
  ms ? new Date(ms).toLocaleDateString(fmtLocale()) : "—";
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
  matchesSearch(needle, haystack);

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
      return emp ? `${emp.fullName} (${emp.code})` : t("mer.performance.employee");
    },
    cycleName: id => {
      const cycle = cycles.find(c => c.id === id);
      return cycle
        ? `${cycle.name} (${cycle.period})`
        : t("mer.performance.reviewCycle");
    },
    reloadCycles: () => setTick(v => v + 1),
  };
}

const employeeOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("mer.performance.selectEmployee") },
  ...ref.employees.map(e => ({
    value: e.id,
    label: `${e.fullName} (${e.code})`,
  })),
];

const cycleOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("mer.performance.selectCycle") },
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
  const { t } = useTranslation();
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
          {t("mer.performance.close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

const ratingLabel = (t: T, rating?: PerformanceRating): string =>
  rating
    ? {
        outstanding: t("mer.performance.outstanding"),
        good: t("mer.performance.good"),
        meets: t("mer.performance.meetsExpectations"),
        "needs-improvement": t("mer.performance.needsImprovement"),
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
    draft: { label: t("mer.performance.draft"), color: "warning" as const },
    "self-submitted": {
      label: t("mer.performance.selfSubmitted"),
      color: "info" as const,
    },
    "manager-submitted": {
      label: t("mer.performance.managerSubmitted"),
      color: "primary" as const,
    },
    completed: { label: t("mer.performance.completed2"), color: "success" as const },
  })[status];

// ── Review cycles ──────────────────────────────────────────────────────────
const CyclesView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
  const orgId = perfOrgId();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const cycleStatus = (
    status: ReviewCycle["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      draft: { label: t("mer.performance.draft"), color: "warning" as const },
      open: { label: t("mer.performance.open"), color: "success" as const },
      closed: { label: t("mer.performance.closed"), color: "secondary" as const },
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
      notifyError(e, t("mer.performance.cycleActionFailed"));
    }
  };

  const fields: CrudField[] = [
    {
      name: "name",
      label: t("mer.performance.cycleName"),
      required: true,
      col: 8,
      placeholder: t("mer.performance.q12027Review"),
    },
    {
      name: "period",
      label: t("mer.performance.period"),
      required: true,
      col: 4,
      placeholder: "2027-Q1",
    },
    {
      name: "startsAt",
      label: t("mer.performance.startDate"),
      type: "date",
      col: 6,
    },
    {
      name: "endsAt",
      label: t("mer.performance.endDate"),
      type: "date",
      col: 6,
      validate: (value, values) =>
        value && str(values.startsAt) && value < str(values.startsAt)
          ? t("mer.performance.endDateMustNotBeBeforeStartDate")
          : null,
    },
  ];

  return (
    <React.Fragment>
      <CrudDataTable
        title={t("mer.performance.performanceReviewCycles")}
        rows={pageRows}
        rowKey={c => c.id}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.performance.searchCycles")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.performance.newCycle")}
        emptyTitle={t("mer.performance.noReviewCyclesYet")}
        columns={[
          {
            key: "name",
            header: t("mer.performance.cycle"),
            render: c => <span className="fw-medium">{c.name}</span>,
          },
          { key: "period", header: t("mer.performance.period2"), render: c => c.period },
          {
            key: "range",
            header: t("mer.performance.dates"),
            render: c =>
              c.startsAt || c.endsAt
                ? `${fmtDate(c.startsAt)} — ${fmtDate(c.endsAt)}`
                : "—",
          },
          {
            key: "status",
            header: t("mer.performance.status"),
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
                    label: t("mer.performance.openCycle"),
                    icon: "ri-play-circle-fill",
                    color: "success",
                    hidden: c.status !== "draft",
                    onClick: () =>
                      void act(
                        () => openCycle(orgId, c.id),
                        t("mer.performance.reviewCycleOpened")
                      ),
                  },
                  {
                    label: t("mer.performance.closeCycle"),
                    icon: "ri-stop-circle-fill",
                    hidden: c.status !== "open",
                    onClick: () =>
                      void act(
                        () => closeCycle(orgId, c.id),
                        t("mer.performance.reviewCycleClosed")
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
        title={t("mer.performance.newReviewCycle")}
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
          notifySuccess(t("mer.performance.reviewCycleCreated"));
          refData.reloadCycles();
        }}
      />
    </React.Fragment>
  );
};

// ── Goals / KPIs ───────────────────────────────────────────────────────────
const GoalsView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
        errText(e, t("mer.performance.couldNotLoadGoals"))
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
      label: t("mer.performance.reviewCycle"),
      type: "select",
      required: true,
      col: 6,
      options: cycleOptions(refData, t),
    },
    {
      name: "employeeId",
      label: t("mer.performance.employee"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "title",
      label: t("mer.performance.goalTitle"),
      required: true,
      col: 8,
    },
    {
      name: "weight",
      label: t("mer.performance.weight"),
      type: "number",
      min: 0,
      max: 100,
      col: 4,
    },
    {
      name: "target",
      label: t("mer.performance.target"),
      placeholder: t("mer.performance.eGRevenue500MMonth"),
    },
    { name: "description", label: t("mer.performance.description"), type: "textarea" },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.performance.individualGoals")}
        rows={pageRows}
        rowKey={g => g.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.performance.searchGoalsEmployees")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.performance.addGoal")}
        emptyTitle={t("mer.performance.noGoalsYet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 220 }}
            value={cycleFilter}
            onChange={e => setCycleFilter(e.target.value)}
          >
            <option value="">{t("mer.performance.allCycles")}</option>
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
            header: t("mer.performance.goal"),
            render: g => (
              <div>
                <div className="fw-medium">{g.title}</div>
                {g.target && <div className="text-muted fs-12">{g.target}</div>}
              </div>
            ),
          },
          {
            key: "employee",
            header: t("mer.performance.employee"),
            render: g => refData.employeeName(g.employeeId),
          },
          {
            key: "cycle",
            header: t("mer.performance.cycle2"),
            render: g => refData.cycleName(g.cycleId),
          },
          {
            key: "weight",
            header: t("mer.performance.weight2"),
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
                    label: t("mer.performance.viewDetails"),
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
        title={t("mer.performance.addIndividualGoal")}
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
          notifySuccess(t("mer.performance.goalAdded"));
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
                  t("mer.performance.employee"),
                  refData.employeeName(detail.employeeId),
                ],
                [t("mer.performance.cycle2"), refData.cycleName(detail.cycleId)],
                [t("mer.performance.weight2"), `${detail.weight}%`],
                [t("mer.performance.target"), detail.target ?? "—"],
                [t("mer.performance.description"), detail.description ?? "—"],
                [t("mer.performance.updated"), fmtTime(detail.updatedAt)],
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
  const { t } = useTranslation();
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
          t("mer.performance.couldNotLoadReviews")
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
        t("mer.performance.reviewCompletedFinalScore", { v0: done.finalScore ?? "—", v1: ratingLabel(t, done.rating) })
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("mer.performance.couldNotCompleteTheReview")
      );
    }
  };

  const createFields: CrudField[] = [
    {
      name: "cycleId",
      label: t("mer.performance.reviewCycle"),
      type: "select",
      required: true,
      col: 6,
      options: cycleOptions(refData, t),
    },
    {
      name: "employeeId",
      label: t("mer.performance.employee2"),
      type: "select",
      required: true,
      col: 6,
      options: employeeOptions(refData, t),
    },
    {
      name: "reviewerId",
      label: t("mer.performance.reviewerManager"),
      type: "select",
      options: [
        { value: "", label: t("mer.performance.unassigned") },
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
      label: t("mer.performance.score0100"),
      type: "number",
      required: true,
      min: 0,
      max: 100,
      col: 6,
    },
    {
      name: "comment",
      label: t("mer.performance.comment"),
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
        title={t("mer.performance.performanceReviews")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.performance.searchEmployeeCycle")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.performance.newReview")}
        emptyTitle={t("mer.performance.noReviewsYet2")}
        onRowClick={setDetail}
        toolbar={
          <Input
            type="select"
            style={{ width: 210 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">{t("mer.performance.allStatuses")}</option>
            <option value="draft">{t("mer.performance.draft")}</option>
            <option value="self-submitted">
              {t("mer.performance.selfSubmitted")}
            </option>
            <option value="manager-submitted">
              {t("mer.performance.managerSubmitted")}
            </option>
            <option value="completed">{t("mer.performance.completed2")}</option>
          </Input>
        }
        columns={[
          {
            key: "employee",
            header: t("mer.performance.employee"),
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
            header: t("mer.performance.status"),
            render: r => {
              const s = reviewStatus(t, r.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "self",
            header: t("mer.performance.selfScore"),
            render: r => scoreCell(r.selfScore),
          },
          {
            key: "manager",
            header: t("mer.performance.managerScore"),
            render: r => scoreCell(r.managerScore),
          },
          {
            key: "final",
            header: t("mer.performance.finalRating"),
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
                    label: t("mer.performance.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(r),
                  },
                  {
                    label: t("mer.performance.submitSelfAssessment"),
                    icon: "ri-user-star-fill",
                    hidden: !(
                      r.status === "draft" || r.status === "self-submitted"
                    ),
                    onClick: () => setAssessing({ review: r, kind: "self" }),
                  },
                  {
                    label: t("mer.performance.submitManagerReview"),
                    icon: "ri-team-fill",
                    hidden: !(
                      r.status === "self-submitted" ||
                      r.status === "manager-submitted"
                    ),
                    onClick: () => setAssessing({ review: r, kind: "manager" }),
                  },
                  {
                    label: t("mer.performance.completeScore"),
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
        title={t("mer.performance.newPerformanceReview")}
        fields={createFields}
        initialValues={{ cycleId: "", employeeId: "", reviewerId: "" }}
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createReview(orgId, {
            cycleId: str(values.cycleId),
            employeeId: str(values.employeeId),
            reviewerId: str(values.reviewerId) || undefined,
          });
          notifySuccess(t("mer.performance.reviewCreated"));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={assessing !== null}
        title={
          assessing
            ? assessing.kind === "self"
              ? t("mer.performance.selfAssessment", { v0: refData.employeeName(assessing.review.employeeId) })
              : t("mer.performance.managerReview", { v0: refData.employeeName(assessing.review.employeeId) })
            : ""
        }
        fields={assessmentFields}
        initialValues={{ score: "", comment: "" }}
        submitLabel={t("mer.performance.submit")}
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
              t("mer.performance.selfAssessmentSubmitted")
            );
          } else {
            await submitManagerReview(orgId, assessing.review.id, body);
            notifySuccess(
              t("mer.performance.managerReviewSubmitted")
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
                [t("mer.performance.cycle2"), refData.cycleName(detail.cycleId)],
                [
                  t("mer.performance.reviewer"),
                  detail.reviewerId
                    ? refData.employeeName(detail.reviewerId)
                    : t("mer.performance.unassigned2"),
                ],
                [
                  t("mer.performance.status"),
                  reviewStatus(t, detail.status).label,
                ],
                [t("mer.performance.selfScore"), detail.selfScore ?? "—"],
                [
                  t("mer.performance.selfComment"),
                  detail.selfComment ?? "—",
                ],
                [
                  t("mer.performance.managerScore"),
                  detail.managerScore ?? "—",
                ],
                [
                  t("mer.performance.managerComment"),
                  detail.managerComment ?? "—",
                ],
                [t("mer.performance.finalScore"), detail.finalScore ?? "—"],
                [t("mer.performance.rating"), ratingLabel(t, detail.rating)],
                [
                  t("mer.performance.completed3"),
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
  const { t } = useTranslation();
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
          t("mer.performance.couldNotLoadReviewHistory")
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
        title={t("mer.performance.reviewHistoryByEmployee")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.performance.searchCycleRating")}
        emptyTitle={
          employeeId
            ? t("mer.performance.thisEmployeeHasNoReviewsYet")
            : t("mer.performance.selectAnEmployeeToViewHistory")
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
            header: t("mer.performance.cycle2"),
            render: r => refData.cycleName(r.cycleId),
          },
          {
            key: "status",
            header: t("mer.performance.status"),
            render: r => {
              const s = reviewStatus(t, r.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "final",
            header: t("mer.performance.finalScore"),
            render: r => r.finalScore ?? "—",
          },
          {
            key: "rating",
            header: t("mer.performance.rating"),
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
            header: t("mer.performance.managerComment"),
            render: r => r.managerComment ?? "—",
          },
          {
            key: "completed",
            header: t("mer.performance.completed3"),
            render: r => (r.completedAt ? fmtTime(r.completedAt) : "—"),
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Commission rules (settings) ────────────────────────────────────────────
const CommissionRulesView = () => {
  const { t } = useTranslation();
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
          t("mer.performance.couldNotLoadCommissionRules")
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
      label: t("mer.performance.ruleName"),
      required: true,
      col: 8,
    },
    {
      name: "ratePercent",
      label: t("mer.performance.commissionRate"),
      type: "number",
      required: true,
      min: 0,
      max: 100,
      step: "0.1",
      col: 4,
    },
    {
      name: "minOrderTotal",
      label: t("mer.performance.minimumOrderTotalVNDOptional"),
      type: "number",
      min: 0,
      col: 6,
    },
    ...(editing
      ? [
          {
            name: "active",
            label: t("mer.performance.active"),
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
        title={t("mer.performance.salesCommissionRules")}
        rows={pageRows}
        rowKey={r => r.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.performance.searchRules")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.performance.addRule")}
        emptyTitle={t("mer.performance.noCommissionRulesYet")}
        columns={[
          {
            key: "name",
            header: t("mer.performance.rule"),
            render: r => <span className="fw-medium">{r.name}</span>,
          },
          {
            key: "rate",
            header: t("mer.performance.rate"),
            render: r => `${r.ratePercent}%`,
          },
          {
            key: "scope",
            header: t("mer.performance.scope"),
            render: r =>
              r.categoryId
                ? t("mer.performance.byProductCategory")
                : t("mer.performance.allProducts"),
          },
          {
            key: "min",
            header: t("mer.performance.minimumOrder"),
            render: r => (r.minOrderTotal ? fmtVnd(r.minOrderTotal) : "—"),
          },
          {
            key: "active",
            header: t("mer.performance.status"),
            render: r => (
              <StatusBadge color={r.active ? "success" : "secondary"}>
                {r.active
                  ? t("mer.performance.active")
                  : t("mer.performance.inactive")}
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
                    label: t("mer.performance.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(r);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: r.active
                      ? t("mer.performance.deactivate")
                      : t("mer.performance.activate"),
                    icon: r.active
                      ? "ri-pause-circle-fill"
                      : "ri-play-circle-fill",
                    onClick: () =>
                      void updateCommissionRule(orgId, r.id, {
                        active: !r.active,
                      })
                        .then(() => {
                          notifySuccess(
                            t("mer.performance.commissionRuleUpdated")
                          );
                          void load();
                        })
                        .catch(e =>
                          notifyError(
                            e,
                            t("mer.performance.couldNotUpdateTheRule")
                          )
                        ),
                  },
                  {
                    label: t("mer.performance.deleteRule"),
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
            ? t("mer.performance.editCommissionRule")
            : t("mer.performance.addCommissionRule")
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
              t("mer.performance.commissionRuleUpdated")
            );
          } else {
            await createCommissionRule(orgId, body);
            notifySuccess(
              t("mer.performance.commissionRuleCreated")
            );
          }
          void load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.performance.deleteCommissionRule")}
        message={
          deleting
            ? t("mer.performance.ruleWillBeDeletedAccruedCommissionIsUnaffected", { v0: deleting.name })
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteCommissionRule(orgId, deleting.id);
          notifySuccess(t("mer.performance.commissionRuleDeleted"));
          void load();
        }}
      />
    </React.Fragment>
  );
};

// ── Commission accruals (logs) ─────────────────────────────────────────────
const CommissionAccrualsView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
          t("mer.performance.couldNotLoadCommissionAccruals")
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
        <Col md={4} sm={6} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <p
                className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label"
                title={t("mer.performance.commissionPendingPayroll")}
              >
                {t("mer.performance.commissionPendingPayroll")}
              </p>
              <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">{fmtVnd(pendingTotal)}</h4>
              <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <CrudDataTable
        title={t("mer.performance.commissionAccruals")}
        rows={pageRows}
        rowKey={a => a.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.performance.searchSalespersonPeriod")}
        emptyTitle={t("mer.performance.noCommissionAccrualsYet")}
        toolbar={
          <Input
            type="select"
            style={{ width: 220 }}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="">{t("mer.performance.allStatuses")}</option>
            <option value="accrued">
              {t("mer.performance.pendingPayroll")}
            </option>
            <option value="included-in-payroll">
              {t("mer.performance.includedInPayroll")}
            </option>
          </Input>
        }
        columns={[
          {
            key: "salesperson",
            header: t("mer.performance.salesperson"),
            render: a => refData.employeeName(a.salespersonId),
          },
          { key: "period", header: t("mer.performance.period2"), render: a => a.period },
          {
            key: "orderTotal",
            header: t("mer.performance.orderTotal"),
            render: a => fmtVnd(a.orderTotal),
          },
          {
            key: "rate",
            header: t("mer.performance.rate"),
            render: a => `${a.ratePercent}%`,
          },
          {
            key: "amount",
            header: t("mer.performance.commission"),
            render: a => <strong>{fmtVnd(a.amount)}</strong>,
          },
          {
            key: "status",
            header: t("mer.performance.status"),
            render: a => (
              <StatusBadge
                color={a.status === "accrued" ? "warning" : "success"}
              >
                {a.status === "accrued"
                  ? t("mer.performance.pendingPayroll")
                  : t("mer.performance.includedInPayroll")}
              </StatusBadge>
            ),
          },
          {
            key: "created",
            header: t("mer.performance.accrued"),
            render: a => fmtTime(a.createdAt),
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Sales KPI per salesperson ──────────────────────────────────────────────
const SalespeopleView = ({ refData }: { refData: ReferenceData }) => {
  const { t } = useTranslation();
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
          t("mer.performance.couldNotLoadSalesKPI")
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const cards: [string, string, string][] = kpi
    ? [
        [
          t("mer.performance.orders"),
          kpi.orderCount.toLocaleString(fmtLocale()),
          "ri-shopping-bag-line",
        ],
        [
          t("mer.performance.grossSales"),
          fmtVnd(kpi.grossSales),
          "ri-money-dollar-circle-line",
        ],
        [
          t("mer.performance.totalCommission"),
          fmtVnd(kpi.commissionTotal),
          "ri-hand-coin-line",
        ],
        [
          t("mer.performance.pendingCommission"),
          fmtVnd(kpi.commissionPending),
          "ri-time-line",
        ],
        [
          t("mer.performance.commissionInPayroll"),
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
            {t("mer.performance.salespersonKPI")}
          </h5>
          <Row className="g-2 mb-3">
            <Col md={4}>
              <Input
                type="select"
                value={employeeId}
                aria-label={t("mer.performance.salesperson")}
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
                aria-label={t("mer.performance.periodOptional")}
                onChange={e => void run(employeeId, e.target.value)}
              />
            </Col>
          </Row>
          {loading && (
            <p className="text-muted mb-0">
              {t("mer.performance.loadingKPI")}
            </p>
          )}
          {!loading && !kpi && (
            <p className="text-muted mb-0">
              {t("mer.performance.selectASalespersonToSeeSalesAndCommission")}
            </p>
          )}
          {kpi && (
            <Row className="g-3">
              {cards.map(([label, value, icon]) => (
                <Col key={label} xl={2} md={4} sm={6} className="d-flex">
                  <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
                    <CardBody>
                      <div className="d-flex align-items-center">
                        <div className="flex-grow-1">
                          <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label" title={label}>
                            {label}
                          </p>
                          <h4 className="fs-22 fw-semibold mb-0 mt-2 mer-kpi-value">{value}</h4>
                          <p className="text-muted mb-0 fs-12 mt-1 mer-kpi-hint">{"\u00a0"}</p>
                        </div>
                        <div className="avatar-sm flex-shrink-0 ms-3 mer-kpi-icon">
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
  const { t } = useTranslation();
  const orgId = perfOrgId();
  const refData = useReferenceData(orgId, t);
  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb
            title={t("mer.performance.performanceCommission")}
            pageTitle={t("mer.performance.peopleOperations")}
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
