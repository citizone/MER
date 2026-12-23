"use client";
import { panelErrorTexts, settlePanelLoads } from "@/lib/mer/panelLoad";

import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import { matchesSearch } from "@/lib/mer/text";
import React, { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardBody, Input, Table } from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import { CrudDataTable, CrudRowActions } from "@/components/mer/shared/CrudDataTable";
import { CrudFormModal } from "@/components/mer/shared/CrudFormModal";
import { CrudToastContainer, notifyError, notifySuccess } from "@/components/mer/shared/CrudToast";
import { ErrorNotice, PanelErrorNotice, errText, fmtTime, fmtVnd } from "@/components/mer/shared";
import {
  assetsOrgId, checkDue, completeTicket, createAsset, createJournalProposal,
  createSchedule, createTicket, getDepreciation, idleAssets,
  lifecycleCost, listAssets, listJournalProposals, listSchedules, listTickets,
  lookupAssetByQr, maintenanceReminders, retireAsset, startTicket, updateAsset,
  type Asset, type DepreciationJournalProposal, type DepreciationSnapshot,
  type IdleAsset, type LifecycleCost, type MaintenanceReminder,
  type MaintenanceSchedule, type MaintenanceTicket,
} from "@/lib/mer/assets";
import {
  CODE_RE, ConfirmModal, DetailModal, DetailRows, KpiDashboard, StatusPill,
  ValidatedInput, countBy, newestFirst, sumBy,
  type ConfirmState,
} from "../documents/bizKit";

// Assets & maintenance: asset register CRUD with depreciation + lifecycle
// cost detail, maintenance ticket workflow, recurring schedules with due
// check, reminders, idle-asset alerts and depreciation journal proposals
// (proposals only — posting stays with accounting). Asset/ticket codes
// are the business identifiers shown.

const ASSET_STATUS = {
  active: { labelKey: "mer.assets.inUse", color: "success" as const },
  retired: { labelKey: "mer.assets.retired2", color: "secondary" as const },
};
const TICKET_STATUS = {
  reported: { labelKey: "mer.assets.reported2", color: "warning" as const },
  "in-progress": { labelKey: "mer.assets.inRepair", color: "info" as const },
  done: { labelKey: "mer.assets.done", color: "success" as const },
  cancelled: { labelKey: "mer.assets.cancelled", color: "danger" as const },
  proposed: { labelKey: "mer.assets.proposed", color: "info" as const },
  overdue: { labelKey: "mer.assets.overdue2", color: "danger" as const },
  "due-soon": { labelKey: "mer.assets.dueSoon", color: "warning" as const },
};

function useAssets() {
  const { t } = useTranslation();
  const orgId = assetsOrgId();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>([]);
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [a, t, s] = await Promise.all([
        listAssets(orgId, {}, 1, 100), listTickets(orgId, {}, 1, 100),
        listSchedules(orgId, {}, 1, 100),
      ]);
      setAssets(newestFirst(a.items));
      setTickets(newestFirst(t.items));
      setSchedules(newestFirst(s.items));
    } catch (e) {
      setError(errText(e, t("mer.assets.couldNotLoadAssets")));
    } finally { setLoading(false); }
  }, [orgId]);
  useEffect(() => { void load(); }, [load]);
  const assetName = useCallback(
    (id: string) => {
      const a = assets.find(x => x.id === id);
      return a ? `${a.code} · ${a.name}` : "—";
    }, [assets]);
  return { orgId, assets, tickets, schedules, loading, error, load, assetName };
}
type AssetsData = ReturnType<typeof useAssets>;

function Dashboard({ data }: { data: AssetsData }) {
  const { t } = useTranslation();
  const byStatus = countBy(data.tickets, t => t.status);
  return (
    <KpiDashboard
      kpis={[
        { label: t("mer.assets.assetsInUse"),
          value: data.assets.filter(a => a.status === "active").length, icon: "ri-archive-line", color: "primary" },
        { label: t("mer.assets.originalCost"),
          value: fmtVnd(sumBy(data.assets, a => a.purchasePrice)), icon: "ri-money-dollar-circle-line", color: "info" },
        { label: t("mer.assets.openMaintenanceTickets"),
          value: data.tickets.filter(t => t.status === "reported" || t.status === "in-progress").length,
          icon: "ri-tools-line", color: "warning" },
        { label: t("mer.assets.maintenanceCostSpent"),
          value: fmtVnd(sumBy(data.tickets.filter(t => t.status === "done"), t => t.cost)),
          icon: "ri-wallet-line", color: "success" },
      ]}
      chartTitle={t("mer.assets.maintenanceTicketsByStatus")}
      chart={["reported", "in-progress", "done", "cancelled"].map(k => ({
        label: t(TICKET_STATUS[k as keyof typeof TICKET_STATUS].labelKey),
        value: byStatus.get(k) ?? 0,
      }))}
    />
  );
}

const assetOptions = (assets: Asset[]) =>
  assets.filter(a => a.status === "active")
    .map(a => ({ value: a.id, label: `${a.code} · ${a.name}` }));

// ── Assets ──────────────────────────────────────────────────────────────────
const AssetsView = () => {
  const { t } = useTranslation();
  const data = useAssets();
  const { orgId, assets, loading, error, load } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [selected, setSelected] = useState<Asset | null>(null);
  const [depreciation, setDepreciation] = useState<DepreciationSnapshot | null>(null);
  const [lifecycle, setLifecycle] = useState<LifecycleCost | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [qrPayload, setQrPayload] = useState("");
  const [proposals, setProposals] = useState<DepreciationJournalProposal[]>([]);
  const [idle, setIdle] = useState<IdleAsset[]>([]);
  const [panelErrors, setPanelErrors] = useState<Record<string,string>>({});
  const filtered = assets.filter(a => (!status || a.status === status) &&
    matchesSearch(search, a.code, a.name, a.category, a.location));

  const loadExtras = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([
        listJournalProposals(orgId), idleAssets(orgId),
      ]);
      setProposals(newestFirst(p)); setIdle(i);
    } catch { setProposals([]); setIdle([]); }
  }, [orgId]);
  useEffect(() => { void loadExtras(); }, [loadExtras]);

  const openDetail = async (a: Asset) => {
    setSelected(a); setDepreciation(null); setLifecycle(null);
    const {errors} = await settlePanelLoads([
      { key: "depreciation", load: () => getDepreciation(orgId, a.id), apply: setDepreciation },
      { key: "lifecycle", load: () => lifecycleCost(orgId, a.id), apply: setLifecycle },
    ]);
    setPanelErrors(panelErrorTexts(errors, e => errText(e, t("mer.assets.couldNotLoadAssetDetail"))));
  };

  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />{Object.entries(panelErrors).map(([key,message]) => <PanelErrorNotice key={key} error={message} />)}
      <Dashboard data={data} />
      <Card><CardBody>
        <h5 className="card-title mb-3">{t("mer.assets.lookUpAssetByQrCode")}</h5>
        <div className="d-flex gap-2 flex-wrap align-items-end">
          <div style={{ minWidth: 320 }}>
            <ValidatedInput label={t("mer.assets.qrContentFromTheAssetLabel")}
              value={qrPayload} onChange={setQrPayload} />
          </div>
          <Button color="primary" className="mb-3" disabled={!qrPayload.trim()}
            onClick={async () => {
              try { void openDetail(await lookupAssetByQr(orgId, qrPayload.trim().replace(/\s+/g, " "))); }
              catch (e) { notifyError(e, t("mer.assets.invalidQrCodeOrAssetNotFound")); }
            }}>
            {t("mer.assets.lookUp")}
          </Button>
        </div>
      </CardBody></Card>
      <CrudDataTable
        title={t("mer.assets.fixedAssets")} loading={loading} rows={filtered}
        searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.assets.searchCodeNameCategoryLocation")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.assets.addAsset")}
        emptyTitle={t("mer.assets.noAssetsYet")}
        onRowClick={a => void openDetail(a)} rowKey={a => a.id}
        toolbar={
          <Input type="select" style={{ width: 210 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.assets.filterByStatus")}>
            <option value="">{t("mer.assets.allStatuses")}</option>
            <option value="active">{t("mer.assets.inUse")}</option>
            <option value="retired">{t("mer.assets.retired")}</option>
          </Input>
        }
        columns={[
          { key: "code", header: t("mer.assets.assetCode"), render: a => <span className="fw-medium">{a.code}</span> },
          { key: "name", header: t("mer.assets.asset"), render: a => a.name },
          { key: "category", header: t("mer.assets.category"), render: a => enumLabel(t, a.category) },
          { key: "location", header: t("mer.assets.location"), render: a => a.location ?? "—" },
          { key: "price", header: t("mer.assets.originalCost"), render: a => fmtVnd(a.purchasePrice) },
          { key: "status", header: t("mer.assets.status"), render: a => <StatusPill status={a.status} map={ASSET_STATUS} /> },
          { key: "actions", header: "", render: a => (
            <CrudRowActions actions={[
              { label: t("mer.assets.depreciationCost"), icon: "ri-eye-fill",
                onClick: () => void openDetail(a) },
              { label: t("mer.assets.edit"), icon: "ri-pencil-fill", onClick: () => setEditing(a) },
              { label: t("mer.assets.proposeDepreciationJournal"),
                icon: "ri-file-list-line", hidden: a.status !== "active",
                onClick: async () => {
                  try {
                    const period = new Date().toISOString().slice(0, 7);
                    await createJournalProposal(orgId, a.id, period);
                    notifySuccess(t("mer.assets.depreciationJournalProposedForAccounting"));
                    void loadExtras();
                  } catch (e) { notifyError(e); }
                } },
              { label: t("mer.assets.retireAsset"), icon: "ri-forbid-line",
                color: "danger", hidden: a.status !== "active",
                onClick: () => setConfirm({
                  title: t("mer.assets.retireThisAsset"),
                  message: `${a.code} · ${a.name}`,
                  confirmLabel: t("mer.assets.retire"), color: "danger",
                  onConfirm: async () => {
                    await retireAsset(orgId, a.id);
                    notifySuccess(t("mer.assets.assetRetired"));
                    void load();
                  },
                }) },
            ]} />
          ) },
        ]}
      />
      {idle.length > 0 && (
        <CrudDataTable
          title={t("mer.assets.idleAssets")}
          rows={idle} rowKey={i => i.code}
          emptyTitle={t("mer.assets.noIdleAssets")}
          columns={[
            { key: "code", header: t("mer.assets.assetCode"), render: i => <span className="fw-medium">{i.code}</span> },
            { key: "name", header: t("mer.assets.asset"), render: i => i.name },
            { key: "location", header: t("mer.assets.location"), render: i => i.location ?? "—" },
            { key: "idle", header: t("mer.assets.idleDays"), render: i => i.idleForDays },
            { key: "book", header: t("mer.assets.bookValue"), render: i => fmtVnd(i.bookValue) },
          ]}
        />
      )}
      {proposals.length > 0 && (
        <CrudDataTable
          title={t("mer.assets.depreciationJournalProposals")}
          rows={proposals} rowKey={p => p.id}
          emptyTitle={t("mer.assets.noProposalsYet")}
          columns={[
            { key: "asset", header: t("mer.assets.assetCode"), render: p => <span className="fw-medium">{p.assetCode}</span> },
            { key: "period", header: t("mer.assets.period"), render: p => p.period },
            { key: "amount", header: t("mer.assets.depreciationAmount"), render: p => fmtVnd(p.amount) },
            { key: "status", header: t("mer.assets.status"), render: p => <StatusPill status={p.status} map={TICKET_STATUS} /> },
            { key: "created", header: t("mer.assets.created"), render: p => fmtTime(p.createdAt) },
          ]}
        />
      )}
      <CrudFormModal isOpen={createOpen} title={t("mer.assets.addAsset")}
        submitLabel={t("mer.assets.addAsset")} onClose={() => setCreateOpen(false)}
        initialValues={{ code: "", name: "", category: "", purchasedAt: "",
          purchasePrice: "", depreciationMonths: "36", location: "" }}
        fields={[
          { name: "code", label: t("mer.assets.assetCode"), required: true, col: 4, pattern: CODE_RE,
            patternMessage: t("mer.assets.codeMayContainLettersDigitsDotsAnd") },
          { name: "name", label: t("mer.assets.assetName"), required: true, col: 8 },
          { name: "category", label: t("mer.assets.category2"), required: true, col: 6 },
          { name: "location", label: t("mer.assets.location2"), col: 6 },
          { name: "purchasedAt", label: t("mer.assets.purchaseInUseDate"),
            type: "date", required: true, col: 4 },
          { name: "purchasePrice", label: t("mer.assets.originalCost2"),
            type: "number", required: true, min: 0, col: 4 },
          { name: "depreciationMonths", label: t("mer.assets.depreciationLifeMonths"),
            type: "number", required: true, min: 1, max: 600, col: 4 },
        ]}
        onSubmit={async v => {
          await createAsset(orgId, {
            code: String(v.code), name: String(v.name), category: String(v.category),
            purchasedAt: new Date(String(v.purchasedAt)).getTime(),
            purchasePrice: Number(v.purchasePrice),
            depreciationMonths: Number(v.depreciationMonths),
            location: String(v.location) || undefined,
          });
          notifySuccess(t("mer.assets.assetAdded")); void load();
        }} />
      <CrudFormModal isOpen={!!editing} title={t("mer.assets.editAsset")}
        submitLabel={t("mer.assets.saveChanges")} onClose={() => setEditing(null)}
        initialValues={{ name: editing?.name ?? "", category: editing?.category ?? "",
          location: editing?.location ?? "" }}
        fields={[
          { name: "name", label: t("mer.assets.assetName"), required: true },
          { name: "category", label: t("mer.assets.category2"), required: true, col: 6 },
          { name: "location", label: t("mer.assets.location2"), col: 6 },
        ]}
        onSubmit={async v => {
          if (!editing) return;
          await updateAsset(orgId, editing.id, {
            name: String(v.name), category: String(v.category),
            location: String(v.location) || undefined,
          });
          notifySuccess(t("mer.assets.assetUpdated")); void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${selected.code} · ${selected.name}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.assets.category2"), selected.category],
            [t("mer.assets.location"), selected.location ?? "—"],
            [t("mer.assets.inUseSince"), fmtTime(selected.purchasedAt)],
            [t("mer.assets.originalCost"), fmtVnd(selected.purchasePrice)],
            [t("mer.assets.depreciationLife"),
              `${selected.depreciationMonths} ${t("mer.assets.months")}`],
            ...(depreciation ? [
              [t("mer.assets.monthlyDepreciation"), fmtVnd(depreciation.monthlyAmount)],
              [t("mer.assets.accumulatedDepreciation"), fmtVnd(depreciation.accumulated)],
              [t("mer.assets.bookValue"), fmtVnd(depreciation.bookValue)],
            ] as [string, React.ReactNode][] : []),
            ...(lifecycle ? [
              [t("mer.assets.lifetimeMaintenanceCost"), fmtVnd(lifecycle.maintenanceCost)],
              [t("mer.assets.totalCostOfOwnership"), fmtVnd(lifecycle.totalCostOfOwnership)],
              [t("mer.assets.costPerMonth"), fmtVnd(lifecycle.costPerMonth)],
            ] as [string, React.ReactNode][] : []),
            [t("mer.assets.status"), <StatusPill key="s" status={selected.status} map={ASSET_STATUS} />],
          ]} />
        )}
      </DetailModal>
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />
    </React.Fragment>
  );
};

// ── Maintenance tickets ─────────────────────────────────────────────────────
const MaintenanceView = () => {
  const { t } = useTranslation();
  const data = useAssets();
  const { orgId, assets, tickets, loading, error, load, assetName } = data;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<MaintenanceTicket | null>(null);
  const [completing, setCompleting] = useState<MaintenanceTicket | null>(null);
  const filtered = tickets.filter(t => (!status || t.status === status) &&
    matchesSearch(search, t.number, t.title, assetName(t.assetId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      <CrudDataTable
        title={t("mer.assets.maintenanceTickets")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.assets.searchTicketTitleAsset")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.assets.reportIssue")}
        emptyTitle={t("mer.assets.noMaintenanceTicketsYet")}
        onRowClick={setSelected} rowKey={t => t.id}
        toolbar={
          <Input type="select" style={{ width: 190 }} value={status}
            onChange={e => setStatus(e.target.value)}
            aria-label={t("mer.assets.filterByStatus")}>
            <option value="">{t("mer.assets.allStatuses")}</option>
            {Object.entries(TICKET_STATUS).slice(0, 4).map(([k, v]) => (
              <option key={k} value={k}>{t(v.labelKey)}</option>))}
          </Input>
        }
        columns={[
          { key: "number", header: t("mer.assets.ticketNo"), render: t => <span className="fw-medium">{t.number}</span> },
          { key: "asset", header: t("mer.assets.asset2"), render: t => assetName(t.assetId) },
          { key: "title", header: t("mer.assets.issue"), render: t => t.title },
          { key: "cost", header: t("mer.assets.repairCost"), render: t => (t.cost ? fmtVnd(t.cost) : "—") },
          { key: "reported", header: t("mer.assets.reported"), render: t => fmtTime(t.reportedAt) },
          { key: "status", header: t("mer.assets.status"), render: t => <StatusPill status={t.status} map={TICKET_STATUS} /> },
          { key: "actions", header: "", render: tRow => (
            <CrudRowActions actions={[
              { label: t("mer.assets.startRepair"), icon: "ri-tools-line",
                hidden: tRow.status !== "reported",
                onClick: async () => {
                  try {
                    await startTicket(orgId, tRow.id);
                    notifySuccess(t("mer.assets.repairStarted"));
                    void load();
                  } catch (e) { notifyError(e); }
                } },
              { label: t("mer.assets.completeRecordCost"),
                icon: "ri-checkbox-circle-line",
                hidden: tRow.status !== "in-progress" && tRow.status !== "reported",
                onClick: () => setCompleting(tRow) },
            ]} />
          ) },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.assets.reportMaintenanceIssue")}
        submitLabel={t("mer.assets.createTicket")} onClose={() => setCreateOpen(false)}
        initialValues={{ assetId: assetOptions(assets)[0]?.value ?? "", title: "",
          description: "", assigneeCode: "" }}
        fields={[
          { name: "assetId", label: t("mer.assets.asset2"), type: "select", required: true,
            options: assetOptions(assets),
            validate: v => (v ? null : t("mer.assets.addAnAssetFirst")) },
          { name: "title", label: t("mer.assets.issueMaintenanceTitle"), required: true },
          { name: "description", label: t("mer.assets.description"), type: "textarea" },
          { name: "assigneeCode", label: t("mer.assets.assigneeStaffCode") },
        ]}
        onSubmit={async v => {
          await createTicket(orgId, {
            assetId: String(v.assetId), title: String(v.title),
            description: String(v.description) || undefined,
            assigneeId: String(v.assigneeCode) || undefined,
          });
          notifySuccess(t("mer.assets.maintenanceTicketCreated"));
          void load();
        }} />
      <CrudFormModal isOpen={!!completing}
        title={t("mer.assets.completeRepair")}
        submitLabel={t("mer.assets.complete")} onClose={() => setCompleting(null)}
        initialValues={{ cost: "" }}
        fields={[
          { name: "cost", label: t("mer.assets.repairCost2"),
            type: "number", required: true, min: 0 },
        ]}
        onSubmit={async v => {
          if (!completing) return;
          await completeTicket(orgId, completing.id, Number(v.cost));
          notifySuccess(t("mer.assets.repairCompleted"));
          void load();
        }} />
      <DetailModal isOpen={!!selected}
        title={selected ? `${t("mer.assets.ticket")} ${selected.number}` : ""}
        onClose={() => setSelected(null)}>
        {selected && (
          <DetailRows rows={[
            [t("mer.assets.asset2"), assetName(selected.assetId)],
            [t("mer.assets.issue"), selected.title],
            [t("mer.assets.description2"), selected.description ?? "—"],
            [t("mer.assets.status"), <StatusPill key="s" status={selected.status} map={TICKET_STATUS} />],
            [t("mer.assets.repairCost"), selected.cost ? fmtVnd(selected.cost) : "—"],
            [t("mer.assets.reported"), fmtTime(selected.reportedAt)],
            [t("mer.assets.completed"), fmtTime(selected.completedAt)],
          ]} />
        )}
      </DetailModal>
    </React.Fragment>
  );
};

// ── Schedules + reminders ───────────────────────────────────────────────────
const SchedulesView = () => {
  const { t } = useTranslation();
  const data = useAssets();
  const { orgId, assets, schedules, loading, error, load, assetName } = data;
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [reminders, setReminders] = useState<MaintenanceReminder[]>([]);
  const loadReminders = useCallback(async () => {
    try { setReminders(await maintenanceReminders(orgId, 30)); }
    catch { setReminders([]); }
  }, [orgId]);
  useEffect(() => { void loadReminders(); }, [loadReminders]);
  const filtered = schedules.filter(s => matchesSearch(search, assetName(s.assetId)));
  return (
    <React.Fragment>
      <CrudToastContainer /><ErrorNotice error={error} />
      <Dashboard data={data} />
      {reminders.length > 0 && (
        <CrudDataTable
          title={t("mer.assets.maintenanceReminders")}
          rows={reminders} rowKey={r => `${r.assetCode}-${r.reason}`}
          emptyTitle={t("mer.assets.noReminders")}
          columns={[
            { key: "asset", header: t("mer.assets.asset2"),
              render: r => <span className="fw-medium">{r.assetCode} · {r.assetName}</span> },
            { key: "reason", header: t("mer.assets.reason"),
              render: r => r.reason === "usage"
                ? t("mer.assets.usageBased")
                : t("mer.assets.scheduleBased") },
            { key: "due", header: t("mer.assets.due"), render: r => fmtTime(r.dueAt) },
            { key: "severity", header: t("mer.assets.severity"),
              render: r => <StatusPill status={r.severity} map={TICKET_STATUS} /> },
          ]}
        />
      )}
      <CrudDataTable
        title={t("mer.assets.maintenanceSchedules")}
        loading={loading} rows={filtered} searchValue={search} onSearchChange={setSearch}
        searchPlaceholder={t("mer.assets.searchAsset")}
        onAdd={() => setCreateOpen(true)} addLabel={t("mer.assets.addSchedule")}
        emptyTitle={t("mer.assets.noMaintenanceSchedulesYet")}
        rowKey={s => s.id}
        toolbar={
          <Button color="light" onClick={async () => {
            try {
              const due = await checkDue(orgId);
              notifySuccess(t("mer.assets.dueCheckCompleteSchedulesDue", { v0: due.length }));
              void load(); void loadReminders();
            } catch (e) { notifyError(e); }
          }}>
            {t("mer.assets.checkDue")}
          </Button>
        }
        columns={[
          { key: "asset", header: t("mer.assets.asset2"), render: s => assetName(s.assetId) },
          { key: "interval", header: t("mer.assets.interval"),
            render: s => `${s.intervalMonths} ${t("mer.assets.months2")}` },
          { key: "next", header: t("mer.assets.nextDue"), render: s => fmtTime(s.nextDueAt) },
          { key: "last", header: t("mer.assets.lastDone"), render: s => fmtTime(s.lastDoneAt) },
          { key: "state", header: t("mer.assets.state"),
            render: s => s.nextDueAt < Date.now()
              ? <Badge color="danger">{t("mer.assets.overdue")}</Badge>
              : <Badge color="success">{t("mer.assets.onSchedule")}</Badge> },
        ]}
      />
      <CrudFormModal isOpen={createOpen} title={t("mer.assets.addMaintenanceSchedule")}
        submitLabel={t("mer.assets.addSchedule2")} onClose={() => setCreateOpen(false)}
        initialValues={{ assetId: assetOptions(assets)[0]?.value ?? "",
          intervalMonths: "6", firstDueAt: "" }}
        fields={[
          { name: "assetId", label: t("mer.assets.asset2"), type: "select", required: true,
            options: assetOptions(assets),
            validate: v => (v ? null : t("mer.assets.addAnAssetFirst")) },
          { name: "intervalMonths", label: t("mer.assets.intervalMonths"),
            type: "number", required: true, min: 1, max: 120, col: 6 },
          { name: "firstDueAt", label: t("mer.assets.firstDueDate"),
            type: "date", col: 6 },
        ]}
        onSubmit={async v => {
          await createSchedule(orgId, {
            assetId: String(v.assetId),
            intervalMonths: Number(v.intervalMonths),
            firstDueAt: v.firstDueAt ? new Date(String(v.firstDueAt)).getTime() : undefined,
          });
          notifySuccess(t("mer.assets.scheduleAdded"));
          void load(); void loadReminders();
        }} />
    </React.Fragment>
  );
};

const AssetsSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  return (
    <div className="page-content"><div className="container-fluid">
      <BreadCrumb title={t("mer.assets.assetsMaintenance")}
        pageTitle={t("mer.assets.operations")} />
      {(section === "assets" || section === "lookup" || section === "idle" ||
        section === "depreciation-journal-proposals") && <AssetsView />}
      {section === "maintenance" && <MaintenanceView />}
      {(section === "schedules" || section === "reminders") && <SchedulesView />}
    </div></div>
  );
};

export default AssetsSection;
