"use client";

// marketing-automation admin (Velzon views): KPI dashboard + chart from
// real campaign data, campaign CRUD with lifecycle actions, automation
// journeys / outbound messages / personal offers, vouchers, flash
// sales, abandoned carts and the promotion evaluator. Message sending
// is a provider seam — queued messages are shown honestly as awaiting
// a messaging provider, never as sent.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { enumLabel } from "@/lib/mer/systemLabels";
import type { TFunction } from "i18next";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Col,
  FormGroup,
  Input,
  Label,
  Nav,
  NavItem,
  NavLink,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import BreadCrumb from "@/components/Common/BreadCrumb";
import {
  ErrorNotice,
  errText,
  fmtNum,
  fmtTime,
  fmtVnd,
  numberLocale,
  useOrgId,
} from "@/components/mer/shared";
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
import {
  BarChartCard,
  DetailPage,
  FieldList,
  KpiRow,
  lastDaysSeries,
  matches,
  newestFirst,
  pageSlice,
} from "./ModuleKit";
import { roundTo } from "@/lib/mer/core";
import {
  activateCampaign,
  confirmReservation,
  createCampaign,
  createFlashItem,
  createJourney,
  createPersonalOffer,
  createVoucher,
  disableVoucher,
  dispatchMessage,
  endCampaign,
  evaluatePromotions,
  getCampaignBudgetLog,
  listCampaigns,
  listCarts,
  listFlashItems,
  listJourneys,
  listOutboundMessages,
  listPersonalOffers,
  listRedemptions,
  listVouchers,
  marketingOrgId,
  pauseCampaign,
  recordCartActivity,
  redeemVoucher,
  releaseReservation,
  reserveFlashItem,
  runCartReminders,
  runDueJourneys,
  updateCampaign,
  type CampaignStatus,
  type CartSession,
  type FlashReservation,
  type FlashSaleItem,
  type Journey,
  type JourneyTrigger,
  type MessageChannel,
  type OutboundMessage,
  type PersonalOffer,
  type PromoCampaign,
  type PromotionEvaluation,
  type PromotionUsage,
  type Voucher,
  type VoucherRedemption,
} from "@/lib/mer/marketing";

const campaignStatus = (
  t: TFunction
): Record<CampaignStatus, { label: string; color: CrudBadgeColor }> => ({
  draft: { label: t("mer.marketing.draft"), color: "secondary" },
  active: { label: t("mer.marketing.active"), color: "success" },
  paused: { label: t("mer.marketing.paused"), color: "warning" },
  ended: { label: t("mer.marketing.ended"), color: "dark" },
});
const triggerLabel = (t: TFunction): Record<JourneyTrigger, string> => ({
  "cart-abandoned": t("mer.marketing.cartAbandoned"),
  "first-purchase": t("mer.marketing.firstPurchase"),
  "inactive-30d": t("mer.marketing.inactive30Days"),
  birthday: t("mer.marketing.birthday"),
  "order-delivered": t("mer.marketing.orderDelivered"),
});
const channelLabel = (t: TFunction): Record<MessageChannel, string> => ({
  sms: "SMS",
  email: "Email",
  zalo: "Zalo",
  push: t("mer.marketing.push"),
});
const dateInput = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const num = (v: string | boolean | undefined) => Number(v ?? 0) || 0;
const optNum = (v: string | boolean | undefined) =>
  v === undefined || v === "" ? undefined : Number(v);

function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const { t } = useTranslation();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await loader());
      setError(null);
    } catch (e) {
      setError(errText(e, t("mer.marketing.couldNotLoadData")));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload };
}

function CampaignsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(marketingOrgId);
  const [tab, setTab] = useState<
    "campaigns" | "journeys" | "messages" | "offers"
  >("campaigns");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PromoCampaign | null>(null);
  const [detail, setDetail] = useState<PromoCampaign | null>(null);
  const [budgetLog, setBudgetLog] = useState<PromotionUsage[]>([]);
  const [ending, setEnding] = useState<PromoCampaign | null>(null);

  const { data, error, loading, reload } = useLoad(async () => {
    const [campaigns, journeys, messages, offers] = await Promise.all([
      listCampaigns(orgId, {}, 1, 100),
      listJourneys(orgId),
      listOutboundMessages(orgId),
      listPersonalOffers(orgId),
    ]);
    return { campaigns: campaigns.items, journeys, messages, offers };
  }, [orgId]);
  const campaigns = useMemo(
    () => newestFirst(data?.campaigns ?? [], c => c.createdAt),
    [data]
  );
  const journeys = useMemo(
    () => newestFirst(data?.journeys ?? [], j => j.createdAt),
    [data]
  );
  const messages = useMemo(
    () => newestFirst(data?.messages ?? [], m => m.createdAt),
    [data]
  );
  const offers = useMemo(
    () => newestFirst(data?.offers ?? [], o => o.createdAt),
    [data]
  );
  const filtered = campaigns.filter(
    c =>
      (!statusFilter || c.status === statusFilter) &&
      matches(search, c.name, c.channels.join(" "))
  );
  const series = lastDaysSeries(campaigns, c => c.createdAt);
  const awaiting = messages.filter(
    m => m.status === "awaiting-messaging-provider"
  ).length;

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      notifySuccess(ok);
      await reload();
    } catch (e) {
      notifyError(e);
    }
  };
  const openDetail = async (c: PromoCampaign) => {
    setDetail(c);
    setBudgetLog([]);
    try {
      setBudgetLog((await getCampaignBudgetLog(orgId, c.id, 1, 20)).items);
    } catch {
      /* log optional */
    }
  };

  const campaignFields: CrudField[] = [
    {
      name: "name",
      label: t("mer.marketing.campaignName"),
      required: true,
      col: 8,
    },
    {
      name: "type",
      label: t("mer.marketing.type"),
      type: "select",
      col: 4,
      options: [
        { value: "promotion", label: t("mer.marketing.promotion") },
        { value: "flash-sale", label: t("mer.common.flashSale") },
      ],
    },
    {
      name: "channels",
      label: t("mer.marketing.channelsCommaSeparated"),
      col: 6,
      placeholder: "pos, online",
    },
    {
      name: "priority",
      label: t("mer.marketing.priority"),
      type: "number",
      min: 0,
      col: 3,
    },
    {
      name: "budgetCap",
      label: t("mer.marketing.budgetCapVnd"),
      type: "number",
      min: 0,
      col: 3,
    },
    {
      name: "startsAt",
      label: t("mer.marketing.startDate"),
      type: "date",
      required: true,
      col: 6,
    },
    {
      name: "endsAt",
      label: t("mer.marketing.endDate"),
      type: "date",
      required: true,
      col: 6,
      validate: (v, values) =>
        v && String(values.startsAt) && v < String(values.startsAt)
          ? t("mer.marketing.endDateMustBeAfterStartDate")
          : null,
    },
    {
      name: "ruleKind",
      label: t("mer.marketing.discountKind"),
      type: "select",
      col: 4,
      options: [
        { value: "percent", label: t("mer.marketing.percentOff") },
        { value: "fixed", label: t("mer.marketing.fixedAmount") },
      ],
    },
    {
      name: "ruleValue",
      label: t("mer.marketing.discountOrVnd"),
      type: "number",
      required: true,
      min: 1,
      col: 4,
      validate: (v, values) =>
        values.ruleKind === "percent" && Number(v) > 100
          ? t("mer.marketing.percentOffCannotExceed100")
          : null,
    },
    {
      name: "minSubtotal",
      label: t("mer.marketing.minimumSubtotalVnd"),
      type: "number",
      min: 0,
      col: 4,
    },
    {
      name: "stackable",
      label: t("mer.marketing.stackableWithOtherPromotions"),
      type: "checkbox",
      col: 12,
    },
  ];
  const submitCampaign = async (v: CrudFormValues) => {
    const body = {
      name: String(v.name),
      type: v.type as PromoCampaign["type"],
      channels: String(v.channels ?? "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean),
      startsAt: new Date(String(v.startsAt)).getTime(),
      endsAt: new Date(String(v.endsAt)).getTime(),
      priority: num(v.priority),
      budgetCap: optNum(v.budgetCap),
      stackable: v.stackable === true,
      rules: [
        {
          kind: v.ruleKind as "percent" | "fixed",
          percentOff: v.ruleKind === "percent" ? num(v.ruleValue) : undefined,
          fixedOff: v.ruleKind === "fixed" ? num(v.ruleValue) : undefined,
          minSubtotal: optNum(v.minSubtotal),
        },
      ],
    };
    if (editing) await updateCampaign(orgId, editing.id, body);
    else await createCampaign(orgId, body);
    notifySuccess(t("mer.marketing.campaignSaved"));
    await reload();
  };

  return (
    <React.Fragment>
      <KpiRow
        kpis={[
          {
            label: t("mer.marketing.activeCampaigns"),
            value: fmtNum(campaigns.filter(c => c.status === "active").length),
            icon: "ri-megaphone-line",
            color: "primary",
            hint: `${fmtNum(campaigns.length)} ${t("mer.marketing.campaigns")}`,
          },
          {
            label: t("mer.marketing.budgetSpent"),
            value: fmtVnd(campaigns.reduce((s, c) => s + c.budgetSpent, 0)),
            icon: "ri-wallet-3-line",
            color: "success",
          },
          {
            label: t("mer.marketing.automationJourneys"),
            value: fmtNum(journeys.filter(j => j.status === "active").length),
            icon: "ri-route-line",
            color: "info",
            hint: `${fmtNum(offers.length)} ${t("mer.marketing.personalOffers")}`,
          },
          {
            label: t("mer.marketing.messagesAwaitingProvider"),
            value: fmtNum(awaiting),
            icon: "ri-send-plane-line",
            color: "warning",
            hint: t("mer.marketing.messagingProviderNotConnected"),
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.marketing.campaignsCreatedLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.marketing.campaigns2")}
      />
      <Card>
        <CardBody>
          <Nav pills className="mb-3">
            {(
              [
                ["campaigns", t("mer.marketing.campaigns2")],
                ["journeys", t("mer.marketing.journeys")],
                ["messages", t("mer.marketing.outboundMessages")],
                ["offers", t("mer.marketing.personalOffers2")],
              ] as const
            ).map(([key, label]) => (
              <NavItem key={key}>
                <NavLink
                  href="#"
                  className={tab === key ? "active" : ""}
                  onClick={e => {
                    e.preventDefault();
                    setTab(key);
                    setPage(1);
                    setSearch("");
                  }}
                >
                  {label}
                </NavLink>
              </NavItem>
            ))}
          </Nav>
          {tab === "campaigns" && (
            <CrudDataTable
              title={t("mer.marketing.campaigns3")}
              loading={loading}
              rows={pageSlice(filtered, page)}
              total={filtered.length}
              page={page}
              pageSize={10}
              onPageChange={setPage}
              searchValue={search}
              onSearchChange={v => {
                setSearch(v);
                setPage(1);
              }}
              searchPlaceholder={t("mer.marketing.searchNameChannel")}
              onAdd={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              addLabel={t("mer.marketing.addCampaign")}
              toolbar={
                <Input
                  type="select"
                  style={{ width: 180 }}
                  value={statusFilter}
                  onChange={e => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("mer.marketing.allStatuses")}</option>
                  {Object.entries(campaignStatus(t)).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Input>
              }
              rowKey={c => c.id}
              onRowClick={c => void openDetail(c)}
              emptyTitle={t("mer.marketing.noCampaignsYet")}
              columns={[
                {
                  key: "name",
                  header: t("mer.marketing.campaign"),
                  render: c => (
                    <div>
                      <div className="fw-medium">{c.name}</div>
                      <div className="text-muted fs-12">
                        {c.channels.join(", ") || "—"}
                      </div>
                    </div>
                  ),
                },
                {
                  key: "period",
                  header: t("mer.marketing.period"),
                  render: c =>
                    `${new Date(c.startsAt).toLocaleDateString(numberLocale())} – ${new Date(c.endsAt).toLocaleDateString(numberLocale())}`,
                },
                {
                  key: "budget",
                  header: t("mer.marketing.budgetSpent"),
                  render: c =>
                    `${fmtVnd(c.budgetSpent)}${c.budgetCap ? ` / ${fmtVnd(c.budgetCap)}` : ""}`,
                },
                {
                  key: "status",
                  header: t("mer.marketing.status"),
                  render: c => (
                    <StatusBadge color={campaignStatus(t)[c.status].color}>
                      {campaignStatus(t)[c.status].label}
                    </StatusBadge>
                  ),
                },
                {
                  key: "actions",
                  header: "",
                  render: c => (
                    <CrudRowActions
                      actions={[
                        {
                          label: t("mer.marketing.viewDetails"),
                          icon: "ri-eye-line",
                          onClick: () => void openDetail(c),
                        },
                        {
                          label: t("mer.marketing.edit"),
                          icon: "ri-pencil-line",
                          onClick: () => {
                            setEditing(c);
                            setFormOpen(true);
                          },
                        },
                        {
                          label: t("mer.marketing.activate"),
                          icon: "ri-play-line",
                          hidden: c.status === "active" || c.status === "ended",
                          onClick: () =>
                            void act(
                              () => activateCampaign(orgId, c.id),
                              t("mer.marketing.campaignActivated")
                            ),
                        },
                        {
                          label: t("mer.marketing.pause"),
                          icon: "ri-pause-line",
                          hidden: c.status !== "active",
                          onClick: () =>
                            void act(
                              () => pauseCampaign(orgId, c.id),
                              t("mer.marketing.campaignPaused")
                            ),
                        },
                        {
                          label: t("mer.marketing.end"),
                          icon: "ri-stop-line",
                          color: "danger",
                          hidden: c.status === "ended",
                          onClick: () => setEnding(c),
                        },
                      ]}
                    />
                  ),
                },
              ]}
            />
          )}
          {tab === "journeys" && (
            <JourneysTab
              orgId={orgId}
              journeys={journeys}
              loading={loading}
              reload={reload}
            />
          )}
          {tab === "messages" && (
            <MessagesTab
              orgId={orgId}
              messages={messages}
              loading={loading}
              reload={reload}
            />
          )}
          {tab === "offers" && (
            <OffersTab
              orgId={orgId}
              offers={offers}
              loading={loading}
              reload={reload}
            />
          )}
        </CardBody>
      </Card>

      <CrudFormModal
        isOpen={formOpen}
        size="lg"
        title={
          editing
            ? t("mer.marketing.editCampaign")
            : t("mer.marketing.addCampaign")
        }
        fields={campaignFields}
        initialValues={
          editing
            ? {
                name: editing.name,
                type: editing.type,
                channels: editing.channels.join(", "),
                priority: String(editing.priority),
                budgetCap: editing.budgetCap ? String(editing.budgetCap) : "",
                startsAt: dateInput(editing.startsAt),
                endsAt: dateInput(editing.endsAt),
                ruleKind:
                  editing.rules[0]?.kind === "fixed" ? "fixed" : "percent",
                ruleValue: String(
                  editing.rules[0]?.percentOff ??
                    editing.rules[0]?.fixedOff ??
                    ""
                ),
                minSubtotal: editing.rules[0]?.minSubtotal
                  ? String(editing.rules[0].minSubtotal)
                  : "",
                stackable: editing.stackable,
              }
            : {
                type: "promotion",
                ruleKind: "percent",
                priority: "0",
                startsAt: dateInput(Date.now()),
                endsAt: dateInput(Date.now() + 30 * 86400000),
              }
        }
        onClose={() => setFormOpen(false)}
        onSubmit={submitCampaign}
      />
      <DeleteConfirmModal
        isOpen={!!ending}
        title={t("mer.marketing.endCampaign")}
        confirmLabel={t("mer.marketing.end")}
        message={
          ending
            ? t("mer.marketing.campaignWillStopApplying", { v1: ending.name })
            : ""
        }
        onClose={() => setEnding(null)}
        onConfirm={async () => {
          if (ending) {
            await endCampaign(orgId, ending.id);
            notifySuccess(t("mer.marketing.campaignEnded"));
            await reload();
          }
        }}
      />
      <DetailPage
        isOpen={!!detail}
        title={detail?.name ?? ""}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <React.Fragment>
            <FieldList
              fields={[
                {
                  label: t("mer.marketing.status"),
                  value: (
                    <StatusBadge color={campaignStatus(t)[detail.status].color}>
                      {campaignStatus(t)[detail.status].label}
                    </StatusBadge>
                  ),
                },
                {
                  label: t("mer.marketing.channels"),
                  value: detail.channels.join(", ") || "—",
                },
                {
                  label: t("mer.marketing.period"),
                  value: `${fmtTime(detail.startsAt)} – ${fmtTime(detail.endsAt)}`,
                },
                {
                  label: t("mer.marketing.budget"),
                  value: `${fmtVnd(detail.budgetSpent)}${detail.budgetCap ? ` / ${fmtVnd(detail.budgetCap)}` : ""}`,
                },
                {
                  label: t("mer.marketing.priority"),
                  value: fmtNum(detail.priority),
                },
                {
                  label: t("mer.marketing.stackable"),
                  value: detail.stackable
                    ? t("mer.marketing.yes")
                    : t("mer.marketing.no"),
                },
              ]}
            />
            <h6>{t("mer.marketing.budgetUsageHistory")}</h6>
            {budgetLog.length === 0 ? (
              <p className="text-muted">
                {t("mer.marketing.noBudgetUsageYet")}
              </p>
            ) : (
              <Table responsive size="sm">
                <thead>
                  <tr>
                    <th>{t("mer.marketing.order")}</th>
                    <th>{t("mer.marketing.amount")}</th>
                    <th>{t("mer.marketing.time")}</th>
                  </tr>
                </thead>
                <tbody>
                  {newestFirst(budgetLog, u => u.recordedAt).map(u => (
                    <tr key={u.id}>
                      <td>{u.orderReference}</td>
                      <td>{fmtVnd(u.amount)}</td>
                      <td>{fmtTime(u.recordedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </React.Fragment>
        )}
      </DetailPage>
    </React.Fragment>
  );
}

function JourneysTab({
  orgId,
  journeys,
  loading,
  reload,
}: {
  orgId: string;
  journeys: Journey[];
  loading: boolean;
  reload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Journey | null>(null);
  const rows = journeys.filter(j =>
    matches(search, j.name, triggerLabel(t)[j.trigger])
  );
  return (
    <React.Fragment>
      <div className="d-flex justify-content-end mb-2">
        <Button
          color="light"
          size="sm"
          onClick={async () => {
            try {
              const r = await runDueJourneys(orgId);
              notifySuccess(
                t("mer.marketing.processedDueStepsMessagesAwaitingProvider", {
                  v1: r.processed,
                  v2: r.queued,
                })
              );
              await reload();
            } catch (e) {
              notifyError(e);
            }
          }}
        >
          <i className="ri-play-line me-1"></i>
          {t("mer.marketing.runDueSteps")}
        </Button>
      </div>
      <CrudDataTable
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.marketing.addJourney")}
        rowKey={j => j.id}
        onRowClick={setDetail}
        emptyTitle={t("mer.marketing.noJourneysYet")}
        columns={[
          {
            key: "name",
            header: t("mer.marketing.journey"),
            render: j => <span className="fw-medium">{j.name}</span>,
          },
          {
            key: "trigger",
            header: t("mer.marketing.trigger"),
            render: j => triggerLabel(t)[j.trigger],
          },
          {
            key: "steps",
            header: t("mer.marketing.steps"),
            render: j => fmtNum(j.steps.length),
          },
          {
            key: "status",
            header: t("mer.marketing.status"),
            render: j => (
              <StatusBadge
                color={j.status === "active" ? "success" : "warning"}
              >
                {j.status === "active"
                  ? t("mer.marketing.active")
                  : t("mer.marketing.paused")}
              </StatusBadge>
            ),
          },
          {
            key: "created",
            header: t("mer.marketing.created"),
            render: j => fmtTime(j.createdAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={t("mer.marketing.addJourney2")}
        fields={[
          {
            name: "name",
            label: t("mer.marketing.journeyName"),
            required: true,
          },
          {
            name: "trigger",
            label: t("mer.marketing.trigger"),
            type: "select",
            options: Object.entries(triggerLabel(t)).map(([value, label]) => ({
              value,
              label,
            })),
          },
          {
            name: "channel",
            label: t("mer.marketing.channel"),
            type: "select",
            options: Object.entries(channelLabel(t)).map(([value, label]) => ({
              value,
              label,
            })),
          },
          {
            name: "delayHours",
            label: t("mer.marketing.sendAfterHours"),
            type: "number",
            required: true,
            min: 0,
            max: 2160,
          },
          {
            name: "template",
            label: t("mer.marketing.messageContent"),
            type: "textarea",
            required: true,
          },
        ]}
        initialValues={{
          trigger: "cart-abandoned",
          channel: "email",
          delayHours: "24",
        }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          await createJourney(orgId, {
            name: String(v.name),
            trigger: v.trigger as JourneyTrigger,
            steps: [
              {
                delayHours: num(v.delayHours),
                channel: v.channel as MessageChannel,
                template: String(v.template),
              },
            ],
          });
          notifySuccess(t("mer.marketing.journeyCreated"));
          await reload();
        }}
      />
      <DetailPage
        isOpen={!!detail}
        title={detail?.name ?? ""}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <React.Fragment>
            <FieldList
              fields={[
                {
                  label: t("mer.marketing.trigger"),
                  value: triggerLabel(t)[detail.trigger],
                },
                {
                  label: t("mer.marketing.created"),
                  value: fmtTime(detail.createdAt),
                },
              ]}
            />
            <Table responsive size="sm">
              <thead>
                <tr>
                  <th>{t("mer.marketing.delay")}</th>
                  <th>{t("mer.marketing.channel2")}</th>
                  <th>{t("mer.marketing.content")}</th>
                </tr>
              </thead>
              <tbody>
                {detail.steps.map((s, i) => (
                  <tr key={i}>
                    <td>{s.delayHours}h</td>
                    <td>{channelLabel(t)[s.channel]}</td>
                    <td>{s.template}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Alert color="warning" className="mb-0">
              {t(
                "mer.marketing.outboundMessagesAwaitAMessagingProviderConnection"
              )}
            </Alert>
          </React.Fragment>
        )}
      </DetailPage>
    </React.Fragment>
  );
}

function MessagesTab({
  orgId,
  messages,
  loading,
  reload,
}: {
  orgId: string;
  messages: OutboundMessage[];
  loading: boolean;
  reload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const rows = messages.filter(m =>
    matches(search, m.content, channelLabel(t)[m.channel])
  );
  const badge = (m: OutboundMessage) => {
    if (m.status === "awaiting-messaging-provider")
      return (
        <StatusBadge color="warning">
          {t("mer.marketing.awaitingProvider")}
        </StatusBadge>
      );
    if (m.status === "sent")
      return (
        <StatusBadge color="success">{t("mer.marketing.sent")}</StatusBadge>
      );
    if (m.status === "skipped-no-consent")
      return (
        <StatusBadge color="secondary">
          {t("mer.marketing.noConsent")}
        </StatusBadge>
      );
    if (m.status === "duplicate")
      return (
        <StatusBadge color="info">
          {t("mer.marketing.duplicateSkipped")}
        </StatusBadge>
      );
    return (
      <StatusBadge color="danger">{t("mer.marketing.failed")}</StatusBadge>
    );
  };
  return (
    <React.Fragment>
      <Alert color="warning">
        {t("mer.marketing.messagingProviderNotConnectedValidMessagesQueue")}
      </Alert>
      <CrudDataTable
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.marketing.composeMessage")}
        rowKey={m => m.id}
        emptyTitle={t("mer.marketing.noOutboundMessagesYet")}
        columns={[
          {
            key: "channel",
            header: t("mer.marketing.channel2"),
            render: m => channelLabel(t)[m.channel],
          },
          {
            key: "content",
            header: t("mer.marketing.content"),
            render: m => m.content,
          },
          { key: "status", header: t("mer.marketing.status"), render: badge },
          {
            key: "created",
            header: t("mer.marketing.time"),
            render: m => fmtTime(m.createdAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={t("mer.marketing.composeMessage")}
        fields={[
          {
            name: "customerId",
            label: t("mer.marketing.customerCode"),
            required: true,
            pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
            patternMessage: t(
              "mer.marketing.customerCodeLettersDigitsDashesOnly"
            ),
          },
          {
            name: "channel",
            label: t("mer.marketing.channel"),
            type: "select",
            options: Object.entries(channelLabel(t)).map(([value, label]) => ({
              value,
              label,
            })),
          },
          {
            name: "content",
            label: t("mer.marketing.content"),
            type: "textarea",
            required: true,
          },
          {
            name: "consent",
            label: t("mer.marketing.customerConsentedToThisChannel"),
            type: "checkbox",
          },
        ]}
        initialValues={{ channel: "email" }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          const channel = v.channel as MessageChannel;
          await dispatchMessage(orgId, {
            customerId: String(v.customerId),
            channels: [channel],
            content: String(v.content),
            dedupeKey: `manual-${Date.now()}`,
            consents: { [channel]: v.consent === true },
          });
          notifySuccess(t("mer.marketing.messageQueued"));
          await reload();
        }}
      />
    </React.Fragment>
  );
}

function OffersTab({
  orgId,
  offers,
  loading,
  reload,
}: {
  orgId: string;
  offers: PersonalOffer[];
  loading: boolean;
  reload: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const rows = offers.filter(o => matches(search, o.voucherCode));
  return (
    <React.Fragment>
      <CrudDataTable
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.marketing.createPersonalOffer")}
        rowKey={o => o.id}
        emptyTitle={t("mer.marketing.noPersonalOffersYet")}
        columns={[
          {
            key: "code",
            header: t("mer.marketing.offerCode"),
            render: o => <span className="fw-medium">{o.voucherCode}</span>,
          },
          {
            key: "baseline",
            header: t("mer.marketing.baselineRevenue"),
            render: o => fmtVnd(o.baselineRevenue),
          },
          {
            key: "attributed",
            header: t("mer.marketing.attributedRevenue"),
            render: o => fmtVnd(o.attributedRevenue),
          },
          {
            key: "net",
            header: t("mer.marketing.netIncremental"),
            render: o => fmtVnd(o.netIncremental),
          },
          {
            key: "created",
            header: t("mer.marketing.created"),
            render: o => fmtTime(o.createdAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={t("mer.marketing.createPersonalOffer")}
        fields={[
          {
            name: "customerId",
            label: t("mer.marketing.customerCode"),
            required: true,
            pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
            patternMessage: t(
              "mer.marketing.customerCodeLettersDigitsDashesOnly"
            ),
          },
          {
            name: "percentOff",
            label: t("mer.marketing.percentOff2"),
            type: "number",
            required: true,
            min: 1,
            max: 90,
            col: 6,
          },
          {
            name: "validDays",
            label: t("mer.marketing.validDays"),
            type: "number",
            min: 1,
            max: 365,
            col: 6,
          },
          {
            name: "maxDiscount",
            label: t("mer.marketing.maxDiscountVnd"),
            type: "number",
            min: 0,
            col: 6,
          },
          {
            name: "baselineRevenue",
            label: t("mer.marketing.baselineRevenueVnd"),
            type: "number",
            min: 0,
            col: 6,
          },
        ]}
        initialValues={{ percentOff: "10", validDays: "14" }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          await createPersonalOffer(orgId, {
            customerId: String(v.customerId),
            percentOff: num(v.percentOff),
            validDays: optNum(v.validDays),
            maxDiscount: optNum(v.maxDiscount),
            baselineRevenue: optNum(v.baselineRevenue),
          });
          notifySuccess(t("mer.marketing.personalOfferCreated"));
          await reload();
        }}
      />
    </React.Fragment>
  );
}

function VouchersView() {
  const { t } = useTranslation();
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [detail, setDetail] = useState<Voucher | null>(null);
  const [disabling, setDisabling] = useState<Voucher | null>(null);
  const { data, error, loading, reload } = useLoad(async () => {
    const [vouchers, campaigns, redemptions] = await Promise.all([
      listVouchers(orgId, {}, 1, 100),
      listCampaigns(orgId, {}, 1, 100),
      listRedemptions(orgId, {}, 1, 100),
    ]);
    return {
      vouchers: vouchers.items,
      campaigns: campaigns.items,
      redemptions: redemptions.items,
    };
  }, [orgId]);
  const vouchers = newestFirst(data?.vouchers ?? [], v => v.createdAt);
  const campaignName = (id?: string) =>
    data?.campaigns.find(c => c.id === id)?.name ?? "—";
  const rows = vouchers.filter(v =>
    matches(search, v.code, campaignName(v.campaignId))
  );
  const series = lastDaysSeries(vouchers, v => v.createdAt);
  const discountLabel = (v: Voucher) =>
    v.discountKind === "percent" ? `${v.percentOff ?? 0}%` : fmtVnd(v.fixedOff);
  return (
    <React.Fragment>
      <KpiRow
        kpis={[
          {
            label: t("mer.marketing.activeVouchers"),
            value: fmtNum(vouchers.filter(v => v.status === "active").length),
            icon: "ri-coupon-3-line",
            color: "primary",
            hint: `${fmtNum(vouchers.length)} ${t("mer.marketing.vouchers")}`,
          },
          {
            label: t("mer.marketing.timesUsed"),
            value: fmtNum(vouchers.reduce((s, v) => s + v.usedCount, 0)),
            icon: "ri-check-double-line",
            color: "success",
          },
          {
            label: t("mer.marketing.redemptionsRecorded"),
            value: fmtNum(data?.redemptions.length ?? 0),
            icon: "ri-exchange-line",
            color: "info",
          },
          {
            label: t("mer.marketing.totalDiscountRedeemed"),
            value: fmtVnd(
              (data?.redemptions ?? []).reduce((s, r) => s + r.discount, 0)
            ),
            icon: "ri-price-tag-3-line",
            color: "warning",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.marketing.vouchersCreatedLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName="Voucher"
      />
      <div className="d-flex justify-content-end mb-2">
        <Button color="light" size="sm" onClick={() => setRedeemOpen(true)}>
          <i className="ri-coupon-line me-1"></i>
          {t("mer.marketing.redeemVoucher")}
        </Button>
      </div>
      <CrudDataTable
        title={t("mer.marketing.vouchers2")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.marketing.searchCodeCampaign")}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.marketing.addVoucher")}
        rowKey={v => v.id}
        onRowClick={setDetail}
        emptyTitle={t("mer.marketing.noVouchersYet")}
        columns={[
          {
            key: "code",
            header: t("mer.marketing.code"),
            render: v => <span className="fw-medium">{v.code}</span>,
          },
          {
            key: "discount",
            header: t("mer.marketing.discount"),
            render: discountLabel,
          },
          {
            key: "campaign",
            header: t("mer.marketing.campaign"),
            render: v => campaignName(v.campaignId),
          },
          {
            key: "used",
            header: t("mer.marketing.usedLimit"),
            render: v => `${fmtNum(v.usedCount)} / ${fmtNum(v.maxUses)}`,
          },
          {
            key: "expiry",
            header: t("mer.marketing.expires"),
            render: v => (v.endsAt ? fmtTime(v.endsAt) : "—"),
          },
          {
            key: "status",
            header: t("mer.marketing.status"),
            render: v => (
              <StatusBadge
                color={v.status === "active" ? "success" : "secondary"}
              >
                {v.status === "active"
                  ? t("mer.marketing.active2")
                  : t("mer.marketing.disabled")}
              </StatusBadge>
            ),
          },
          {
            key: "actions",
            header: "",
            render: v => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.marketing.viewDetails"),
                    icon: "ri-eye-line",
                    onClick: () => setDetail(v),
                  },
                  {
                    label: t("mer.marketing.disable"),
                    icon: "ri-forbid-line",
                    color: "danger",
                    hidden: v.status !== "active",
                    onClick: () => setDisabling(v),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={t("mer.marketing.addVoucher")}
        fields={[
          {
            name: "code",
            label: t("mer.marketing.voucherCode"),
            required: true,
            col: 6,
            pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/,
            patternMessage: t("mer.marketing.codeLettersDigitsDashesOnly"),
          },
          {
            name: "discountKind",
            label: t("mer.marketing.discountKind"),
            type: "select",
            col: 6,
            options: [
              { value: "percent", label: t("mer.marketing.percentOff") },
              { value: "fixed", label: t("mer.marketing.fixedAmount") },
            ],
          },
          {
            name: "value",
            label: t("mer.marketing.discountOrVnd"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
            validate: (v, values) =>
              values.discountKind === "percent" && Number(v) > 100
                ? t("mer.marketing.percentOffCannotExceed100")
                : null,
          },
          {
            name: "maxUses",
            label: t("mer.marketing.maxTotalUses"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
          {
            name: "perCustomerLimit",
            label: t("mer.marketing.perCustomerLimit"),
            type: "number",
            min: 1,
            col: 6,
          },
          {
            name: "minSubtotal",
            label: t("mer.marketing.minimumSubtotalVnd"),
            type: "number",
            min: 0,
            col: 6,
          },
          {
            name: "endsAt",
            label: t("mer.marketing.expiryDate"),
            type: "date",
            col: 6,
          },
        ]}
        initialValues={{
          discountKind: "percent",
          maxUses: "100",
          perCustomerLimit: "1",
        }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          await createVoucher(orgId, {
            code: String(v.code).toUpperCase(),
            discountKind: v.discountKind as Voucher["discountKind"],
            percentOff: v.discountKind === "percent" ? num(v.value) : undefined,
            fixedOff: v.discountKind === "fixed" ? num(v.value) : undefined,
            maxUses: num(v.maxUses),
            perCustomerLimit: optNum(v.perCustomerLimit),
            minSubtotal: optNum(v.minSubtotal),
            endsAt: v.endsAt ? new Date(String(v.endsAt)).getTime() : undefined,
          });
          notifySuccess(t("mer.marketing.voucherCreated"));
          await reload();
        }}
      />
      <CrudFormModal
        isOpen={redeemOpen}
        title={t("mer.marketing.redeemVoucher")}
        fields={[
          {
            name: "code",
            label: t("mer.marketing.voucherCode"),
            required: true,
          },
          {
            name: "orderReference",
            label: t("mer.marketing.orderReference"),
            required: true,
          },
          {
            name: "discount",
            label: t("mer.marketing.discountAmountVnd"),
            type: "number",
            required: true,
            min: 1,
          },
        ]}
        initialValues={{}}
        onClose={() => setRedeemOpen(false)}
        onSubmit={async v => {
          await redeemVoucher(orgId, {
            code: String(v.code).toUpperCase(),
            orderReference: String(v.orderReference),
            discount: num(v.discount),
          });
          notifySuccess(t("mer.marketing.voucherRedeemed"));
          await reload();
        }}
      />
      <DeleteConfirmModal
        isOpen={!!disabling}
        title={t("mer.marketing.disableVoucher")}
        confirmLabel={t("mer.marketing.disable")}
        message={
          disabling
            ? t("mer.marketing.voucherWillNoLongerBeUsable", {
                v1: disabling.code,
              })
            : ""
        }
        onClose={() => setDisabling(null)}
        onConfirm={async () => {
          if (disabling) {
            await disableVoucher(orgId, disabling.id);
            notifySuccess(t("mer.marketing.voucherDisabled"));
            await reload();
          }
        }}
      />
      <DetailPage
        isOpen={!!detail}
        title={detail?.code ?? ""}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <FieldList
            fields={[
              {
                label: t("mer.marketing.discount"),
                value: discountLabel(detail),
              },
              {
                label: t("mer.marketing.campaign"),
                value: campaignName(detail.campaignId),
              },
              {
                label: t("mer.marketing.usedLimit"),
                value: `${fmtNum(detail.usedCount)} / ${fmtNum(detail.maxUses)}`,
              },
              {
                label: t("mer.marketing.perCustomerLimit"),
                value: fmtNum(detail.perCustomerLimit),
              },
              {
                label: t("mer.marketing.minimumSubtotal"),
                value: detail.minSubtotal ? fmtVnd(detail.minSubtotal) : "—",
              },
              {
                label: t("mer.marketing.expires"),
                value: detail.endsAt ? fmtTime(detail.endsAt) : "—",
              },
            ]}
          />
        )}
      </DetailPage>
    </React.Fragment>
  );
}

function RedemptionsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading } = useLoad(async () => {
    const [redemptions, vouchers] = await Promise.all([
      listRedemptions(orgId, {}, 1, 100),
      listVouchers(orgId, {}, 1, 100),
    ]);
    return { redemptions: redemptions.items, vouchers: vouchers.items };
  }, [orgId]);
  const rowsAll = newestFirst(data?.redemptions ?? [], r => r.redeemedAt);
  const codeOf = (r: VoucherRedemption) =>
    data?.vouchers.find(v => v.id === r.voucherId)?.code ?? "—";
  const rows = rowsAll.filter(r =>
    matches(search, codeOf(r), r.orderReference)
  );
  const series = lastDaysSeries(rowsAll, r => r.redeemedAt);
  return (
    <React.Fragment>
      <KpiRow
        kpis={[
          {
            label: t("mer.marketing.redemptions"),
            value: fmtNum(rowsAll.length),
            icon: "ri-exchange-line",
            color: "primary",
          },
          {
            label: t("mer.marketing.totalDiscount"),
            value: fmtVnd(rowsAll.reduce((s, r) => s + r.discount, 0)),
            icon: "ri-price-tag-3-line",
            color: "success",
          },
          {
            label: t("mer.marketing.averageDiscount"),
            value: fmtVnd(
              rowsAll.length
                ? roundTo(
                    rowsAll.reduce((s, r) => s + r.discount, 0) / rowsAll.length
                  )
                : 0
            ),
            icon: "ri-percent-line",
            color: "info",
          },
          {
            label: t("mer.marketing.vouchersRedeemed"),
            value: fmtNum(new Set(rowsAll.map(r => r.voucherId)).size),
            icon: "ri-coupon-3-line",
            color: "warning",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.marketing.redemptionsLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.marketing.redemptions2")}
      />
      <CrudDataTable
        title={t("mer.marketing.redemptionLog")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.marketing.searchVoucherCodeOrder")}
        rowKey={r => r.id}
        emptyTitle={t("mer.marketing.noRedemptionsYet")}
        columns={[
          {
            key: "code",
            header: t("mer.marketing.voucherCode"),
            render: r => <span className="fw-medium">{codeOf(r)}</span>,
          },
          {
            key: "order",
            header: t("mer.marketing.order"),
            render: r => r.orderReference,
          },
          {
            key: "discount",
            header: t("mer.marketing.discount2"),
            render: r => fmtVnd(r.discount),
          },
          {
            key: "at",
            header: t("mer.marketing.time"),
            render: r => fmtTime(r.redeemedAt),
          },
        ]}
      />
    </React.Fragment>
  );
}

function FlashSalesView() {
  const { t } = useTranslation();
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [reserving, setReserving] = useState<FlashSaleItem | null>(null);
  const [reservations, setReservations] = useState<FlashReservation[]>([]);
  const { data, error, loading, reload } = useLoad(async () => {
    const [items, campaigns] = await Promise.all([
      listFlashItems(orgId, "", 1, 100),
      listCampaigns(orgId, {}, 1, 100),
    ]);
    return { items: items.items, campaigns: campaigns.items };
  }, [orgId]);
  const items = newestFirst(data?.items ?? [], i => i.createdAt);
  const campaignName = (id: string) =>
    data?.campaigns.find(c => c.id === id)?.name ?? "—";
  const rows = items.filter(i =>
    matches(search, i.sku, campaignName(i.campaignId))
  );
  const top = [...items].sort((a, b) => b.sold - a.sold).slice(0, 8);
  const reservationAct = async (
    r: FlashReservation,
    kind: "confirm" | "release"
  ) => {
    try {
      const next =
        kind === "confirm"
          ? await confirmReservation(orgId, r.id)
          : await releaseReservation(orgId, r.id);
      setReservations(prev => prev.map(x => (x.id === next.id ? next : x)));
      notifySuccess(
        kind === "confirm"
          ? t("mer.marketing.reservationConfirmed")
          : t("mer.marketing.reservationReleased")
      );
      await reload();
    } catch (e) {
      notifyError(e);
    }
  };
  return (
    <React.Fragment>
      <KpiRow
        kpis={[
          {
            label: t("mer.marketing.flashSaleItems"),
            value: fmtNum(items.length),
            icon: "ri-flashlight-line",
            color: "primary",
          },
          {
            label: t("mer.marketing.totalQuota"),
            value: fmtNum(items.reduce((s, i) => s + i.quota, 0)),
            icon: "ri-stack-line",
            color: "info",
          },
          {
            label: t("mer.marketing.sold"),
            value: fmtNum(items.reduce((s, i) => s + i.sold, 0)),
            icon: "ri-shopping-cart-line",
            color: "success",
          },
          {
            label: t("mer.marketing.reserved"),
            value: fmtNum(items.reduce((s, i) => s + i.reserved, 0)),
            icon: "ri-bookmark-line",
            color: "warning",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.marketing.soldByItem")}
        labels={top.map(i => i.sku)}
        values={top.map(i => i.sold)}
        seriesName={t("mer.marketing.sold")}
      />
      <CrudDataTable
        title={t("mer.marketing.flashSaleItems")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.marketing.searchSkuCampaign")}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.marketing.addFlashSaleItem")}
        rowKey={i => i.id}
        emptyTitle={t("mer.marketing.noFlashSaleItemsYet")}
        columns={[
          {
            key: "sku",
            header: t("mer.marketing.sku"),
            render: i => <span className="fw-medium">{i.sku}</span>,
          },
          {
            key: "campaign",
            header: t("mer.marketing.campaign"),
            render: i => campaignName(i.campaignId),
          },
          {
            key: "price",
            header: t("mer.marketing.flashPrice"),
            render: i => fmtVnd(i.campaignPrice),
          },
          {
            key: "quota",
            header: t("mer.marketing.quotaSoldReserved"),
            render: i =>
              `${fmtNum(i.quota)} / ${fmtNum(i.sold)} / ${fmtNum(i.reserved)}`,
          },
          {
            key: "left",
            header: t("mer.marketing.remaining"),
            render: i => fmtNum(Math.max(0, i.quota - i.sold - i.reserved)),
          },
          {
            key: "actions",
            header: "",
            render: i => (
              <CrudRowActions
                actions={[
                  {
                    label: t("mer.marketing.reserveForOrder"),
                    icon: "ri-bookmark-line",
                    onClick: () => setReserving(i),
                  },
                ]}
              />
            ),
          },
        ]}
      />
      {reservations.length > 0 && (
        <Card>
          <CardBody>
            <h5 className="card-title">
              {t("mer.marketing.reservationsFromThisSession")}
            </h5>
            <Table responsive size="sm">
              <thead>
                <tr>
                  <th>{t("mer.marketing.order")}</th>
                  <th>{t("mer.marketing.quantity")}</th>
                  <th>{t("mer.marketing.status")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {reservations.map(r => (
                  <tr key={r.id}>
                    <td>{r.orderReference}</td>
                    <td>{fmtNum(r.quantity)}</td>
                    <td>
                      <StatusBadge
                        color={
                          r.status === "confirmed"
                            ? "success"
                            : r.status === "released"
                              ? "secondary"
                              : "warning"
                        }
                      >
                        {r.status === "confirmed"
                          ? t("mer.marketing.confirmed")
                          : r.status === "released"
                            ? t("mer.marketing.released")
                            : t("mer.marketing.reserved2")}
                      </StatusBadge>
                    </td>
                    <td>
                      {r.status === "reserved" && (
                        <React.Fragment>
                          <Button
                            size="sm"
                            color="success"
                            className="me-1"
                            onClick={() => void reservationAct(r, "confirm")}
                          >
                            {t("mer.marketing.confirm")}
                          </Button>
                          <Button
                            size="sm"
                            color="light"
                            onClick={() => void reservationAct(r, "release")}
                          >
                            {t("mer.marketing.release")}
                          </Button>
                        </React.Fragment>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}
      <CrudFormModal
        isOpen={open}
        title={t("mer.marketing.addFlashSaleItem")}
        fields={[
          {
            name: "campaignId",
            label: t("mer.marketing.campaign"),
            type: "select",
            required: true,
            options: (data?.campaigns ?? []).map(c => ({
              value: c.id,
              label: c.name,
            })),
          },
          { name: "sku", label: t("mer.marketing.sku"), required: true },
          {
            name: "campaignPrice",
            label: t("mer.marketing.flashPriceVnd"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
          {
            name: "quota",
            label: t("mer.marketing.quota"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
        ]}
        initialValues={{ campaignId: data?.campaigns[0]?.id ?? "" }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          await createFlashItem(orgId, String(v.campaignId), {
            sku: String(v.sku),
            campaignPrice: num(v.campaignPrice),
            quota: num(v.quota),
          });
          notifySuccess(t("mer.marketing.flashSaleItemAdded"));
          await reload();
        }}
      />
      <CrudFormModal
        isOpen={!!reserving}
        title={
          reserving ? t("mer.marketing.reserve", { v1: reserving.sku }) : ""
        }
        fields={[
          {
            name: "quantity",
            label: t("mer.marketing.quantity"),
            type: "number",
            required: true,
            min: 1,
          },
          {
            name: "orderReference",
            label: t("mer.marketing.orderReference"),
            required: true,
          },
        ]}
        initialValues={{ quantity: "1" }}
        onClose={() => setReserving(null)}
        onSubmit={async v => {
          if (!reserving) return;
          const r = await reserveFlashItem(orgId, reserving.id, {
            quantity: num(v.quantity),
            orderReference: String(v.orderReference),
          });
          setReservations(prev => [r, ...prev]);
          notifySuccess(t("mer.marketing.reservedForOrder"));
          await reload();
        }}
      />
    </React.Fragment>
  );
}

function EvaluateView() {
  const { t } = useTranslation();
  const orgId = useOrgId(marketingOrgId);
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [channel, setChannel] = useState("pos");
  const [voucherCode, setVoucherCode] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PromotionEvaluation | null>(null);
  const [busy, setBusy] = useState(false);
  const { data } = useLoad(async () => {
    const [campaigns, vouchers] = await Promise.all([
      listCampaigns(orgId, {}, 1, 100),
      listVouchers(orgId, {}, 1, 100),
    ]);
    return { campaigns: campaigns.items, vouchers: vouchers.items };
  }, [orgId]);
  const numeric =
    (setter: (v: string) => void, field: string) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      if (v !== "" && !/^\d+$/.test(v)) {
        setErrors(prev => ({
          ...prev,
          [field]: t("mer.marketing.wholeNumbersOnly"),
        }));
        return;
      }
      setErrors(prev => ({ ...prev, [field]: "" }));
      setter(v);
    };
  const run = async () => {
    const next: Record<string, string> = {};
    if (!sku.trim()) next.sku = t("mer.marketing.enterASku");
    if (!quantity || Number(quantity) < 1)
      next.quantity = t("mer.marketing.quantityAtLeast1");
    if (!unitPrice || Number(unitPrice) < 1)
      next.unitPrice = t("mer.marketing.unitPriceAtLeast1Vnd");
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      setResult(
        await evaluatePromotions(orgId, {
          lines: [
            {
              sku: sku.trim(),
              quantity: Number(quantity),
              unitPrice: Number(unitPrice),
            },
          ],
          channel,
          voucherCode: voucherCode.trim() || undefined,
        })
      );
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <React.Fragment>
      <KpiRow
        kpis={[
          {
            label: t("mer.marketing.activeCampaigns"),
            value: fmtNum(
              (data?.campaigns ?? []).filter(c => c.status === "active").length
            ),
            icon: "ri-megaphone-line",
            color: "primary",
          },
          {
            label: t("mer.marketing.activeVouchers"),
            value: fmtNum(
              (data?.vouchers ?? []).filter(v => v.status === "active").length
            ),
            icon: "ri-coupon-3-line",
            color: "success",
          },
          {
            label: t("mer.marketing.totalCampaigns"),
            value: fmtNum(data?.campaigns.length ?? 0),
            icon: "ri-stack-line",
            color: "info",
          },
          {
            label: t("mer.marketing.totalVouchers"),
            value: fmtNum(data?.vouchers.length ?? 0),
            icon: "ri-price-tag-3-line",
            color: "warning",
          },
        ]}
      />
      <Row>
        <Col xl={5}>
          <Card>
            <CardBody>
              <h5 className="card-title">{t("mer.marketing.tryABasket")}</h5>
              <FormGroup className="mb-3">
                <Label>{t("mer.marketing.sku")} *</Label>
                <Input
                  value={sku}
                  invalid={!!errors.sku}
                  onChange={e => setSku(e.target.value)}
                />
                {errors.sku && (
                  <div className="invalid-feedback d-block">{errors.sku}</div>
                )}
              </FormGroup>
              <Row>
                <Col md={6}>
                  <FormGroup className="mb-3">
                    <Label>{t("mer.marketing.quantity")} *</Label>
                    <Input
                      value={quantity}
                      invalid={!!errors.quantity}
                      onChange={numeric(setQuantity, "quantity")}
                    />
                    {errors.quantity && (
                      <div className="invalid-feedback d-block">
                        {errors.quantity}
                      </div>
                    )}
                  </FormGroup>
                </Col>
                <Col md={6}>
                  <FormGroup className="mb-3">
                    <Label>{t("mer.marketing.unitPriceVnd")} *</Label>
                    <Input
                      value={unitPrice}
                      invalid={!!errors.unitPrice}
                      onChange={numeric(setUnitPrice, "unitPrice")}
                    />
                    {errors.unitPrice && (
                      <div className="invalid-feedback d-block">
                        {errors.unitPrice}
                      </div>
                    )}
                  </FormGroup>
                </Col>
              </Row>
              <FormGroup className="mb-3">
                <Label>{t("mer.marketing.channel3")}</Label>
                <Input
                  type="select"
                  value={channel}
                  onChange={e => setChannel(e.target.value)}
                >
                  <option value="pos">{t("mer.marketing.pointOfSale")}</option>
                  <option value="online">{t("mer.marketing.online")}</option>
                </Input>
              </FormGroup>
              <FormGroup className="mb-3">
                <Label>{t("mer.marketing.voucherCodeOptional")}</Label>
                <Input
                  value={voucherCode}
                  onChange={e => setVoucherCode(e.target.value.toUpperCase())}
                />
              </FormGroup>
              <Button
                color="primary"
                disabled={busy}
                onClick={() => void run()}
              >
                {busy ? <Spinner size="sm" /> : t("mer.marketing.evaluate")}
              </Button>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="card-title">{t("mer.marketing.result")}</h5>
              {!result ? (
                <p className="text-muted">
                  {t("mer.marketing.enterABasketAndEvaluateToSee")}
                </p>
              ) : (
                <React.Fragment>
                  <FieldList
                    fields={[
                      {
                        label: t("mer.marketing.subtotal"),
                        value: fmtVnd(result.subtotal),
                      },
                      {
                        label: t("mer.marketing.totalDiscount2"),
                        value: fmtVnd(result.totalDiscount),
                      },
                      {
                        label: t("mer.marketing.payable"),
                        value: fmtVnd(result.payable),
                      },
                    ]}
                  />
                  {result.discounts.length === 0 ? (
                    <Alert color="info">
                      {t("mer.marketing.noPromotionAppliesToThisBasket")}
                    </Alert>
                  ) : (
                    <Table responsive size="sm">
                      <thead>
                        <tr>
                          <th>{t("mer.marketing.campaign")}</th>
                          <th>{t("mer.marketing.discount2")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.discounts.map((d, i) => (
                          <tr key={i}>
                            <td>
                              {d.campaignName}
                              {d.voucherCode ? ` (${d.voucherCode})` : ""}
                            </td>
                            <td>{fmtVnd(d.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  )}
                  {result.gifts.length > 0 && (
                    <p className="mb-0">
                      {t("mer.marketing.gifts")}:{" "}
                      {result.gifts
                        .map(g => `${g.sku} ×${g.quantity}`)
                        .join(", ")}
                    </p>
                  )}
                </React.Fragment>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </React.Fragment>
  );
}

function CartsView() {
  const { t } = useTranslation();
  const orgId = useOrgId(marketingOrgId);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<CartSession | null>(null);
  const { data, error, loading, reload } = useLoad(
    async () => (await listCarts(orgId, {}, 1, 100)).items,
    [orgId]
  );
  const carts = newestFirst(data ?? [], c => c.lastActivityAt);
  const rows = carts.filter(c =>
    matches(search, c.channel, c.lines.map(l => l.sku).join(" "))
  );
  const series = lastDaysSeries(carts, c => c.createdAt);
  const statusBadge = (c: CartSession) =>
    c.status === "open" ? (
      <StatusBadge color="warning">{t("mer.marketing.open")}</StatusBadge>
    ) : c.status === "converted" ? (
      <StatusBadge color="success">{t("mer.marketing.converted")}</StatusBadge>
    ) : (
      <StatusBadge color="secondary">{t("mer.marketing.expired")}</StatusBadge>
    );
  return (
    <React.Fragment>
      <KpiRow
        kpis={[
          {
            label: t("mer.marketing.openCarts"),
            value: fmtNum(carts.filter(c => c.status === "open").length),
            icon: "ri-shopping-cart-line",
            color: "warning",
          },
          {
            label: t("mer.marketing.convertedCarts"),
            value: fmtNum(carts.filter(c => c.status === "converted").length),
            icon: "ri-check-double-line",
            color: "success",
          },
          {
            label: t("mer.marketing.openCartValue"),
            value: fmtVnd(
              carts
                .filter(c => c.status === "open")
                .reduce((s, c) => s + c.total, 0)
            ),
            icon: "ri-wallet-3-line",
            color: "primary",
          },
          {
            label: t("mer.marketing.remindersQueued"),
            value: fmtNum(carts.reduce((s, c) => s + c.reminderCount, 0)),
            icon: "ri-notification-line",
            color: "info",
          },
        ]}
      />
      <ErrorNotice error={error} />
      <BarChartCard
        title={t("mer.marketing.newCartsLast14Days")}
        labels={series.labels}
        values={series.values}
        seriesName={t("mer.marketing.carts")}
      />
      <div className="d-flex justify-content-end mb-2">
        <Button
          color="light"
          size="sm"
          onClick={async () => {
            try {
              const r = await runCartReminders(orgId, {});
              notifySuccess(
                t("mer.marketing.queuedRemindersForCarts", { v1: r.length })
              );
              await reload();
            } catch (e) {
              notifyError(e);
            }
          }}
        >
          <i className="ri-notification-line me-1"></i>
          {t("mer.marketing.runCartReminders")}
        </Button>
      </div>
      <CrudDataTable
        title={t("mer.marketing.abandonedCarts")}
        loading={loading}
        rows={pageSlice(rows, page)}
        total={rows.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={v => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder={t("mer.marketing.searchChannelSku")}
        onAdd={() => setOpen(true)}
        addLabel={t("mer.marketing.recordCart")}
        rowKey={c => c.id}
        onRowClick={setDetail}
        emptyTitle={t("mer.marketing.noCartsYet")}
        columns={[
          {
            key: "channel",
            header: t("mer.marketing.channel2"),
            render: c => enumLabel(t, c.channel),
          },
          {
            key: "lines",
            header: t("mer.marketing.items"),
            render: c =>
              c.lines.map(l => `${l.sku} ×${l.quantity}`).join(", ") || "—",
          },
          {
            key: "total",
            header: t("mer.marketing.cartValue"),
            render: c => fmtVnd(c.total),
          },
          {
            key: "reminders",
            header: t("mer.marketing.reminders"),
            render: c => fmtNum(c.reminderCount),
          },
          {
            key: "status",
            header: t("mer.marketing.status"),
            render: statusBadge,
          },
          {
            key: "at",
            header: t("mer.marketing.lastActivity"),
            render: c => fmtTime(c.lastActivityAt),
          },
        ]}
      />
      <CrudFormModal
        isOpen={open}
        title={t("mer.marketing.recordCart")}
        fields={[
          {
            name: "channel",
            label: t("mer.marketing.channel3"),
            type: "select",
            options: [
              { value: "online", label: t("mer.marketing.online") },
              { value: "pos", label: t("mer.marketing.pointOfSale") },
            ],
          },
          { name: "sku", label: t("mer.marketing.sku"), required: true },
          {
            name: "quantity",
            label: t("mer.marketing.quantity"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
          {
            name: "unitPrice",
            label: t("mer.marketing.unitPriceVnd"),
            type: "number",
            required: true,
            min: 1,
            col: 6,
          },
        ]}
        initialValues={{ channel: "online", quantity: "1" }}
        onClose={() => setOpen(false)}
        onSubmit={async v => {
          await recordCartActivity(orgId, {
            channel: String(v.channel),
            lines: [
              {
                sku: String(v.sku),
                quantity: num(v.quantity),
                unitPrice: num(v.unitPrice),
              },
            ],
          });
          notifySuccess(t("mer.marketing.cartRecorded"));
          await reload();
        }}
      />
      <DetailPage
        isOpen={!!detail}
        title={t("mer.marketing.cartDetails")}
        onClose={() => setDetail(null)}
      >
        {detail && (
          <React.Fragment>
            <FieldList
              fields={[
                { label: t("mer.marketing.channel2"), value: detail.channel },
                {
                  label: t("mer.marketing.status"),
                  value: statusBadge(detail),
                },
                {
                  label: t("mer.marketing.cartValue"),
                  value: fmtVnd(detail.total),
                },
                {
                  label: t("mer.marketing.reminders"),
                  value: fmtNum(detail.reminderCount),
                },
                {
                  label: t("mer.marketing.lastActivity"),
                  value: fmtTime(detail.lastActivityAt),
                },
              ]}
            />
            <Table responsive size="sm">
              <thead>
                <tr>
                  <th>{t("mer.marketing.sku")}</th>
                  <th>{t("mer.marketing.quantity")}</th>
                  <th>{t("mer.marketing.unitPrice")}</th>
                </tr>
              </thead>
              <tbody>
                {detail.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.sku}</td>
                    <td>{fmtNum(l.quantity)}</td>
                    <td>{fmtVnd(l.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </React.Fragment>
        )}
      </DetailPage>
    </React.Fragment>
  );
}

const MarketingSection = ({ section }: { section: string }) => {
  const { t } = useTranslation();
  const titles: Record<string, string> = {
    campaigns: t("mer.marketing.campaignsAutomation"),
    vouchers: t("mer.marketing.vouchers3"),
    evaluate: t("mer.marketing.promotionEvaluation"),
    "flash-sales": "Flash sale",
    carts: t("mer.marketing.abandonedCarts"),
    redemptions: t("mer.marketing.redemptionLog"),
  };
  return (
    <div className="page-content">
      <div className="container-fluid">
        <BreadCrumb
          title={titles[section] ?? t("mer.marketing.marketingAutomation")}
          pageTitle={t("mer.marketing.growthMarketing")}
        />
        <CrudToastContainer />
        {section === "campaigns" && <CampaignsView />}
        {section === "vouchers" && <VouchersView />}
        {section === "evaluate" && <EvaluateView />}
        {section === "flash-sales" && <FlashSalesView />}
        {section === "carts" && <CartsView />}
        {section === "redemptions" && <RedemptionsView />}
      </div>
    </div>
  );
};

export default MarketingSection;
