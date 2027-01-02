"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Input,
  Label,
  Row,
  Spinner,
  Table,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { getDefaultOrgId } from "@/lib/mer/auth";
import { matchesSearch } from "@/lib/mer/text";
import {
  listSettingHistory,
  listSettings,
  resetSetting,
  updateSetting,
  type EffectiveSetting,
  type SettingHistoryEntry,
} from "@/lib/mer/settings";
import {
  errText,
  fmtTime,
  useOrgId,
  WriteButton,
} from "@/components/mer/shared";

const MANAGE = "platform-core.manage";

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * Typed editor for json settings (loyalty tables, payroll brackets):
 * labelled fields per leaf, never a raw JSON box. Objects nest,
 * arrays of objects become one field group per row, primitive
 * arrays become one input per entry.
 */
function JsonFields({
  value,
  onChange,
  path,
}: {
  value: unknown;
  onChange: (next: unknown) => void;
  path: string;
}) {
  const { t } = useTranslation();
  if (Array.isArray(value)) {
    return (
      <div className="d-flex flex-column gap-2">
        {value.map((entry, index) => (
          <div key={index} className="border rounded p-2">
            <div className="text-muted small mb-1">
              {path} #{index + 1}
            </div>
            <JsonFields
              value={entry}
              path={`${path}.${index}`}
              onChange={next => {
                const copy = [...value];
                copy[index] = next;
                onChange(copy);
              }}
            />
          </div>
        ))}
      </div>
    );
  }
  if (value && typeof value === "object") {
    return (
      <Row>
        {Object.entries(value as Record<string, unknown>).map(
          ([field, entry]) => (
            <Col
              key={field}
              md={entry && typeof entry === "object" ? 12 : 4}
              className="mb-2"
            >
              <Label className="form-label small">{field}</Label>
              <JsonFields
                value={entry}
                path={`${path}.${field}`}
                onChange={next =>
                  onChange({
                    ...(value as Record<string, unknown>),
                    [field]: next,
                  })
                }
              />
            </Col>
          )
        )}
      </Row>
    );
  }
  if (typeof value === "boolean") {
    return (
      <Input
        type="select"
        value={value ? "true" : "false"}
        onChange={event => onChange(event.target.value === "true")}
      >
        <option value="true">true</option>
        <option value="false">false</option>
      </Input>
    );
  }
  if (value === null) {
    return (
      <Input
        type="text"
        value=""
        placeholder={t("mer.settings.nullPlaceholder")}
        onChange={event =>
          onChange(
            event.target.value.trim() === ""
              ? null
              : Number(event.target.value)
          )
        }
      />
    );
  }
  return (
    <Input
      type={typeof value === "number" ? "number" : "text"}
      step="any"
      value={String(value ?? "")}
      onChange={event =>
        onChange(
          typeof value === "number"
            ? Number(event.target.value)
            : event.target.value
        )
      }
    />
  );
}

function SettingEditor({
  setting,
  onSave,
  onReset,
  onBack,
  busy,
}: {
  setting: EffectiveSetting;
  onSave: (value: unknown) => void;
  onReset: () => void;
  onBack: () => void;
  busy: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState<unknown>(setting.value);
  useEffect(() => setDraft(setting.value), [setting.key, setting.value]);
  const label = i18n.language === "en" ? setting.labelEn : setting.labelVi;
  const description =
    i18n.language === "en" ? setting.descriptionEn : setting.descriptionVi;

  return (
    <Card>
      <CardHeader className="d-flex align-items-center justify-content-between">
        <div>
          <h5 className="mb-0">{label}</h5>
          <small className="text-muted">
            {setting.key} · {setting.module} · {setting.scope}
          </small>
        </div>
        <Button color="light" onClick={onBack}>
          {t("mer.settings.back")}
        </Button>
      </CardHeader>
      <CardBody>
        {description ? <p className="text-muted">{description}</p> : null}
        <Row>
          <Col md={4} className="mb-3">
            <Label className="form-label">{t("mer.settings.source")}</Label>
            <div>
              <Badge color={setting.source === "default" ? "secondary" : "primary"}>
                {setting.source}
              </Badge>{" "}
              <span className="text-muted small">
                {t("mer.settings.defaultValue")}:{" "}
                {displayValue(setting.defaultValue)}
              </span>
            </div>
          </Col>
          <Col md={8} className="mb-3">
            <Label className="form-label">{t("mer.settings.value")}</Label>
            {setting.type === "number" ? (
              <Input
                type="number"
                step={setting.integer ? 1 : "any"}
                min={setting.min}
                max={setting.max}
                value={String(draft ?? "")}
                onChange={event => setDraft(Number(event.target.value))}
              />
            ) : setting.type === "boolean" ? (
              <Input
                type="select"
                value={draft ? "true" : "false"}
                onChange={event => setDraft(event.target.value === "true")}
              >
                <option value="true">true</option>
                <option value="false">false</option>
              </Input>
            ) : setting.type === "select" ? (
              <Input
                type="select"
                value={String(draft ?? "")}
                onChange={event => setDraft(event.target.value)}
              >
                {(setting.options ?? []).map(option => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Input>
            ) : setting.type === "json" ? (
              <JsonFields value={draft} onChange={setDraft} path={setting.key} />
            ) : (
              <Input
                type="text"
                value={String(draft ?? "")}
                onChange={event => setDraft(event.target.value)}
              />
            )}
          </Col>
        </Row>
        <div className="d-flex gap-2">
          <WriteButton
            permission={MANAGE}
            color="primary"
            disabled={busy}
            onClick={() => onSave(draft)}
          >
            {t("mer.settings.save")}
          </WriteButton>
          <WriteButton
            permission={MANAGE}
            color="light"
            disabled={busy || setting.source === "default"}
            onClick={onReset}
          >
            {t("mer.settings.reset")}
          </WriteButton>
        </div>
      </CardBody>
    </Card>
  );
}

export default function SettingsSection() {
  const { t, i18n } = useTranslation();
  const orgId = useOrgId(getDefaultOrgId);
  const [settings, setSettings] = useState<EffectiveSetting[] | null>(null);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [history, setHistory] = useState<SettingHistoryEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!orgId) return;
    try {
      setSettings(await listSettings(orgId));
    } catch (e) {
      setError(errText(e));
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  const selected = useMemo(
    () => settings?.find(setting => setting.key === selectedKey) ?? null,
    [settings, selectedKey]
  );

  useEffect(() => {
    if (!orgId || !selectedKey) {
      setHistory([]);
      return;
    }
    void listSettingHistory(orgId, selectedKey)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [orgId, selectedKey, settings]);

  const modules = useMemo(
    () => [...new Set((settings ?? []).map(setting => setting.module))].sort(),
    [settings]
  );
  const visible = useMemo(
    () =>
      (settings ?? []).filter(
        setting =>
          (!moduleFilter || setting.module === moduleFilter) &&
          (!search ||
            matchesSearch(
              search,
              setting.key,
              setting.module,
              setting.labelVi,
              setting.labelEn
            ))
      ),
    [settings, search, moduleFilter]
  );

  const act = async (run: () => Promise<EffectiveSetting>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await run();
      setNotice(t("mer.settings.saved"));
      await load();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-content">
      <div className="container-fluid">
        <Row>
          <Col xs={12}>
            <div className="page-title-box d-sm-flex align-items-center justify-content-between">
              <h4 className="mb-sm-0">{t("mer.settings.title")}</h4>
            </div>
            <p className="text-muted">{t("mer.settings.hint")}</p>
          </Col>
        </Row>
        {error ? <Alert color="danger">{error}</Alert> : null}
        {notice ? <Alert color="success">{notice}</Alert> : null}
        {!settings && !error ? (
          <div className="text-center py-5">
            <Spinner />
          </div>
        ) : selected ? (
          <>
            <SettingEditor
              setting={selected}
              busy={busy}
              onBack={() => setSelectedKey(null)}
              onSave={value =>
                void act(() => updateSetting(orgId, selected.key, value))
              }
              onReset={() =>
                void act(() => resetSetting(orgId, selected.key))
              }
            />
            <Card>
              <CardHeader>
                <h5 className="mb-0">{t("mer.settings.history")}</h5>
              </CardHeader>
              <CardBody>
                {history.length === 0 ? (
                  <p className="text-muted mb-0">
                    {t("mer.settings.noHistory")}
                  </p>
                ) : (
                  <Table responsive className="align-middle mb-0">
                    <thead>
                      <tr>
                        <th>{t("mer.settings.action")}</th>
                        <th>{t("mer.settings.before")}</th>
                        <th>{t("mer.settings.after")}</th>
                        <th>{t("mer.settings.actor")}</th>
                        <th>{t("mer.settings.time")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map(entry => (
                        <tr key={entry.id}>
                          <td>{entry.action}</td>
                          <td>{displayValue(entry.before)}</td>
                          <td>{displayValue(entry.after)}</td>
                          <td>{entry.actorId ?? "—"}</td>
                          <td>{fmtTime(entry.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
              </CardBody>
            </Card>
          </>
        ) : (
          <Card>
            <CardHeader>
              <Row className="g-2">
                <Col md={6}>
                  <Input
                    type="search"
                    placeholder={t("mer.settings.search")}
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Input
                    type="select"
                    value={moduleFilter}
                    onChange={event => setModuleFilter(event.target.value)}
                  >
                    <option value="">{t("mer.settings.allModules")}</option>
                    {modules.map(module => (
                      <option key={module} value={module}>
                        {module}
                      </option>
                    ))}
                  </Input>
                </Col>
              </Row>
            </CardHeader>
            <CardBody>
              <Table responsive hover className="align-middle mb-0">
                <thead>
                  <tr>
                    <th>{t("mer.settings.setting")}</th>
                    <th>{t("mer.settings.module")}</th>
                    <th>{t("mer.settings.value")}</th>
                    <th>{t("mer.settings.source")}</th>
                    <th>{t("mer.settings.updated")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(setting => (
                    <tr
                      key={setting.key}
                      role="button"
                      onClick={() => setSelectedKey(setting.key)}
                    >
                      <td>
                        <div>
                          {i18n.language === "en"
                            ? setting.labelEn
                            : setting.labelVi}
                        </div>
                        <small className="text-muted">{setting.key}</small>
                      </td>
                      <td>{setting.module}</td>
                      <td>{displayValue(setting.value)}</td>
                      <td>
                        <Badge
                          color={
                            setting.source === "default"
                              ? "secondary"
                              : "primary"
                          }
                        >
                          {setting.source}
                        </Badge>
                      </td>
                      <td>
                        {setting.updatedAt
                          ? fmtTime(setting.updatedAt)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              {visible.length === 0 ? (
                <p className="text-muted mt-3 mb-0">
                  {t("mer.settings.empty")}
                </p>
              ) : null}
            </CardBody>
          </Card>
        )}
      </div>
    </div>
  );
}
