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
import { ErrorNotice, errText, fmtTime } from "@/components/mer/shared";
import {
  createCheckIn,
  createDecision,
  createInitiative,
  createKeyResult,
  createObjective,
  deleteObjective,
  getCycleScorecard,
  listCheckIns,
  listDecisions,
  listInitiatives,
  listKeyResults,
  listObjectives,
  okrOrgId,
  reviewDecision,
  updateKeyResult,
  updateObjective,
  type CycleScorecard,
  type DecisionRecord,
  type KeyResult,
  type OkrCheckIn,
  type OkrInitiative,
  type OkrObjective,
} from "@/lib/mer/okr";
import { listEmployees, type Employee } from "@/lib/mer/hrm";
import OkrDashboard from "./OkrDashboard";

// ─────────────────────────────────────────────────────────────────────────────
// strategy-okr admin screens, rebuilt on the shared Velzon CRUD
// components: dashboard header with live KPI/charts, auto-search
// newest-first tables, popup create/edit/detail, progress bars for
// objectives/key results, and owner selects by employee name instead
// of raw record ids. Cycle labels (e.g. 2026-Q4) are business
// periods, shown as-is.
// ─────────────────────────────────────────────────────────────────────────────

type T = (vi: string, en: string) => string;

function useT(): T {
  const { i18n } = useTranslation();
  const en = i18n.language?.startsWith("en");
  return useCallback((vi: string, eng: string) => (en ? eng : vi), [en]);
}

const str = (v: CrudFormValues[string]): string =>
  typeof v === "string" ? v : "";
const num = (v: CrudFormValues[string]): number => Number(str(v)) || 0;
const PAGE_SIZE = 20;
const includes = (haystack: string, needle: string) =>
  haystack.toLowerCase().includes(needle.trim().toLowerCase());
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const currentCycle = () => {
  const now = new Date();
  return `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
};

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

const krProgress = (kr: KeyResult): number => {
  const span =
    kr.direction === "increase"
      ? kr.target - kr.baseline
      : kr.baseline - kr.target;
  if (span <= 0) return kr.currentValue >= kr.target ? 1 : 0;
  const raw =
    kr.direction === "increase"
      ? (kr.currentValue - kr.baseline) / span
      : (kr.baseline - kr.currentValue) / span;
  return Math.max(0, Math.min(1, raw));
};

const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

function ProgressCell({ value }: { value: number }) {
  const percent = Math.round(value * 1000) / 10;
  return (
    <div style={{ minWidth: 120 }}>
      <div className="d-flex justify-content-between fs-12 text-muted">
        <span>{percent}%</span>
      </div>
      <Progress
        value={percent}
        color={percent >= 80 ? "success" : percent >= 40 ? "info" : "warning"}
        style={{ height: 6 }}
      />
    </div>
  );
}

interface ReferenceData {
  employees: Employee[];
  ownerName: (id?: string) => string;
}

function useReferenceData(orgId: string, t: T): ReferenceData {
  const [employees, setEmployees] = useState<Employee[]>([]);
  useEffect(() => {
    let cancelled = false;
    listEmployees(orgId, {}, 1, 200)
      .then(result => {
        if (!cancelled) setEmployees(result.items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [orgId]);
  return {
    employees,
    ownerName: id => {
      if (!id) return "—";
      const emp = employees.find(e => e.id === id);
      if (emp) return `${emp.fullName} (${emp.code})`;
      // Legacy free-text owners are business names; raw ids never show.
      return UUID_RE.test(id) ? t("Chủ sở hữu", "Owner") : id;
    },
  };
}

const ownerOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("— Chọn chủ sở hữu —", "— Select owner —") },
  ...ref.employees.map(e => ({
    value: e.id,
    label: `${e.fullName} (${e.code})`,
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
    <Modal isOpen={title !== null} toggle={onClose} centered size="lg">
      <ModalHeader toggle={onClose}>{title}</ModalHeader>
      <ModalBody>
        <dl className="row mb-0">
          {rows.map(([label, value]) => (
            <React.Fragment key={label}>
              <dt className="col-sm-4 text-muted fw-medium">{label}</dt>
              <dd className="col-sm-8">{value ?? "—"}</dd>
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

const objectiveStatus = (
  t: T,
  status: OkrObjective["status"]
): { label: string; color: CrudBadgeColor } =>
  ({
    draft: { label: t("Nháp", "Draft"), color: "secondary" as const },
    active: { label: t("Đang triển khai", "Active"), color: "info" as const },
    closed: { label: t("Đã đóng", "Closed"), color: "dark" as const },
  })[status];

const directionLabel = (t: T, direction: string) =>
  direction === "decrease"
    ? t("Giảm xuống", "Decrease")
    : t("Tăng lên", "Increase");

// ── Objectives ─────────────────────────────────────────────────────────────
const ObjectivesView = ({
  refData,
  onSelect,
}: {
  refData: ReferenceData;
  onSelect: (objective: OkrObjective) => void;
}) => {
  const t = useT();
  const orgId = okrOrgId();
  const [items, setItems] = useState<OkrObjective[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [cycleFilter, setCycleFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OkrObjective | null>(null);
  const [detail, setDetail] = useState<OkrObjective | null>(null);
  const [deleting, setDeleting] = useState<OkrObjective | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listObjectives(
        orgId,
        cycleFilter ? { cycleId: cycleFilter } : {},
        1,
        200
      );
      setItems(result.items);
    } catch (e) {
      setError(
        errText(e, t("Không tải được mục tiêu.", "Could not load objectives."))
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, cycleFilter, t]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), cycleFilter ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, cycleFilter]);

  const filtered = useMemo(
    () =>
      items.filter(o =>
        includes(
          `${o.title} ${o.cycleId} ${refData.ownerName(o.ownerId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const parentTitle = (id?: string) =>
    items.find(o => o.id === id)?.title ?? "—";

  const setStatus = async (
    objective: OkrObjective,
    status: OkrObjective["status"]
  ) => {
    try {
      await updateObjective(orgId, objective.id, { status });
      notifySuccess(
        status === "active"
          ? t("Đã kích hoạt mục tiêu.", "Objective activated.")
          : t("Đã đóng mục tiêu.", "Objective closed.")
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("Không cập nhật được mục tiêu.", "Could not update the objective.")
      );
    }
  };

  const fields: CrudField[] = [
    {
      name: "title",
      label: t("Tên mục tiêu", "Objective title"),
      required: true,
      col: 8,
    },
    {
      name: "cycleId",
      label: t("Chu kỳ", "Cycle"),
      required: true,
      col: 4,
      placeholder: currentCycle(),
      pattern: /^\d{4}-Q[1-4]$/,
      patternMessage: t(
        "Chu kỳ phải theo dạng năm-quý, ví dụ 2026-Q4.",
        "Cycle must look like 2026-Q4."
      ),
    },
    {
      name: "ownerId",
      label: t("Chủ sở hữu", "Owner"),
      type: "select",
      required: true,
      col: 6,
      options: ownerOptions(refData, t),
    },
    {
      name: "parentObjectiveId",
      label: t("Mục tiêu cha", "Parent objective"),
      type: "select",
      col: 6,
      options: [
        { value: "", label: t("— Không có —", "— None —") },
        ...items
          .filter(o => o.id !== editing?.id)
          .map(o => ({ value: o.id, label: o.title })),
      ],
    },
    {
      name: "direction",
      label: t("Hướng đo lường", "Direction"),
      type: "select",
      col: 4,
      options: [
        { value: "increase", label: directionLabel(t, "increase") },
        { value: "decrease", label: directionLabel(t, "decrease") },
      ],
    },
    {
      name: "weight",
      label: t("Trọng số", "Weight"),
      type: "number",
      min: 0,
      step: "0.1",
      col: 4,
    },
    { name: "unit", label: t("Đơn vị đo", "Unit"), col: 4 },
    { name: "description", label: t("Mô tả", "Description"), type: "textarea" },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Mục tiêu (Objectives)", "Objectives")}
        rows={pageRows}
        rowKey={o => o.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm mục tiêu, chủ sở hữu…",
          "Search objectives, owners…"
        )}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("Thêm mục tiêu", "Add objective")}
        emptyTitle={t("Chưa có mục tiêu nào", "No objectives yet")}
        onRowClick={setDetail}
        toolbar={
          <Input
            style={{ width: 150 }}
            value={cycleFilter}
            placeholder={t("Lọc theo chu kỳ", "Filter by cycle")}
            aria-label={t("Lọc theo chu kỳ", "Filter by cycle")}
            onChange={e => setCycleFilter(e.target.value)}
          />
        }
        columns={[
          {
            key: "title",
            header: t("Mục tiêu", "Objective"),
            render: o => (
              <div>
                <div className="fw-medium">{o.title}</div>
                {o.parentObjectiveId && (
                  <div className="text-muted fs-12">
                    {t("Thuộc:", "Under:")} {parentTitle(o.parentObjectiveId)}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: "cycle",
            header: t("Chu kỳ", "Cycle"),
            render: o => o.cycleId,
          },
          {
            key: "owner",
            header: t("Chủ sở hữu", "Owner"),
            render: o => refData.ownerName(o.ownerId),
          },
          {
            key: "weight",
            header: t("Trọng số", "Weight"),
            render: o => o.weight,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: o => {
              const s = objectiveStatus(t, o.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "actions",
            header: "",
            render: o => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(o),
                  },
                  {
                    label: t("Xem kết quả then chốt", "View key results"),
                    icon: "ri-key-2-fill",
                    onClick: () => onSelect(o),
                  },
                  {
                    label: t("Chỉnh sửa", "Edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(o);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("Kích hoạt", "Activate"),
                    icon: "ri-play-circle-fill",
                    color: "success",
                    hidden: o.status !== "draft",
                    onClick: () => void setStatus(o, "active"),
                  },
                  {
                    label: t("Đóng mục tiêu", "Close objective"),
                    icon: "ri-stop-circle-fill",
                    hidden: o.status !== "active",
                    onClick: () => void setStatus(o, "closed"),
                  },
                  {
                    label: t("Xóa mục tiêu", "Delete objective"),
                    icon: "ri-delete-bin-fill",
                    color: "danger",
                    onClick: () => setDeleting(o),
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
            ? t("Chỉnh sửa mục tiêu", "Edit objective")
            : t("Thêm mục tiêu", "Add objective")
        }
        fields={fields}
        initialValues={{
          title: editing?.title ?? "",
          cycleId: editing?.cycleId ?? currentCycle(),
          ownerId: editing?.ownerId ?? "",
          parentObjectiveId: editing?.parentObjectiveId ?? "",
          direction: editing?.direction ?? "increase",
          weight: editing ? String(editing.weight) : "1",
          unit: editing?.unit ?? "",
          description: editing?.description ?? "",
        }}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            title: str(values.title),
            cycleId: str(values.cycleId),
            ownerId: str(values.ownerId),
            parentObjectiveId: str(values.parentObjectiveId) || undefined,
            direction: str(values.direction) as OkrObjective["direction"],
            weight: num(values.weight) || 1,
            unit: str(values.unit) || undefined,
            description: str(values.description) || undefined,
          };
          if (editing) {
            await updateObjective(orgId, editing.id, body);
            notifySuccess(t("Đã cập nhật mục tiêu.", "Objective updated."));
          } else {
            await createObjective(orgId, body);
            notifySuccess(t("Đã thêm mục tiêu.", "Objective added."));
          }
          void load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("Xóa mục tiêu?", "Delete objective?")}
        message={
          deleting
            ? t(
                `Mục tiêu “${deleting.title}” sẽ bị xóa.`,
                `Objective “${deleting.title}” will be deleted.`
              )
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteObjective(orgId, deleting.id);
          notifySuccess(t("Đã xóa mục tiêu.", "Objective deleted."));
          void load();
        }}
      />
      <DetailModal
        title={detail ? detail.title : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("Chu kỳ", "Cycle"), detail.cycleId],
                [t("Chủ sở hữu", "Owner"), refData.ownerName(detail.ownerId)],
                [
                  t("Mục tiêu cha", "Parent objective"),
                  parentTitle(detail.parentObjectiveId),
                ],
                [
                  t("Hướng đo lường", "Direction"),
                  directionLabel(t, detail.direction),
                ],
                [t("Trọng số", "Weight"), detail.weight],
                [t("Đơn vị đo", "Unit"), detail.unit ?? "—"],
                [
                  t("Trạng thái", "Status"),
                  objectiveStatus(t, detail.status).label,
                ],
                [t("Mô tả", "Description"), detail.description ?? "—"],
                [t("Cập nhật lúc", "Updated"), fmtTime(detail.updatedAt)],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Key results + check-ins + initiatives ──────────────────────────────────
const KeyResultsView = ({
  refData,
  selected,
  onSelect,
}: {
  refData: ReferenceData;
  selected: OkrObjective | null;
  onSelect: (objective: OkrObjective | null) => void;
}) => {
  const t = useT();
  const orgId = okrOrgId();
  const [objectives, setObjectives] = useState<OkrObjective[]>([]);
  const [items, setItems] = useState<KeyResult[]>([]);
  const [initiatives, setInitiatives] = useState<OkrInitiative[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<KeyResult | null>(null);
  const [checkingIn, setCheckingIn] = useState<KeyResult | null>(null);
  const [detail, setDetail] = useState<KeyResult | null>(null);
  const [checkIns, setCheckIns] = useState<OkrCheckIn[]>([]);
  const [initiativeFormOpen, setInitiativeFormOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listObjectives(orgId, {}, 1, 200)
      .then(result => {
        if (!cancelled) setObjectives(result.items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [orgId]);

  const load = useCallback(async () => {
    if (!selected) {
      setItems([]);
      setInitiatives([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [krs, inits] = await Promise.all([
        listKeyResults(orgId, selected.id),
        listInitiatives(orgId, selected.id),
      ]);
      setItems(krs);
      setInitiatives(inits);
    } catch (e) {
      setError(
        errText(
          e,
          t("Không tải được kết quả then chốt.", "Could not load key results.")
        )
      );
    } finally {
      setLoading(false);
    }
  }, [orgId, selected, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => items.filter(kr => includes(kr.title, search)),
    [items, search]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const openDetail = async (kr: KeyResult) => {
    setDetail(kr);
    setCheckIns([]);
    try {
      setCheckIns(await listCheckIns(orgId, kr.id));
    } catch {
      setCheckIns([]);
    }
  };

  const krFields: CrudField[] = [
    {
      name: "title",
      label: t("Tên kết quả then chốt", "Key result title"),
      required: true,
      col: 8,
    },
    { name: "unit", label: t("Đơn vị đo", "Unit"), required: true, col: 4 },
    {
      name: "direction",
      label: t("Hướng đo lường", "Direction"),
      type: "select",
      col: 4,
      options: [
        { value: "increase", label: directionLabel(t, "increase") },
        { value: "decrease", label: directionLabel(t, "decrease") },
      ],
    },
    {
      name: "baseline",
      label: t("Giá trị ban đầu", "Baseline"),
      type: "number",
      step: "any",
      col: 4,
    },
    {
      name: "currentValue",
      label: t("Giá trị hiện tại", "Current value"),
      type: "number",
      step: "any",
      col: 4,
    },
    {
      name: "target",
      label: t("Giá trị mục tiêu", "Target"),
      type: "number",
      step: "any",
      required: true,
      col: 4,
    },
    {
      name: "weight",
      label: t("Trọng số", "Weight"),
      type: "number",
      min: 0,
      step: "0.1",
      col: 4,
    },
    ...(editing
      ? [
          {
            name: "targetChangeReason",
            label: t(
              "Lý do đổi mục tiêu (nếu đổi)",
              "Reason for target change (if changed)"
            ),
            col: 8,
          },
        ]
      : []),
  ];

  const checkInFields: CrudField[] = [
    {
      name: "value",
      label: t("Giá trị ghi nhận", "Recorded value"),
      type: "number",
      step: "any",
      required: true,
      col: 6,
    },
    {
      name: "confidence",
      label: t("Độ tin cậy đạt mục tiêu (%)", "Confidence (%)"),
      type: "number",
      min: 0,
      max: 100,
      required: true,
      col: 6,
    },
    {
      name: "note",
      label: t("Ghi chú tiến độ", "Progress note"),
      type: "textarea",
    },
    { name: "blocker", label: t("Vướng mắc (nếu có)", "Blocker (if any)") },
  ];

  const initiativeStatus = (
    status: OkrInitiative["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      planned: {
        label: t("Đã lên kế hoạch", "Planned"),
        color: "secondary" as const,
      },
      "in-progress": {
        label: t("Đang thực hiện", "In progress"),
        color: "info" as const,
      },
      done: { label: t("Hoàn thành", "Done"), color: "success" as const },
      dropped: { label: t("Đã dừng", "Dropped"), color: "dark" as const },
    })[status];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={
          selected
            ? t(
                `Kết quả then chốt — ${selected.title}`,
                `Key results — ${selected.title}`
              )
            : t("Kết quả then chốt (KR)", "Key results")
        }
        rows={pageRows}
        rowKey={kr => kr.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("Tìm kết quả then chốt…", "Search key results…")}
        onAdd={
          selected
            ? () => {
                setEditing(null);
                setFormOpen(true);
              }
            : undefined
        }
        addLabel={t("Thêm kết quả then chốt", "Add key result")}
        emptyTitle={
          selected
            ? t(
                "Mục tiêu chưa có kết quả then chốt nào",
                "This objective has no key results yet"
              )
            : t(
                "Chọn mục tiêu để xem kết quả then chốt",
                "Select an objective to view its key results"
              )
        }
        onRowClick={kr => void openDetail(kr)}
        toolbar={
          <Input
            type="select"
            style={{ width: 280 }}
            value={selected?.id ?? ""}
            aria-label={t("Mục tiêu", "Objective")}
            onChange={e =>
              onSelect(objectives.find(o => o.id === e.target.value) ?? null)
            }
          >
            <option value="">
              {t("— Chọn mục tiêu —", "— Select objective —")}
            </option>
            {objectives.map(o => (
              <option key={o.id} value={o.id}>
                {o.title} ({o.cycleId})
              </option>
            ))}
          </Input>
        }
        columns={[
          {
            key: "title",
            header: t("Kết quả then chốt", "Key result"),
            render: kr => <span className="fw-medium">{kr.title}</span>,
          },
          {
            key: "values",
            header: t("Hiện tại / Mục tiêu", "Current / Target"),
            render: kr =>
              `${kr.currentValue.toLocaleString("vi-VN")} / ${kr.target.toLocaleString("vi-VN")} ${kr.unit}`,
          },
          {
            key: "baseline",
            header: t("Ban đầu", "Baseline"),
            render: kr => `${kr.baseline.toLocaleString("vi-VN")} ${kr.unit}`,
          },
          {
            key: "progress",
            header: t("Tiến độ", "Progress"),
            render: kr => <ProgressCell value={krProgress(kr)} />,
          },
          {
            key: "weight",
            header: t("Trọng số", "Weight"),
            render: kr => kr.weight,
          },
          {
            key: "actions",
            header: "",
            render: kr => (
              <CrudRowActions
                actions={[
                  {
                    label: t(
                      "Xem chi tiết & lịch sử ghi nhận",
                      "Details & check-in history"
                    ),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(kr),
                  },
                  {
                    label: t("Ghi nhận tiến độ", "Record check-in"),
                    icon: "ri-progress-3-fill",
                    color: "success",
                    onClick: () => setCheckingIn(kr),
                  },
                  {
                    label: t("Chỉnh sửa", "Edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(kr);
                      setFormOpen(true);
                    },
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {selected && (
        <CrudDataTable
          title={t("Sáng kiến triển khai", "Initiatives")}
          rows={initiatives}
          rowKey={i => i.id}
          total={initiatives.length}
          pageSize={Math.max(initiatives.length, 1)}
          onAdd={() => setInitiativeFormOpen(true)}
          addLabel={t("Thêm sáng kiến", "Add initiative")}
          emptyTitle={t("Chưa có sáng kiến nào", "No initiatives yet")}
          columns={[
            {
              key: "title",
              header: t("Sáng kiến", "Initiative"),
              render: i => <span className="fw-medium">{i.title}</span>,
            },
            {
              key: "owner",
              header: t("Chủ sở hữu", "Owner"),
              render: i => refData.ownerName(i.ownerId),
            },
            {
              key: "status",
              header: t("Trạng thái", "Status"),
              render: i => {
                const s = initiativeStatus(i.status);
                return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
              },
            },
            {
              key: "linked",
              header: t("Liên kết công việc", "Linked work"),
              render: i =>
                i.linkedProjectId || i.linkedTaskId || i.linkedCampaignId
                  ? t("Đã liên kết", "Linked")
                  : "—",
            },
          ]}
        />
      )}
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? t("Chỉnh sửa kết quả then chốt", "Edit key result")
            : t("Thêm kết quả then chốt", "Add key result")
        }
        fields={krFields}
        initialValues={{
          title: editing?.title ?? "",
          unit: editing?.unit ?? "",
          direction: editing?.direction ?? "increase",
          baseline: editing ? String(editing.baseline) : "0",
          currentValue: editing ? String(editing.currentValue) : "0",
          target: editing ? String(editing.target) : "",
          weight: editing ? String(editing.weight) : "1",
          targetChangeReason: "",
        }}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          const body = {
            title: str(values.title),
            unit: str(values.unit),
            direction: str(values.direction) as KeyResult["direction"],
            baseline: num(values.baseline),
            currentValue: num(values.currentValue),
            target: num(values.target),
            weight: num(values.weight) || 1,
          };
          if (editing) {
            await updateKeyResult(orgId, editing.id, {
              ...body,
              targetChangeReason: str(values.targetChangeReason) || undefined,
            });
            notifySuccess(
              t("Đã cập nhật kết quả then chốt.", "Key result updated.")
            );
          } else if (selected) {
            await createKeyResult(orgId, selected.id, body);
            notifySuccess(t("Đã thêm kết quả then chốt.", "Key result added."));
          }
          void load();
        }}
      />
      <CrudFormModal
        isOpen={checkingIn !== null}
        title={
          checkingIn
            ? t(
                `Ghi nhận tiến độ — ${checkingIn.title}`,
                `Check-in — ${checkingIn.title}`
              )
            : ""
        }
        fields={checkInFields}
        initialValues={{
          value: checkingIn ? String(checkingIn.currentValue) : "",
          confidence: "70",
          note: "",
          blocker: "",
        }}
        submitLabel={t("Ghi nhận", "Record")}
        onClose={() => setCheckingIn(null)}
        onSubmit={async values => {
          if (!checkingIn) return;
          await createCheckIn(orgId, checkingIn.id, {
            value: num(values.value),
            confidence: num(values.confidence) / 100,
            note: str(values.note) || undefined,
            blocker: str(values.blocker) || undefined,
          });
          notifySuccess(t("Đã ghi nhận tiến độ.", "Check-in recorded."));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={initiativeFormOpen}
        title={t("Thêm sáng kiến triển khai", "Add initiative")}
        fields={[
          {
            name: "title",
            label: t("Tên sáng kiến", "Initiative title"),
            required: true,
          },
          {
            name: "ownerId",
            label: t("Chủ sở hữu", "Owner"),
            type: "select",
            required: true,
            options: ownerOptions(refData, t),
          },
        ]}
        initialValues={{ title: "", ownerId: "" }}
        onClose={() => setInitiativeFormOpen(false)}
        onSubmit={async values => {
          if (!selected) return;
          await createInitiative(orgId, selected.id, {
            title: str(values.title),
            ownerId: str(values.ownerId),
          });
          notifySuccess(t("Đã thêm sáng kiến.", "Initiative added."));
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
                  t("Hiện tại / Mục tiêu", "Current / Target"),
                  `${detail.currentValue.toLocaleString("vi-VN")} / ${detail.target.toLocaleString("vi-VN")} ${detail.unit}`,
                ],
                [
                  t("Giá trị ban đầu", "Baseline"),
                  `${detail.baseline.toLocaleString("vi-VN")} ${detail.unit}`,
                ],
                [t("Tiến độ", "Progress"), pct(krProgress(detail))],
                [
                  t("Hướng đo lường", "Direction"),
                  directionLabel(t, detail.direction),
                ],
                [t("Trọng số", "Weight"), detail.weight],
                [
                  t("Lịch sử đổi mục tiêu", "Target history"),
                  detail.targetHistory.length === 0
                    ? "—"
                    : detail.targetHistory
                        .map(
                          h =>
                            `${h.target.toLocaleString("vi-VN")} ${detail.unit} — ${h.reason} (${fmtTime(h.changedAt)})`
                        )
                        .join("; "),
                ],
                [
                  t("Lịch sử ghi nhận", "Check-in history"),
                  checkIns.length === 0
                    ? t("Chưa có lần ghi nhận nào", "No check-ins yet")
                    : checkIns
                        .map(
                          c =>
                            `${c.value.toLocaleString("vi-VN")} ${detail.unit} · ${t("tin cậy", "confidence")} ${pct(c.confidence)} (${fmtTime(c.createdAt)})${c.note ? ` — ${c.note}` : ""}${c.blocker ? ` · ${t("vướng mắc:", "blocker:")} ${c.blocker}` : ""}`
                        )
                        .join("; "),
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

// ── Cycle scorecard ────────────────────────────────────────────────────────
const CyclesView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = okrOrgId();
  const [cycleId, setCycleId] = useState(currentCycle());
  const [scorecard, setScorecard] = useState<CycleScorecard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(
    async (cycle: string) => {
      if (!cycle) return;
      setLoading(true);
      setError(null);
      try {
        setScorecard(await getCycleScorecard(orgId, cycle));
      } catch (e) {
        setScorecard(null);
        setError(
          errText(
            e,
            t(
              "Không tải được bảng điểm chu kỳ.",
              "Could not load the cycle scorecard."
            )
          )
        );
      } finally {
        setLoading(false);
      }
    },
    [orgId, t]
  );

  useEffect(() => {
    void load(cycleId);
    // Load once for the current cycle; later loads run from the input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const entries = useMemo(
    () =>
      (scorecard?.entries ?? []).filter(entry =>
        includes(
          `${entry.objective.title} ${refData.ownerName(entry.objective.ownerId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scorecard, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(entries, search);

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <Row className="g-3 mb-3">
        <Col md={4}>
          <Card className="h-100">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12">
                {t("Tiến độ toàn chu kỳ", "Overall cycle progress")}
              </p>
              <h4 className="fs-22 fw-semibold mb-2 mt-2">
                {scorecard ? pct(scorecard.progress) : "—"}
              </h4>
              {scorecard && (
                <Progress
                  value={scorecard.progress * 100}
                  color="success"
                  style={{ height: 8 }}
                />
              )}
              <p className="text-muted fs-13 mt-2 mb-0">
                {scorecard
                  ? t(
                      `${scorecard.entries.length} mục tiêu trong chu kỳ ${scorecard.cycleId}.`,
                      `${scorecard.entries.length} objectives in cycle ${scorecard.cycleId}.`
                    )
                  : t("Chưa có dữ liệu chu kỳ.", "No cycle data yet.")}
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <CrudDataTable
        title={t("Bảng điểm theo chu kỳ", "Cycle scorecard")}
        rows={pageRows}
        rowKey={entry => entry.objective.id}
        loading={loading}
        total={entries.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm mục tiêu, chủ sở hữu…",
          "Search objectives, owners…"
        )}
        emptyTitle={t(
          "Chu kỳ chưa có mục tiêu nào",
          "No objectives in this cycle yet"
        )}
        toolbar={
          <div className="d-flex gap-2">
            <Input
              style={{ width: 140 }}
              value={cycleId}
              placeholder={currentCycle()}
              aria-label={t("Chu kỳ", "Cycle")}
              onChange={e => setCycleId(e.target.value)}
            />
            <Button color="primary" onClick={() => void load(cycleId)}>
              {t("Xem bảng điểm", "View scorecard")}
            </Button>
          </div>
        }
        columns={[
          {
            key: "objective",
            header: t("Mục tiêu", "Objective"),
            render: entry => (
              <div>
                <div className="fw-medium">{entry.objective.title}</div>
                <div className="text-muted fs-12">
                  {refData.ownerName(entry.objective.ownerId)}
                </div>
              </div>
            ),
          },
          {
            key: "progress",
            header: t("Tiến độ", "Progress"),
            render: entry => <ProgressCell value={entry.progress} />,
          },
          {
            key: "krs",
            header: t("Kết quả then chốt", "Key results"),
            render: entry =>
              entry.keyResults.length === 0 ? (
                <span className="text-muted">{t("Chưa có", "None yet")}</span>
              ) : (
                <div className="fs-13">
                  {entry.keyResults.map(kr => (
                    <div
                      key={kr.id}
                      className="d-flex justify-content-between gap-3"
                    >
                      <span>{kr.title}</span>
                      <span className="text-muted">{pct(kr.progress)}</span>
                    </div>
                  ))}
                </div>
              ),
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: entry => {
              const s = objectiveStatus(t, entry.objective.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
        ]}
      />
    </React.Fragment>
  );
};

// ── Decision log ───────────────────────────────────────────────────────────
const DecisionsView = ({ refData }: { refData: ReferenceData }) => {
  const t = useT();
  const orgId = okrOrgId();
  const [items, setItems] = useState<DecisionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<DecisionRecord | null>(null);
  const [reviewing, setReviewing] = useState<DecisionRecord | null>(null);

  const decisionStatus = (
    status: DecisionRecord["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      open: { label: t("Đang mở", "Open"), color: "info" as const },
      continued: {
        label: t("Tiếp tục", "Continued"),
        color: "primary" as const,
      },
      adjusted: {
        label: t("Đã điều chỉnh", "Adjusted"),
        color: "warning" as const,
      },
      stopped: { label: t("Đã dừng", "Stopped"), color: "danger" as const },
    })[status];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listDecisions(orgId, 1, 200);
      setItems(result.items);
    } catch (e) {
      setError(
        errText(
          e,
          t(
            "Không tải được nhật ký quyết định.",
            "Could not load the decision log."
          )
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
      items.filter(d =>
        includes(
          `${d.title} ${d.reviewCycle} ${refData.ownerName(d.ownerId)}`,
          search
        )
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, search, refData.employees]
  );
  const { page, setPage, pageRows } = useClientPage(filtered, search);

  const fields: CrudField[] = [
    {
      name: "title",
      label: t("Tên quyết định", "Decision title"),
      required: true,
      col: 8,
    },
    {
      name: "reviewCycle",
      label: t("Kỳ rà soát", "Review cycle"),
      required: true,
      col: 4,
      placeholder: currentCycle(),
      pattern: /^\d{4}-Q[1-4]$/,
      patternMessage: t(
        "Kỳ rà soát phải theo dạng năm-quý, ví dụ 2026-Q4.",
        "Review cycle must look like 2026-Q4."
      ),
    },
    {
      name: "ownerId",
      label: t("Chủ sở hữu", "Owner"),
      type: "select",
      required: true,
      col: 6,
      options: ownerOptions(refData, t),
    },
    {
      name: "kpiMetric",
      label: t("Chỉ số liên quan", "Related metric"),
      required: true,
      col: 6,
      helpText: t(
        "Quyết định phải gắn với một chỉ số để rà soát kết quả.",
        "A decision must track against a metric so it can be reviewed."
      ),
    },
    {
      name: "hypothesis",
      label: t("Giả thuyết", "Hypothesis"),
      type: "textarea",
    },
    {
      name: "evidenceSource",
      label: t("Nguồn bằng chứng", "Evidence source"),
    },
  ];

  const reviewFields: CrudField[] = [
    {
      name: "status",
      label: t("Kết luận rà soát", "Review outcome"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "continued", label: t("Tiếp tục triển khai", "Continue") },
        { value: "adjusted", label: t("Điều chỉnh hướng đi", "Adjust") },
        { value: "stopped", label: t("Dừng triển khai", "Stop") },
      ],
    },
    {
      name: "outcome",
      label: t("Kết quả so với mục tiêu", "Outcome vs target"),
      type: "select",
      col: 6,
      options: [
        { value: "", label: t("— Chưa kết luận —", "— Not concluded —") },
        { value: "achieved", label: t("Đạt mục tiêu", "Achieved") },
        { value: "missed", label: t("Chưa đạt mục tiêu", "Missed") },
      ],
    },
    {
      name: "note",
      label: t("Ghi chú rà soát", "Review note"),
      type: "textarea",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("Nhật ký quyết định", "Decision log")}
        rows={pageRows}
        rowKey={d => d.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t(
          "Tìm quyết định, chủ sở hữu…",
          "Search decisions, owners…"
        )}
        onAdd={() => setFormOpen(true)}
        addLabel={t("Thêm quyết định", "Add decision")}
        emptyTitle={t("Chưa có quyết định nào", "No decisions yet")}
        onRowClick={setDetail}
        columns={[
          {
            key: "title",
            header: t("Quyết định", "Decision"),
            render: d => (
              <div>
                <div className="fw-medium">{d.title}</div>
                {d.kpiMetric && (
                  <div className="text-muted fs-12">{d.kpiMetric}</div>
                )}
              </div>
            ),
          },
          {
            key: "owner",
            header: t("Chủ sở hữu", "Owner"),
            render: d => refData.ownerName(d.ownerId),
          },
          {
            key: "cycle",
            header: t("Kỳ rà soát", "Review cycle"),
            render: d => d.reviewCycle,
          },
          {
            key: "status",
            header: t("Trạng thái", "Status"),
            render: d => {
              const s = decisionStatus(d.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "outcome",
            header: t("Kết quả", "Outcome"),
            render: d =>
              d.outcome ? (
                <StatusBadge
                  color={d.outcome === "achieved" ? "success" : "danger"}
                >
                  {d.outcome === "achieved"
                    ? t("Đạt mục tiêu", "Achieved")
                    : t("Chưa đạt", "Missed")}
                </StatusBadge>
              ) : (
                "—"
              ),
          },
          {
            key: "actions",
            header: "",
            render: d => (
              <CrudRowActions
                actions={[
                  {
                    label: t("Xem chi tiết", "View details"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(d),
                  },
                  {
                    label: t("Rà soát quyết định", "Review decision"),
                    icon: "ri-scales-3-fill",
                    onClick: () => setReviewing(d),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={formOpen}
        title={t("Thêm quyết định", "Add decision")}
        fields={fields}
        initialValues={{
          title: "",
          reviewCycle: currentCycle(),
          ownerId: "",
          kpiMetric: "",
          hypothesis: "",
          evidenceSource: "",
        }}
        size="lg"
        onClose={() => setFormOpen(false)}
        onSubmit={async values => {
          await createDecision(orgId, {
            title: str(values.title),
            reviewCycle: str(values.reviewCycle),
            ownerId: str(values.ownerId),
            kpiMetric: str(values.kpiMetric) || undefined,
            hypothesis: str(values.hypothesis) || undefined,
            evidenceSource: str(values.evidenceSource) || undefined,
          });
          notifySuccess(t("Đã thêm quyết định.", "Decision added."));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={reviewing !== null}
        title={
          reviewing
            ? t(`Rà soát — ${reviewing.title}`, `Review — ${reviewing.title}`)
            : ""
        }
        fields={reviewFields}
        initialValues={{ status: "continued", outcome: "", note: "" }}
        submitLabel={t("Lưu rà soát", "Save review")}
        onClose={() => setReviewing(null)}
        onSubmit={async values => {
          if (!reviewing) return;
          await reviewDecision(orgId, reviewing.id, {
            status: str(values.status) as DecisionRecord["status"],
            outcome: (str(values.outcome) || undefined) as
              | DecisionRecord["outcome"]
              | undefined,
            note: str(values.note) || undefined,
          });
          notifySuccess(
            t("Đã lưu rà soát quyết định.", "Decision review saved.")
          );
          void load();
        }}
      />
      <DetailModal
        title={detail ? detail.title : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("Chủ sở hữu", "Owner"), refData.ownerName(detail.ownerId)],
                [t("Kỳ rà soát", "Review cycle"), detail.reviewCycle],
                [
                  t("Chỉ số liên quan", "Related metric"),
                  detail.kpiMetric ?? "—",
                ],
                [t("Giả thuyết", "Hypothesis"), detail.hypothesis ?? "—"],
                [
                  t("Nguồn bằng chứng", "Evidence source"),
                  detail.evidenceSource ?? "—",
                ],
                [
                  t("Trạng thái", "Status"),
                  decisionStatus(detail.status).label,
                ],
                [
                  t("Kết quả", "Outcome"),
                  detail.outcome
                    ? detail.outcome === "achieved"
                      ? t("Đạt mục tiêu", "Achieved")
                      : t("Chưa đạt mục tiêu", "Missed")
                    : "—",
                ],
                [
                  t("Rà soát lúc", "Reviewed"),
                  detail.reviewedAt ? fmtTime(detail.reviewedAt) : "—",
                ],
              ]
            : []
        }
      />
    </React.Fragment>
  );
};

const OkrSection = ({ section }: { section: string }) => {
  const t = useT();
  const orgId = okrOrgId();
  const refData = useReferenceData(orgId, t);
  const [selectedObjective, setSelectedObjective] =
    useState<OkrObjective | null>(null);
  const [active, setActive] = useState(section);

  useEffect(() => {
    setActive(section);
  }, [section]);

  return (
    <React.Fragment>
      <div className="page-content">
        <div className="container-fluid">
          <BreadCrumb
            title={t("Chiến lược & OKR", "Strategy & OKR")}
            pageTitle={t("Điều hành", "Executive")}
          />
          <CrudToastContainer />
          <OkrDashboard />
          {active === "objectives" && (
            <ObjectivesView
              refData={refData}
              onSelect={objective => {
                setSelectedObjective(objective);
                setActive("key-results");
              }}
            />
          )}
          {active === "key-results" && (
            <KeyResultsView
              refData={refData}
              selected={selectedObjective}
              onSelect={setSelectedObjective}
            />
          )}
          {active === "cycles" && <CyclesView refData={refData} />}
          {active === "decisions" && <DecisionsView refData={refData} />}
        </div>
      </div>
    </React.Fragment>
  );
};

export default OkrSection;
