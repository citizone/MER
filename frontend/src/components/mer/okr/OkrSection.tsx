"use client";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Col,
  Input,
  Progress,
  Row,
} from "reactstrap";
import { EntityPage } from "@/components/mer/shared/EntityPage";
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
import { ErrorNotice, PanelErrorNotice, errText, fmtTime } from "@/components/mer/shared";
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
import { roundTo } from "@/lib/mer/core";

// ─────────────────────────────────────────────────────────────────────────────
// strategy-okr admin screens, rebuilt on the shared Velzon CRUD
// components: dashboard header with live KPI/charts, auto-search
// newest-first tables, popup create/edit/detail, progress bars for
// objectives/key results, and owner selects by employee name instead
// of raw record ids. Cycle labels (e.g. 2026-Q4) are business
// periods, shown as-is.
// ─────────────────────────────────────────────────────────────────────────────


type T = (key: string) => string;

const fmtLocale = (): string =>
  i18n.language?.startsWith("en") ? "en-US" : "vi-VN";

const str = (v: CrudFormValues[string]): string =>
  typeof v === "string" ? v : "";
const num = (v: CrudFormValues[string]): number => Number(str(v)) || 0;
const PAGE_SIZE = 20;
const includes = (haystack: string, needle: string) =>
  matchesSearch(needle, haystack);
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

const pct = (v: number): string => `${roundTo(v * 100, 1)}%`;

function ProgressCell({ value }: { value: number }) {
  const percent = roundTo(value * 100, 1);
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
      return UUID_RE.test(id) ? t("mer.okr.owner") : id;
    },
  };
}

const ownerOptions = (ref: ReferenceData, t: T) => [
  { value: "", label: t("mer.okr.selectOwner") },
  ...ref.employees.map(e => ({
    value: e.id,
    label: `${e.fullName} (${e.code})`,
  })),
];

function DetailPage({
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
    <EntityPage isOpen={title !== null} title={<>{title}</>} mode="view" onClose={onClose} footer={<>
        <Button color="light" onClick={onClose}>
          {t("mer.okr.close")}
        </Button>

    </>}>
        <dl className="row mb-0">
          {rows.map(([label, value]) => (
            <React.Fragment key={label}>
              <dt className="col-sm-4 text-muted fw-medium">{label}</dt>
              <dd className="col-sm-8">{value ?? "—"}</dd>
            </React.Fragment>
          ))}
        </dl>

    </EntityPage>
  );
}

const objectiveStatus = (
  t: T,
  status: OkrObjective["status"]
): { label: string; color: CrudBadgeColor } =>
  ({
    draft: { label: t("mer.okr.draft"), color: "secondary" as const },
    active: { label: t("mer.okr.active"), color: "info" as const },
    closed: { label: t("mer.okr.closed"), color: "dark" as const },
  })[status];

const directionLabel = (t: T, direction: string) =>
  direction === "decrease"
    ? t("mer.okr.decrease")
    : t("mer.okr.increase");

// ── Objectives ─────────────────────────────────────────────────────────────
const ObjectivesView = ({
  refData,
  onSelect,
}: {
  refData: ReferenceData;
  onSelect: (objective: OkrObjective) => void;
}) => {
  const { t } = useTranslation();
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
        errText(e, t("mer.okr.couldNotLoadObjectives"))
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
          ? t("mer.okr.objectiveActivated")
          : t("mer.okr.objectiveClosed")
      );
      void load();
    } catch (e) {
      notifyError(
        e,
        t("mer.okr.couldNotUpdateTheObjective")
      );
    }
  };

  const fields: CrudField[] = [
    {
      name: "title",
      label: t("mer.okr.objectiveTitle"),
      required: true,
      col: 8,
    },
    {
      name: "cycleId",
      label: t("mer.okr.cycle"),
      required: true,
      col: 4,
      placeholder: currentCycle(),
      pattern: /^\d{4}-Q[1-4]$/,
      patternMessage: t("mer.okr.cycleMustLookLike2026Q4"),
    },
    {
      name: "ownerId",
      label: t("mer.okr.owner"),
      type: "select",
      required: true,
      col: 6,
      options: ownerOptions(refData, t),
    },
    {
      name: "parentObjectiveId",
      label: t("mer.okr.parentObjective"),
      type: "select",
      col: 6,
      options: [
        { value: "", label: t("mer.okr.none") },
        ...items
          .filter(o => o.id !== editing?.id)
          .map(o => ({ value: o.id, label: o.title })),
      ],
    },
    {
      name: "direction",
      label: t("mer.okr.direction"),
      type: "select",
      col: 4,
      options: [
        { value: "increase", label: directionLabel(t, "increase") },
        { value: "decrease", label: directionLabel(t, "decrease") },
      ],
    },
    {
      name: "weight",
      label: t("mer.okr.weight"),
      type: "number",
      min: 0,
      step: "0.1",
      col: 4,
    },
    { name: "unit", label: t("mer.okr.unit"), col: 4 },
    { name: "description", label: t("mer.okr.description"), type: "textarea" },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.okr.objectives")}
        rows={pageRows}
        rowKey={o => o.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.okr.searchObjectivesOwners")}
        onAdd={() => {
          setEditing(null);
          setFormOpen(true);
        }}
        addLabel={t("mer.okr.addObjective")}
        emptyTitle={t("mer.okr.noObjectivesYet2")}
        onRowClick={setDetail}
        toolbar={
          <Input
            style={{ width: 150 }}
            value={cycleFilter}
            placeholder={t("mer.okr.filterByCycle")}
            aria-label={t("mer.okr.filterByCycle")}
            onChange={e => setCycleFilter(e.target.value)}
          />
        }
        columns={[
          {
            key: "title",
            header: t("mer.okr.objective"),
            render: o => (
              <div>
                <div className="fw-medium">{o.title}</div>
                {o.parentObjectiveId && (
                  <div className="text-muted fs-12">
                    {t("mer.okr.under")} {parentTitle(o.parentObjectiveId)}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: "cycle",
            header: t("mer.okr.cycle"),
            render: o => o.cycleId,
          },
          {
            key: "owner",
            header: t("mer.okr.owner"),
            render: o => refData.ownerName(o.ownerId),
          },
          {
            key: "weight",
            header: t("mer.okr.weight"),
            render: o => o.weight,
          },
          {
            key: "status",
            header: t("mer.okr.status"),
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
                    label: t("mer.okr.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(o),
                  },
                  {
                    label: t("mer.okr.viewKeyResults"),
                    icon: "ri-key-2-fill",
                    onClick: () => onSelect(o),
                  },
                  {
                    label: t("mer.okr.edit"),
                    icon: "ri-pencil-fill",
                    onClick: () => {
                      setEditing(o);
                      setFormOpen(true);
                    },
                  },
                  {
                    label: t("mer.okr.activate"),
                    icon: "ri-play-circle-fill",
                    color: "success",
                    hidden: o.status !== "draft",
                    onClick: () => void setStatus(o, "active"),
                  },
                  {
                    label: t("mer.okr.closeObjective"),
                    icon: "ri-stop-circle-fill",
                    hidden: o.status !== "active",
                    onClick: () => void setStatus(o, "closed"),
                  },
                  {
                    label: t("mer.okr.deleteObjective"),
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
            ? t("mer.okr.editObjective")
            : t("mer.okr.addObjective")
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
            notifySuccess(t("mer.okr.objectiveUpdated"));
          } else {
            await createObjective(orgId, body);
            notifySuccess(t("mer.okr.objectiveAdded"));
          }
          void load();
        }}
      />
      <DeleteConfirmModal
        isOpen={deleting !== null}
        title={t("mer.okr.deleteObjective2")}
        message={
          deleting
            ? t("mer.okr.objectiveWillBeDeleted", { v0: deleting.title })
            : ""
        }
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteObjective(orgId, deleting.id);
          notifySuccess(t("mer.okr.objectiveDeleted"));
          void load();
        }}
      />
      <DetailPage
        title={detail ? detail.title : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("mer.okr.cycle"), detail.cycleId],
                [t("mer.okr.owner"), refData.ownerName(detail.ownerId)],
                [
                  t("mer.okr.parentObjective"),
                  parentTitle(detail.parentObjectiveId),
                ],
                [
                  t("mer.okr.direction"),
                  directionLabel(t, detail.direction),
                ],
                [t("mer.okr.weight"), detail.weight],
                [t("mer.okr.unit"), detail.unit ?? "—"],
                [
                  t("mer.okr.status"),
                  objectiveStatus(t, detail.status).label,
                ],
                [t("mer.okr.description"), detail.description ?? "—"],
                [t("mer.okr.updated"), fmtTime(detail.updatedAt)],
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
  const { t } = useTranslation();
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
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});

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
      const {errors} = await settlePanelLoads([
        { key: "keyResults", load: () => listKeyResults(orgId, selected.id), apply: setItems },
        { key: "initiatives", load: () => listInitiatives(orgId, selected.id), apply: setInitiatives },
      ]);
      const texts = panelErrorTexts(errors, e => errText(e, t("mer.okr.couldNotLoadKeyResults")));
      if (texts.keyResults) setError(texts.keyResults);
      const {keyResults: _k, ...rest} = texts; setPanelErrors(rest);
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
      label: t("mer.okr.keyResultTitle"),
      required: true,
      col: 8,
    },
    { name: "unit", label: t("mer.okr.unit"), required: true, col: 4 },
    {
      name: "direction",
      label: t("mer.okr.direction"),
      type: "select",
      col: 4,
      options: [
        { value: "increase", label: directionLabel(t, "increase") },
        { value: "decrease", label: directionLabel(t, "decrease") },
      ],
    },
    {
      name: "baseline",
      label: t("mer.okr.baseline"),
      type: "number",
      step: "any",
      col: 4,
    },
    {
      name: "currentValue",
      label: t("mer.okr.currentValue"),
      type: "number",
      step: "any",
      col: 4,
    },
    {
      name: "target",
      label: t("mer.okr.target"),
      type: "number",
      step: "any",
      required: true,
      col: 4,
    },
    {
      name: "weight",
      label: t("mer.okr.weight"),
      type: "number",
      min: 0,
      step: "0.1",
      col: 4,
    },
    ...(editing
      ? [
          {
            name: "targetChangeReason",
            label: t("mer.okr.reasonForTargetChangeIfChanged"),
            col: 8,
          },
        ]
      : []),
  ];

  const checkInFields: CrudField[] = [
    {
      name: "value",
      label: t("mer.okr.recordedValue"),
      type: "number",
      step: "any",
      required: true,
      col: 6,
    },
    {
      name: "confidence",
      label: t("mer.okr.confidence"),
      type: "number",
      min: 0,
      max: 100,
      required: true,
      col: 6,
    },
    {
      name: "note",
      label: t("mer.okr.progressNote"),
      type: "textarea",
    },
    { name: "blocker", label: t("mer.okr.blockerIfAny") },
  ];

  const initiativeStatus = (
    status: OkrInitiative["status"]
  ): { label: string; color: CrudBadgeColor } =>
    ({
      planned: {
        label: t("mer.okr.planned"),
        color: "secondary" as const,
      },
      "in-progress": {
        label: t("mer.okr.inProgress"),
        color: "info" as const,
      },
      done: { label: t("mer.okr.done"), color: "success" as const },
      dropped: { label: t("mer.okr.dropped"), color: "dark" as const },
    })[status];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      {Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} />)}
      <CrudDataTable
        title={
          selected
            ? t("mer.okr.keyResults2", { v0: selected.title })
            : t("mer.okr.keyResults3")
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
        searchPlaceholder={t("mer.okr.searchKeyResults")}
        onAdd={
          selected
            ? () => {
                setEditing(null);
                setFormOpen(true);
              }
            : undefined
        }
        addLabel={t("mer.okr.addKeyResult")}
        emptyTitle={
          selected
            ? t("mer.okr.thisObjectiveHasNoKeyResultsYet")
            : t("mer.okr.selectAnObjectiveToViewItsKeyResults")
        }
        onRowClick={kr => void openDetail(kr)}
        toolbar={
          <Input
            type="select"
            style={{ width: 280 }}
            value={selected?.id ?? ""}
            aria-label={t("mer.okr.objective")}
            onChange={e =>
              onSelect(objectives.find(o => o.id === e.target.value) ?? null)
            }
          >
            <option value="">
              {t("mer.okr.selectObjective")}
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
            header: t("mer.okr.keyResult"),
            render: kr => <span className="fw-medium">{kr.title}</span>,
          },
          {
            key: "values",
            header: t("mer.okr.currentTarget"),
            render: kr =>
              `${kr.currentValue.toLocaleString(fmtLocale())} / ${kr.target.toLocaleString(fmtLocale())} ${kr.unit}`,
          },
          {
            key: "baseline",
            header: t("mer.okr.baseline2"),
            render: kr => `${kr.baseline.toLocaleString(fmtLocale())} ${kr.unit}`,
          },
          {
            key: "progress",
            header: t("mer.okr.progress"),
            render: kr => <ProgressCell value={krProgress(kr)} />,
          },
          {
            key: "weight",
            header: t("mer.okr.weight"),
            render: kr => kr.weight,
          },
          {
            key: "actions",
            header: "",
            render: kr => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.okr.detailsCheckInHistory"),
                    icon: "ri-eye-fill",
                    onClick: () => void openDetail(kr),
                  },
                  {
                    label: t("mer.okr.recordCheckIn"),
                    icon: "ri-progress-3-fill",
                    color: "success",
                    onClick: () => setCheckingIn(kr),
                  },
                  {
                    label: t("mer.okr.edit"),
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
          title={t("mer.okr.initiatives")}
          rows={initiatives}
          rowKey={i => i.id}
          total={initiatives.length}
          pageSize={Math.max(initiatives.length, 1)}
          onAdd={() => setInitiativeFormOpen(true)}
          addLabel={t("mer.okr.addInitiative")}
          emptyTitle={t("mer.okr.noInitiativesYet")}
          columns={[
            {
              key: "title",
              header: t("mer.okr.initiative"),
              render: i => <span className="fw-medium">{i.title}</span>,
            },
            {
              key: "owner",
              header: t("mer.okr.owner"),
              render: i => refData.ownerName(i.ownerId),
            },
            {
              key: "status",
              header: t("mer.okr.status"),
              render: i => {
                const s = initiativeStatus(i.status);
                return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
              },
            },
            {
              key: "linked",
              header: t("mer.okr.linkedWork"),
              render: i =>
                i.linkedProjectId || i.linkedTaskId || i.linkedCampaignId
                  ? t("mer.okr.linked")
                  : "—",
            },
          ]}
        />
      )}
      <CrudFormModal
        isOpen={formOpen}
        title={
          editing
            ? t("mer.okr.editKeyResult")
            : t("mer.okr.addKeyResult")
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
              t("mer.okr.keyResultUpdated")
            );
          } else if (selected) {
            await createKeyResult(orgId, selected.id, body);
            notifySuccess(t("mer.okr.keyResultAdded"));
          }
          void load();
        }}
      />
      <CrudFormModal
        isOpen={checkingIn !== null}
        title={
          checkingIn
            ? t("mer.okr.checkIn", { v0: checkingIn.title })
            : ""
        }
        fields={checkInFields}
        initialValues={{
          value: checkingIn ? String(checkingIn.currentValue) : "",
          confidence: "70",
          note: "",
          blocker: "",
        }}
        submitLabel={t("mer.okr.record")}
        onClose={() => setCheckingIn(null)}
        onSubmit={async values => {
          if (!checkingIn) return;
          await createCheckIn(orgId, checkingIn.id, {
            value: num(values.value),
            confidence: num(values.confidence) / 100,
            note: str(values.note) || undefined,
            blocker: str(values.blocker) || undefined,
          });
          notifySuccess(t("mer.okr.checkInRecorded"));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={initiativeFormOpen}
        title={t("mer.okr.addInitiative2")}
        fields={[
          {
            name: "title",
            label: t("mer.okr.initiativeTitle"),
            required: true,
          },
          {
            name: "ownerId",
            label: t("mer.okr.owner"),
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
          notifySuccess(t("mer.okr.initiativeAdded"));
          void load();
        }}
      />
      <DetailPage
        title={detail ? detail.title : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [
                  t("mer.okr.currentTarget"),
                  `${detail.currentValue.toLocaleString(fmtLocale())} / ${detail.target.toLocaleString(fmtLocale())} ${detail.unit}`,
                ],
                [
                  t("mer.okr.baseline"),
                  `${detail.baseline.toLocaleString(fmtLocale())} ${detail.unit}`,
                ],
                [t("mer.okr.progress"), pct(krProgress(detail))],
                [
                  t("mer.okr.direction"),
                  directionLabel(t, detail.direction),
                ],
                [t("mer.okr.weight"), detail.weight],
                [
                  t("mer.okr.targetHistory"),
                  detail.targetHistory.length === 0
                    ? "—"
                    : detail.targetHistory
                        .map(
                          h =>
                            `${h.target.toLocaleString(fmtLocale())} ${detail.unit} — ${h.reason} (${fmtTime(h.changedAt)})`
                        )
                        .join("; "),
                ],
                [
                  t("mer.okr.checkInHistory"),
                  checkIns.length === 0
                    ? t("mer.okr.noCheckInsYet")
                    : checkIns
                        .map(
                          c =>
                            `${c.value.toLocaleString(fmtLocale())} ${detail.unit} · ${t("mer.okr.confidence2")} ${pct(c.confidence)} (${fmtTime(c.createdAt)})${c.note ? ` — ${c.note}` : ""}${c.blocker ? ` · ${t("mer.okr.blocker")} ${c.blocker}` : ""}`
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
  const { t } = useTranslation();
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
            t("mer.okr.couldNotLoadTheCycleScorecard")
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
      (scorecard?.objectives ?? []).filter(entry =>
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
        <Col md={4} sm={6} className="d-flex">
          <Card className="card-animate mer-kpi-card h-100 w-100 mb-0">
            <CardBody>
              <p className="text-uppercase fw-medium text-muted mb-0 fs-12 mer-kpi-label">
                {t("mer.okr.overallCycleProgress")}
              </p>
              <h4 className="fs-22 fw-semibold mb-2 mt-2 mer-kpi-value">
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
                  ? t("mer.okr.objectivesInCycle", { v0: scorecard.objectives.length, v1: scorecard.cycleId })
                  : t("mer.okr.noCycleDataYet")}
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      <CrudDataTable
        title={t("mer.okr.cycleScorecard")}
        rows={pageRows}
        rowKey={entry => entry.objective.id}
        loading={loading}
        total={entries.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.okr.searchObjectivesOwners")}
        emptyTitle={t("mer.okr.noObjectivesInThisCycleYet")}
        toolbar={
          <div className="d-flex gap-2">
            <Input
              style={{ width: 140 }}
              value={cycleId}
              placeholder={currentCycle()}
              aria-label={t("mer.okr.cycle")}
              onChange={e => setCycleId(e.target.value)}
            />
            <Button color="primary" onClick={() => void load(cycleId)}>
              {t("mer.okr.viewScorecard")}
            </Button>
          </div>
        }
        columns={[
          {
            key: "objective",
            header: t("mer.okr.objective"),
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
            header: t("mer.okr.progress"),
            render: entry => <ProgressCell value={entry.progress} />,
          },
          {
            key: "krs",
            header: t("mer.okr.keyResults"),
            render: entry =>
              entry.keyResults.length === 0 ? (
                <span className="text-muted">{t("mer.okr.noneYet")}</span>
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
            header: t("mer.okr.status"),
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
  const { t } = useTranslation();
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
      open: { label: t("mer.okr.open"), color: "info" as const },
      continued: {
        label: t("mer.okr.continued"),
        color: "primary" as const,
      },
      adjusted: {
        label: t("mer.okr.adjusted"),
        color: "warning" as const,
      },
      stopped: { label: t("mer.okr.stopped"), color: "danger" as const },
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
          t("mer.okr.couldNotLoadTheDecisionLog")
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
      label: t("mer.okr.decisionTitle"),
      required: true,
      col: 8,
    },
    {
      name: "reviewCycle",
      label: t("mer.okr.reviewCycle"),
      required: true,
      col: 4,
      placeholder: currentCycle(),
      pattern: /^\d{4}-Q[1-4]$/,
      patternMessage: t("mer.okr.reviewCycleMustLookLike2026Q4"),
    },
    {
      name: "ownerId",
      label: t("mer.okr.owner"),
      type: "select",
      required: true,
      col: 6,
      options: ownerOptions(refData, t),
    },
    {
      name: "kpiMetric",
      label: t("mer.okr.relatedMetric"),
      required: true,
      col: 6,
      helpText: t("mer.okr.aDecisionMustTrackAgainstAMetricSo"),
    },
    {
      name: "hypothesis",
      label: t("mer.okr.hypothesis"),
      type: "textarea",
    },
    {
      name: "evidenceSource",
      label: t("mer.okr.evidenceSource"),
    },
  ];

  const reviewFields: CrudField[] = [
    {
      name: "status",
      label: t("mer.okr.reviewOutcome"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "continued", label: t("mer.okr.continue") },
        { value: "adjusted", label: t("mer.okr.adjust") },
        { value: "stopped", label: t("mer.okr.stop") },
      ],
    },
    {
      name: "outcome",
      label: t("mer.okr.outcomeVsTarget"),
      type: "select",
      required: true,
      col: 6,
      options: [
        { value: "achieved", label: t("mer.okr.achieved") },
        { value: "missed", label: t("mer.okr.missed") },
      ],
    },
    {
      name: "note",
      label: t("mer.okr.reviewNote"),
      type: "textarea",
    },
  ];

  return (
    <React.Fragment>
      <ErrorNotice error={error} />
      <CrudDataTable
        title={t("mer.okr.decisionLog")}
        rows={pageRows}
        rowKey={d => d.id}
        loading={loading}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("mer.okr.searchDecisionsOwners")}
        onAdd={() => setFormOpen(true)}
        addLabel={t("mer.okr.addDecision")}
        emptyTitle={t("mer.okr.noDecisionsYet")}
        onRowClick={setDetail}
        columns={[
          {
            key: "title",
            header: t("mer.okr.decision"),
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
            header: t("mer.okr.owner"),
            render: d => refData.ownerName(d.ownerId),
          },
          {
            key: "cycle",
            header: t("mer.okr.reviewCycle"),
            render: d => d.reviewCycle,
          },
          {
            key: "status",
            header: t("mer.okr.status"),
            render: d => {
              const s = decisionStatus(d.status);
              return <StatusBadge color={s.color}>{s.label}</StatusBadge>;
            },
          },
          {
            key: "outcome",
            header: t("mer.okr.outcome"),
            render: d =>
              d.outcome ? (
                <StatusBadge
                  color={d.outcome === "achieved" ? "success" : "danger"}
                >
                  {d.outcome === "achieved"
                    ? t("mer.okr.achieved")
                    : t("mer.okr.missed2")}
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
                    label: t("mer.okr.viewDetails"),
                    icon: "ri-eye-fill",
                    onClick: () => setDetail(d),
                  },
                  {
                    label: t("mer.okr.reviewDecision"),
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
        title={t("mer.okr.addDecision")}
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
          notifySuccess(t("mer.okr.decisionAdded"));
          void load();
        }}
      />
      <CrudFormModal
        isOpen={reviewing !== null}
        title={
          reviewing
            ? t("mer.okr.review", { v0: reviewing.title })
            : ""
        }
        fields={reviewFields}
        initialValues={{ status: "continued", outcome: "achieved", note: "" }}
        submitLabel={t("mer.okr.saveReview")}
        onClose={() => setReviewing(null)}
        onSubmit={async values => {
          if (!reviewing) return;
          await reviewDecision(orgId, reviewing.id, {
            status: str(values.status) as DecisionRecord["status"],
            outcome: str(values.outcome) as NonNullable<
              DecisionRecord["outcome"]
            >,
          });
          notifySuccess(
            t("mer.okr.decisionReviewSaved")
          );
          void load();
        }}
      />
      <DetailPage
        title={detail ? detail.title : null}
        onClose={() => setDetail(null)}
        rows={
          detail
            ? [
                [t("mer.okr.owner"), refData.ownerName(detail.ownerId)],
                [t("mer.okr.reviewCycle"), detail.reviewCycle],
                [
                  t("mer.okr.relatedMetric"),
                  detail.kpiMetric ?? "—",
                ],
                [t("mer.okr.hypothesis"), detail.hypothesis ?? "—"],
                [
                  t("mer.okr.evidenceSource"),
                  detail.evidenceSource ?? "—",
                ],
                [
                  t("mer.okr.status"),
                  decisionStatus(detail.status).label,
                ],
                [
                  t("mer.okr.outcome"),
                  detail.outcome
                    ? detail.outcome === "achieved"
                      ? t("mer.okr.achieved")
                      : t("mer.okr.missed")
                    : "—",
                ],
                [
                  t("mer.okr.reviewed"),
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
  const { t } = useTranslation();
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
            title={t("mer.okr.strategyOKR")}
            pageTitle={t("mer.okr.executive")}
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
