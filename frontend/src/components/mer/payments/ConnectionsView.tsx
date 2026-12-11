"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Button,
  Col,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import {
  CrudDataTable,
  CrudRowActions,
} from "@/components/mer/shared/CrudDataTable";
import {
  notifyError,
  notifySuccess,
} from "@/components/mer/shared/CrudToast";
import { ErrorNotice } from "@/components/mer/shared";
import { matchesSearch } from "@/lib/mer/text";
import {
  createPaymentConnection,
  deletePaymentConnection,
  paymentsConnections,
  paymentsProviders,
  setPaymentConnectionEnabled,
  testPaymentConnection,
  updatePaymentConnection,
  type PaymentConnection,
  type PaymentProvider,
  type PaymentsModule,
} from "@/lib/mer/payments";
import {
  ConfirmModal,
  DetailRow,
  FETCH_SIZE,
  Field,
  FilterSelect,
  PAGE_SIZE,
  PaymentStatusBadge,
  accountError,
  binError,
  digitsOnly,
  fmtDateTime,
  httpsUrlError,
  useLoad,
  useLocale,
} from "./paymentsShared";

// Connection management (Velzon list + detail modal). Mutations live in
// the core payment-gateways module; wallet/bank list their connections
// read-only and link across. Credential secrets are write-only: the form
// shows masked placeholders and never renders a stored secret.

interface ConnectionForm {
  provider: string;
  environment: string;
  displayName: string;
  credentials: Record<string, string>;
  returnUrl: string;
  cancelUrl: string;
  webhookBaseUrl: string;
  bankBin: string;
  bankAccountNumber: string;
  bankAccountName: string;
  storeId: string;
  ipAddr: string;
}

const EMPTY_FORM: ConnectionForm = {
  provider: "",
  environment: "sandbox",
  displayName: "",
  credentials: {},
  returnUrl: "",
  cancelUrl: "",
  webhookBaseUrl: "",
  bankBin: "",
  bankAccountNumber: "",
  bankAccountName: "",
  storeId: "",
  ipAddr: "",
};

function configText(
  config: Record<string, unknown> | undefined,
  ...keys: string[]
): string {
  for (const key of keys) {
    const value = config?.[key];
    if (typeof value === "string" && value) return value;
  }
  return "";
}

function isBankProvider(provider: PaymentProvider | undefined): boolean {
  // Bank account config only applies to the QR bank providers.
  return provider?.code === "vietqr" || provider?.code === "sepay";
}

export default function ConnectionsView({
  orgId,
  module,
}: {
  orgId: string;
  module: PaymentsModule;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const isCore = module === "payment-gateways";
  const { data, loading, error, reload } = useLoad(
    async () => {
      const [providers, connections] = await Promise.all([
        paymentsProviders(orgId, module),
        paymentsConnections(orgId, module, { page: 1, pageSize: FETCH_SIZE }),
      ]);
      return { providers, connections: connections.items };
    },
    [orgId, module]
  );
  const providers = useMemo(() => data?.providers ?? [], [data]);
  const connections = useMemo(() => data?.connections ?? [], [data]);
  const providerName = (code: string) =>
    providers.find(provider => provider.code === code)?.name ?? code;

  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState("");
  const [environmentFilter, setEnvironmentFilter] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () =>
      connections.filter(connection => {
        if (providerFilter && connection.provider !== providerFilter) return false;
        if (environmentFilter && connection.environment !== environmentFilter) return false;
        if (stateFilter === "enabled" && !connection.enabled) return false;
        if (stateFilter === "disabled" && connection.enabled) return false;
        return matchesSearch(
          search,
          connection.displayName,
          connection.provider,
          providerName(connection.provider),
          connection.status,
          connection.environment
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [connections, search, providerFilter, environmentFilter, stateFilter, providers]
  );
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentConnection | null>(null);
  const [form, setForm] = useState<ConnectionForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    color: string;
    run: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const selectedProvider = providers.find(p => p.code === form.provider);
  const showBankFields = isBankProvider(selectedProvider);

  const fieldErrors = useMemo(() => {
    const errors: Record<string, string | null> = {
      displayName: form.displayName.trim()
        ? null
        : t("mer.payments.errorDisplayNameRequired"),
      provider: form.provider ? null : t("mer.payments.errorProviderRequired"),
      returnUrl: httpsUrlError(form.returnUrl, t("mer.payments.errorHttpsUrl")),
      cancelUrl: httpsUrlError(form.cancelUrl, t("mer.payments.errorHttpsUrl")),
      webhookBaseUrl: httpsUrlError(
        form.webhookBaseUrl,
        t("mer.payments.errorHttpsUrl")
      ),
      bankBin: binError(form.bankBin, t("mer.payments.errorBankBin")),
      bankAccountNumber: accountError(
        form.bankAccountNumber,
        t("mer.payments.errorBankAccount")
      ),
      ipAddr:
        form.ipAddr && !/^(\d{1,3}\.){3}\d{1,3}$/.test(form.ipAddr)
          ? t("mer.payments.errorIpAddress")
          : null,
    };
    if (showBankFields) {
      if (!form.bankBin) errors.bankBin = t("mer.payments.errorBankFieldsRequired");
      if (!form.bankAccountNumber)
        errors.bankAccountNumber = t("mer.payments.errorBankFieldsRequired");
      if (!form.bankAccountName.trim())
        errors.bankAccountName = t("mer.payments.errorBankFieldsRequired");
    }
    for (const field of selectedProvider?.credentialFields ?? []) {
      if (!editing && field.required && !form.credentials[field.key]?.trim()) {
        errors[`credential:${field.key}`] = t(
          "mer.payments.errorCredentialRequired"
        );
      }
    }
    return errors;
  }, [form, editing, selectedProvider, showBankFields, t]);
  const formValid = Object.values(fieldErrors).every(value => !value);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      provider: providers.find(p => p.status === "ready")?.code ?? providers[0]?.code ?? "",
    });
    setFormOpen(true);
  };

  const openEdit = (connection: PaymentConnection) => {
    setEditing(connection);
    setForm({
      provider: connection.provider,
      environment: String(connection.environment),
      displayName: connection.displayName,
      credentials: {},
      returnUrl: configText(connection.config, "returnUrl"),
      cancelUrl: configText(connection.config, "cancelUrl"),
      webhookBaseUrl: configText(connection.config, "webhookBaseUrl"),
      bankBin: configText(connection.config, "bankBin", "bin"),
      bankAccountNumber: configText(
        connection.config,
        "accountNo",
        "bankAccountNumber",
        "accountNumber"
      ),
      bankAccountName: configText(
        connection.config,
        "accountName",
        "bankAccountName"
      ),
      storeId: configText(connection.config, "storeId"),
      ipAddr: configText(connection.config, "ipAddr"),
    });
    setFormOpen(true);
  };

  const save = async () => {
    if (!formValid) return;
    setSaving(true);
    try {
      const credentials: Record<string, string> = {};
      for (const [key, value] of Object.entries(form.credentials)) {
        if (value.trim()) credentials[key] = value.trim();
      }
      const config: Record<string, unknown> = {
        returnUrl: form.returnUrl.trim() || undefined,
        cancelUrl: form.cancelUrl.trim() || undefined,
        webhookBaseUrl: form.webhookBaseUrl.trim() || undefined,
        storeId: form.storeId.trim() || undefined,
        ipAddr: form.ipAddr.trim() || undefined,
      };
      if (showBankFields) {
        config.bankBin = form.bankBin || undefined;
        config.accountNo = form.bankAccountNumber || undefined;
        config.accountName = form.bankAccountName.trim() || undefined;
      }
      const body = {
        provider: form.provider,
        environment: form.environment as "sandbox" | "production",
        displayName: form.displayName.trim(),
        credentials,
        config,
      };
      if (editing) {
        await updatePaymentConnection(orgId, editing.id, body);
        notifySuccess(t("mer.payments.connectionUpdated"));
      } else {
        await createPaymentConnection(orgId, body);
        notifySuccess(t("mer.payments.connectionCreated"));
      }
      setFormOpen(false);
      reload();
    } catch (e) {
      notifyError(e, t("mer.payments.connectionSaveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      notifySuccess(success);
      reload();
    } catch (e) {
      notifyError(e, t("mer.payments.actionFailed"));
    }
  };

  const askConfirm = (
    title: string,
    message: string,
    confirmLabel: string,
    color: string,
    run: () => Promise<void>
  ) => setConfirm({ title, message, confirmLabel, color, run });

  return (
    <div>
      <ErrorNotice error={error} />
      {!isCore && (
        <Alert color="info" className="d-flex align-items-center gap-2">
          <i className="ri-information-line fs-18"></i>
          <span className="flex-grow-1">{t("mer.payments.connectionsManagedInCore")}</span>
          <Link href="/modules/payment-gateways/connections" className="btn btn-sm btn-primary">
            {t("mer.payments.openCoreConnections")}
          </Link>
        </Alert>
      )}
      <CrudDataTable
        title={t("mer.payments.connectionsTitle")}
        loading={loading}
        rows={pageRows}
        total={filtered.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        rowKey={row => row.id}
        searchValue={search}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder={t("mer.payments.searchConnections")}
        onAdd={isCore ? openCreate : undefined}
        addLabel={t("mer.payments.addConnection")}
        emptyTitle={t("mer.payments.noConnections")}
        emptyHint={t("mer.payments.noConnectionsHint")}
        toolbar={
          <>
            <FilterSelect
              ariaLabel={t("mer.payments.provider")}
              value={providerFilter}
              onChange={value => {
                setProviderFilter(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("mer.payments.allProviders") },
                ...providers.map(provider => ({
                  value: provider.code,
                  label: provider.name,
                })),
              ]}
            />
            <FilterSelect
              ariaLabel={t("mer.payments.environment")}
              value={environmentFilter}
              onChange={value => {
                setEnvironmentFilter(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("mer.payments.allEnvironments") },
                { value: "sandbox", label: t("mer.payments.environmentSandbox") },
                { value: "production", label: t("mer.payments.environmentProduction") },
              ]}
            />
            <FilterSelect
              ariaLabel={t("mer.payments.status")}
              value={stateFilter}
              onChange={value => {
                setStateFilter(value);
                setPage(1);
              }}
              options={[
                { value: "", label: t("mer.payments.allStates") },
                { value: "enabled", label: t("mer.payments.statusEnabled") },
                { value: "disabled", label: t("mer.payments.statusDisabled") },
              ]}
            />
          </>
        }
        columns={[
          {
            key: "name",
            header: t("mer.payments.connection"),
            render: row => (
              <div>
                <div className="fw-medium">{row.displayName}</div>
                <div className="text-muted fs-12">{providerName(row.provider)}</div>
              </div>
            ),
          },
          {
            key: "environment",
            header: t("mer.payments.environment"),
            render: row => <PaymentStatusBadge status={String(row.environment)} />,
          },
          {
            key: "status",
            header: t("mer.payments.status"),
            render: row => (
              <div className="d-flex gap-1 flex-wrap">
                <PaymentStatusBadge status={row.enabled ? "enabled" : "disabled"} />
                <PaymentStatusBadge status={row.status} />
              </div>
            ),
          },
          {
            key: "credentials",
            header: t("mer.payments.credentials"),
            render: row => {
              const configured = row.credentialFields.filter(f => f.configured).length;
              return (
                <span className="text-muted">
                  {t("mer.payments.credentialsConfigured", {
                    configured,
                    total: row.credentialFields.length,
                  })}
                </span>
              );
            },
          },
          {
            key: "lastTest",
            header: t("mer.payments.lastTest"),
            render: row =>
              row.lastTestedAt ? (
                <div>
                  <PaymentStatusBadge status={row.lastTestStatus ?? "untested"} />
                  <div className="text-muted fs-12">
                    {fmtDateTime(row.lastTestedAt, locale)}
                  </div>
                </div>
              ) : (
                <PaymentStatusBadge status="untested" />
              ),
          },
          {
            key: "updated",
            header: t("mer.payments.updatedAt"),
            render: row => fmtDateTime(row.updatedAt, locale),
          },
          {
            key: "actions",
            header: "",
            render: row =>
              isCore ? (
                <CrudRowActions
                  actions={[
                    {
                      label: t("mer.payments.edit"),
                      icon: "ri-pencil-fill",
                      onClick: () => openEdit(row),
                    },
                    {
                      label: t("mer.payments.testConnection"),
                      icon: "ri-pulse-line",
                      onClick: () =>
                        void runAction(
                          () => testPaymentConnection(orgId, row.id),
                          t("mer.payments.connectionTested")
                        ),
                    },
                    row.enabled
                      ? {
                          label: t("mer.payments.disable"),
                          icon: "ri-pause-circle-line",
                          color: "warning" as const,
                          onClick: () =>
                            askConfirm(
                              t("mer.payments.disableConnectionTitle"),
                              t("mer.payments.disableConnectionMessage", {
                                name: row.displayName,
                              }),
                              t("mer.payments.disable"),
                              "warning",
                              async () => {
                                await setPaymentConnectionEnabled(orgId, row.id, false);
                                notifySuccess(t("mer.payments.connectionDisabled"));
                                reload();
                              }
                            ),
                        }
                      : {
                          label: t("mer.payments.enable"),
                          icon: "ri-play-circle-line",
                          color: "success" as const,
                          onClick: () =>
                            askConfirm(
                              t("mer.payments.enableConnectionTitle"),
                              t("mer.payments.enableConnectionMessage", {
                                name: row.displayName,
                              }),
                              t("mer.payments.enable"),
                              "success",
                              async () => {
                                await setPaymentConnectionEnabled(orgId, row.id, true);
                                notifySuccess(t("mer.payments.connectionEnabled"));
                                reload();
                              }
                            ),
                        },
                    {
                      label: t("mer.common.delete"),
                      icon: "ri-delete-bin-fill",
                      color: "danger" as const,
                      onClick: () =>
                        askConfirm(
                          t("mer.payments.deleteConnectionTitle"),
                          t("mer.payments.deleteConnectionMessage", {
                            name: row.displayName,
                          }),
                          t("mer.common.delete"),
                          "danger",
                          async () => {
                            await deletePaymentConnection(orgId, row.id);
                            notifySuccess(t("mer.payments.connectionDeleted"));
                            reload();
                          }
                        ),
                    },
                  ]}
                />
              ) : null,
          },
        ]}
      />

      <Modal isOpen={formOpen} toggle={() => setFormOpen(false)} size="lg" centered>
        <ModalHeader toggle={() => setFormOpen(false)}>
          {editing
            ? t("mer.payments.editConnection")
            : t("mer.payments.addConnection")}
        </ModalHeader>
        <ModalBody>
          {editing?.webhookUrl && (
            <div className="mb-3">
              <DetailRow label={t("mer.payments.webhookUrl")}>
                {editing.webhookUrl}
              </DetailRow>
              <DetailRow label={t("mer.payments.status")}>
                <PaymentStatusBadge status={editing.status} />
              </DetailRow>
            </div>
          )}
          <Row>
            <Col md={6}>
              <Field label={t("mer.payments.provider")} error={fieldErrors.provider}>
                <Input
                  type="select"
                  className="form-select"
                  value={form.provider}
                  disabled={Boolean(editing)}
                  invalid={Boolean(fieldErrors.provider)}
                  onChange={e =>
                    setForm({ ...form, provider: e.target.value, credentials: {} })
                  }
                >
                  <option value="">{t("mer.payments.selectProvider")}</option>
                  {providers.map(provider => (
                    <option
                      key={provider.code}
                      value={provider.code}
                      disabled={provider.status !== "ready"}
                    >
                      {provider.name}
                      {provider.status !== "ready"
                        ? ` — ${t("mer.payments.statusPartnerRequired")}`
                        : ""}
                    </option>
                  ))}
                </Input>
              </Field>
            </Col>
            <Col md={6}>
              <Field label={t("mer.payments.environment")}>
                <Input
                  type="select"
                  className="form-select"
                  value={form.environment}
                  disabled={Boolean(editing)}
                  onChange={e => setForm({ ...form, environment: e.target.value })}
                >
                  <option value="sandbox" disabled={selectedProvider && !selectedProvider.sandboxAvailable}>
                    {t("mer.payments.environmentSandbox")}
                  </option>
                  <option value="production">
                    {t("mer.payments.environmentProduction")}
                  </option>
                </Input>
              </Field>
            </Col>
          </Row>
          <Field
            label={t("mer.payments.displayName")}
            error={form.displayName ? fieldErrors.displayName : null}
          >
            <Input
              type="text"
              value={form.displayName}
              placeholder={t("mer.payments.displayNamePlaceholder")}
              onChange={e => setForm({ ...form, displayName: e.target.value })}
            />
          </Field>

          {(selectedProvider?.credentialFields ?? []).length > 0 && (
            <>
              <h6 className="mt-4 mb-3">
                <i className="ri-key-2-line align-bottom me-1"></i>
                {t("mer.payments.credentials")}
              </h6>
              <Row>
                {(selectedProvider?.credentialFields ?? []).map(field => {
                  const state = editing?.credentialFields.find(f => f.key === field.key);
                  return (
                    <Col md={6} key={field.key}>
                      <Field
                        label={`${field.label}${field.required ? " *" : ""}`}
                        error={fieldErrors[`credential:${field.key}`] ?? null}
                        hint={
                          editing && state?.configured
                            ? t("mer.payments.credentialKeepHint")
                            : undefined
                        }
                      >
                        <Input
                          type={field.secret ? "password" : "text"}
                          autoComplete="off"
                          value={form.credentials[field.key] ?? ""}
                          placeholder={
                            state?.maskedValue ??
                            (state?.configured
                              ? t("mer.payments.credentialConfiguredPlaceholder")
                              : field.label)
                          }
                          invalid={Boolean(fieldErrors[`credential:${field.key}`])}
                          onChange={e =>
                            setForm({
                              ...form,
                              credentials: {
                                ...form.credentials,
                                [field.key]: e.target.value,
                              },
                            })
                          }
                        />
                      </Field>
                    </Col>
                  );
                })}
              </Row>
            </>
          )}

          <h6 className="mt-4 mb-3">
            <i className="ri-settings-3-line align-bottom me-1"></i>
            {t("mer.payments.connectionConfig")}
          </h6>
          <Row>
            <Col md={6}>
              <Field label={t("mer.payments.returnUrl")} error={fieldErrors.returnUrl}>
                <Input
                  type="url"
                  value={form.returnUrl}
                  placeholder="https://"
                  invalid={Boolean(fieldErrors.returnUrl)}
                  onChange={e => setForm({ ...form, returnUrl: e.target.value })}
                />
              </Field>
            </Col>
            <Col md={6}>
              <Field label={t("mer.payments.cancelUrl")} error={fieldErrors.cancelUrl}>
                <Input
                  type="url"
                  value={form.cancelUrl}
                  placeholder="https://"
                  invalid={Boolean(fieldErrors.cancelUrl)}
                  onChange={e => setForm({ ...form, cancelUrl: e.target.value })}
                />
              </Field>
            </Col>
            <Col md={12}>
              <Field
                label={t("mer.payments.webhookBaseUrl")}
                error={fieldErrors.webhookBaseUrl}
                hint={t("mer.payments.webhookBaseUrlHint")}
              >
                <Input
                  type="url"
                  value={form.webhookBaseUrl}
                  placeholder="https://"
                  invalid={Boolean(fieldErrors.webhookBaseUrl)}
                  onChange={e =>
                    setForm({ ...form, webhookBaseUrl: e.target.value })
                  }
                />
              </Field>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <Field label={t("mer.payments.storeId")}>
                <Input
                  type="text"
                  maxLength={64}
                  value={form.storeId}
                  onChange={e => setForm({ ...form, storeId: e.target.value })}
                />
              </Field>
            </Col>
            <Col md={6}>
              <Field label={t("mer.payments.ipAddress")} error={fieldErrors.ipAddr}>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={form.ipAddr}
                  placeholder="127.0.0.1"
                  invalid={Boolean(fieldErrors.ipAddr)}
                  onChange={e =>
                    setForm({
                      ...form,
                      ipAddr: e.target.value.replace(/[^\d.]/g, ""),
                    })
                  }
                />
              </Field>
            </Col>
          </Row>
          {showBankFields && (
            <Row>
              <Col md={4}>
                <Field label={t("mer.payments.bankBin")} error={fieldErrors.bankBin}>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.bankBin}
                    invalid={Boolean(fieldErrors.bankBin)}
                    onChange={e =>
                      setForm({ ...form, bankBin: digitsOnly(e.target.value) })
                    }
                  />
                </Field>
              </Col>
              <Col md={4}>
                <Field
                  label={t("mer.payments.bankAccountNumber")}
                  error={fieldErrors.bankAccountNumber}
                >
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={19}
                    value={form.bankAccountNumber}
                    invalid={Boolean(fieldErrors.bankAccountNumber)}
                    onChange={e =>
                      setForm({
                        ...form,
                        bankAccountNumber: digitsOnly(e.target.value),
                      })
                    }
                  />
                </Field>
              </Col>
              <Col md={4}>
                <Field
                  label={t("mer.payments.bankAccountName")}
                  error={fieldErrors.bankAccountName ?? null}
                >
                  <Input
                    type="text"
                    value={form.bankAccountName}
                    invalid={Boolean(fieldErrors.bankAccountName)}
                    onChange={e =>
                      setForm({ ...form, bankAccountName: e.target.value })
                    }
                  />
                </Field>
              </Col>
            </Row>
          )}
        </ModalBody>
        <ModalFooter>
          <Button color="light" onClick={() => setFormOpen(false)} disabled={saving}>
            {t("mer.common.cancel")}
          </Button>
          <Button color="primary" onClick={() => void save()} disabled={!formValid || saving}>
            {saving && <Spinner size="sm" className="me-2" />}
            {t("mer.common.save")}
          </Button>
        </ModalFooter>
      </Modal>

      <ConfirmModal
        open={Boolean(confirm)}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel={confirm?.confirmLabel ?? ""}
        color={confirm?.color}
        busy={confirmBusy}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          setConfirmBusy(true);
          confirm
            .run()
            .catch((e: unknown) => notifyError(e, t("mer.payments.actionFailed")))
            .finally(() => {
              setConfirmBusy(false);
              setConfirm(null);
            });
        }}
      />
    </div>
  );
}
