"use client";

// Section configuration for the MER Platform group screens. Each entry
// maps a declared submenu to its real backend list/create/edit/action
// surface; PlatformCrudView renders the Velzon dashboard + CRUD shell.

import {
  type PlatformField,
  type PlatformSectionConfig,
} from "./PlatformCrudView";
import {
  actionsField,
  conditionsField,
  entryFieldsField,
  fieldDefinitionsField,
} from "./builders";
import i18n from "@/components/Common/data/i18n";
import { MER_API_URL } from "@/lib/mer/api";
// Labels resolve through the shared i18next instance (keySeparator:
// false). Every section config below is a FACTORY invoked during render
// by the section wrappers (which subscribe via useTranslation), so a
// language switch rebuilds titles/columns/fields in the new language
// without a reload — never resolve t() into module-level constants.
const t = (key: string, options?: Record<string, unknown>): string =>
  i18n.t(key, options as never) as unknown as string;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugField = (
  name: string,
  label: string,
  required = true
): PlatformField => ({
  name,
  label,
  required,
  pattern: SLUG,
  patternMessage: t("mer.platform.valueMayOnlyContainLowercaseLettersNumbers", { v0: label }),
  placeholder: "vi-du-ma",
  col: 6,
});
const text = (
  name: string,
  label: string,
  extra: Partial<PlatformField> = {}
): PlatformField => ({ name, label, col: 6, ...extra });
const select = (
  name: string,
  label: string,
  options: [string, string][],
  extra: Partial<PlatformField> = {}
): PlatformField => ({
  name,
  label,
  type: "select",
  col: 6,
  options: options.map(([value, textLabel]) => ({ value, label: textLabel })),
  ...extra,
});
const localeField = () => select(
  "locale",
  t("mer.platform.language"),
  [
    ["vi", t("mer.platform.vietnamese")],
    ["en", "English"],
  ],
  { required: true }
);
const siteFields = (): PlatformField[] => [
  text("name", t("mer.platform.websiteName"), { required: true }),
  {
    name: "domains",
    label: t("mer.platform.domainsCommaSeparated"),
    kind: "csv",
    required: true,
    placeholder: "mercms.shop, www.mercms.shop",
    validate: value =>
      value
        .split(",")
        .every(d => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d.trim()))
        ? null
        : t("mer.platform.domainFormatIsInvalid"),
  },
  text("primaryDomain", t("mer.platform.primaryDomain"), {
    placeholder: "mercms.shop",
  }),
  localeField(),
  text("timezone", t("mer.platform.timeZone"), { placeholder: "Asia/Ho_Chi_Minh" }),
];

// ── platform-core ────────────────────────────────────────────────────────────

export const platformCoreSections = (): Record<string, PlatformSectionConfig> => ({
  modules: {
    moduleSlug: "platform-core",
    moduleTitle: t("mer.platform.platformCore"),
    title: t("mer.platform.platformModules"),
    listPath: "/modules",
    groupBy: "tier",
    columns: [
      { key: "name", header: "Module", kind: "strong" },
      { key: "slug", header: t("mer.platform.code") },
      { key: "version", header: t("mer.platform.version") },
      { key: "group", header: t("mer.platform.group") },
      { key: "tier", header: t("mer.platform.tier"), kind: "status" },
      { key: "core", header: t("mer.platform.core") },
    ],
    actions: [
      {
        label: t("mer.platform.enableModule"),
        icon: "ri-toggle-line",
        when: row => row.core !== true,
        path: () => "/enable",
        body: row => ({ modules: [row.slug] }),
        success: t("mer.platform.moduleEnabledForTheOrganisation"),
      },
      {
        label: t("mer.platform.disableModule"),
        icon: "ri-toggle-fill",
        color: "warning",
        when: row => row.core !== true,
        path: row => `/modules/${row.slug}/disable`,
        confirm: t("mer.platform.disableThisModuleItsDataWillBe"),
        success: t("mer.platform.moduleDisabled"),
      },
    ],
    emptyHint: t("mer.platform.thePlatformModuleCatalogueWillAppearHere"),
  },
  "site-modules": {
    moduleSlug: "platform-core",
    moduleTitle: t("mer.platform.platformCore"),
    title: t("mer.platform.organisationModules"),
    listPath: "/site-modules",
    groupBy: "enabled",
    columns: [
      { key: "name", header: "Module", kind: "strong" },
      { key: "slug", header: t("mer.platform.code") },
      { key: "version", header: t("mer.platform.version") },
      { key: "tier", header: t("mer.platform.tier"), kind: "status" },
      { key: "enabled", header: t("mer.platform.enabled") },
      { key: "autoEnabled", header: t("mer.platform.byDependency") },
    ],
  },
  flags: {
    moduleSlug: "platform-core",
    moduleTitle: t("mer.platform.platformCore"),
    title: t("mer.platform.featureFlag"),
    listPath: "/flags",
    groupBy: "defaultEnabled",
    columns: [
      { key: "key", header: t("mer.platform.key"), kind: "strong" },
      { key: "description", header: t("mer.platform.description") },
      { key: "defaultEnabled", header: t("mer.platform.enabledByDefault") },
      { key: "rolloutPercent", header: t("mer.platform.rolloutPercentage") },
    ],
    rowKey: row => String(row.key),
    // Flag definitions/rollout are platform-scope; a tenant only sets
    // its own override, so the edit form is exactly that toggle.
    edit: {
      path: row => `/flags/${row.key}`,
      method: "PUT",
      fields: [
        { name: "enabled", label: t("mer.platform.enableForThisOrganisation"), type: "checkbox", col: 6 },
      ],
      body: values => ({ enabledForTenant: values.enabled === true }),
      success: t("mer.platform.featureFlagUpdatedForTheOrganisation"),
    },
  },
  history: {
    moduleSlug: "platform-core",
    moduleTitle: t("mer.platform.platformCore"),
    title: t("mer.platform.moduleEnableDisableHistory"),
    listPath: "/history",
    groupBy: "action",
    columns: [
      { key: "slug", header: "Module", kind: "strong" },
      { key: "action", header: t("mer.platform.action") },
      { key: "actorId", header: t("mer.platform.performedBy") },
      { key: "at", header: t("mer.platform.time"), kind: "time" },
      { key: "createdAt", header: t("mer.platform.recordedDate"), kind: "time" },
    ],
  },
  lifecycle: {
    moduleSlug: "platform-core",
    moduleTitle: t("mer.platform.platformCore"),
    title: t("mer.platform.moduleLifecycle"),
    listPath: "/lifecycle",
    groupBy: "status",
    columns: [
      { key: "slug", header: "Module", kind: "strong" },
      { key: "version", header: t("mer.platform.version") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    headerActions: [
      {
        label: t("mer.platform.installModule"),
        icon: "ri-download-line",
        path: "/lifecycle/install",
        fields: [slugField("slug", t("mer.platform.moduleCode")), text("version", t("mer.platform.version"), { required: true, placeholder: "1.0.0" })],
        success: t("mer.platform.moduleInstalled"),
      },
      {
        label: t("mer.platform.upgradeModule"),
        icon: "ri-arrow-up-circle-line",
        path: "/lifecycle/upgrade",
        fields: [slugField("slug", t("mer.platform.moduleCode")), text("version", t("mer.platform.targetVersion"), { required: true, placeholder: "1.1.0" })],
        success: t("mer.platform.moduleUpgraded"),
      },
      {
        label: t("mer.platform.uninstallModule"),
        icon: "ri-delete-bin-line",
        path: "/lifecycle/uninstall",
        fields: [slugField("slug", t("mer.platform.moduleCode"))],
        success: t("mer.platform.moduleUninstalled"),
      },
      {
        label: t("mer.platform.rollBackVersion"),
        icon: "ri-history-line",
        path: "/lifecycle/rollback",
        fields: [slugField("slug", t("mer.platform.moduleCode")), text("version", t("mer.platform.rollbackVersion"), { placeholder: "1.0.0" })],
        success: t("mer.platform.moduleVersionRolledBack"),
      },
    ],
  },
});

// ── site-builder ─────────────────────────────────────────────────────────────

export const siteBuilderSections = (): Record<string, PlatformSectionConfig> => ({
  sites: {
    moduleSlug: "site-builder",
    moduleTitle: t("mer.platform.siteBuilder"),
    title: "Website",
    listPath: "/sites",
    columns: [
      { key: "name", header: "Website", kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "primaryDomain", header: t("mer.platform.primaryDomain") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "locale", header: t("mer.platform.language") },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.addWebsite"),
      path: "/sites",
      fields: [slugField("code", t("mer.platform.websiteCode")), ...siteFields()],
      success: t("mer.platform.websiteCreated"),
    },
    edit: {
      path: row => `/sites/${row.id}`,
      fields: siteFields(),
      success: t("mer.platform.websiteUpdated"),
    },
    actions: [
      {
        label: t("mer.platform.publish"),
        icon: "ri-global-line",
        when: row => row.status !== "published",
        path: row => `/sites/${row.id}/publish`,
        success: t("mer.platform.websitePublished"),
      },
      {
        label: t("mer.platform.suspend"),
        icon: "ri-pause-circle-line",
        color: "warning",
        when: row => row.status === "published",
        path: row => `/sites/${row.id}/suspend`,
        confirm: t("mer.platform.suspendThisWebsiteVisitorsWillNotBe"),
        success: t("mer.platform.websiteSuspended"),
      },
    ],
    emptyHint: t("mer.platform.createYourFirstWebsiteOrProvisionOne"),
  },
});

// ── content-cms ──────────────────────────────────────────────────────────────

const entryTransitions = (): [string, string, string][] => [
  ["in_review", t("mer.platform.submitForReview"), "draft"],
  ["published", t("mer.platform.publish"), "in_review"],
  ["draft", t("mer.platform.returnToDraft"), "in_review"],
  ["archived", t("mer.platform.archive"), "published"],
];

const contentFieldTypes = () => [
  { value: "text", label: t("mer.platform.text") },
  { value: "richtext", label: t("mer.platform.richText") },
  { value: "number", label: t("mer.platform.number") },
  { value: "boolean", label: t("mer.platform.trueFalse") },
  { value: "date", label: t("mer.platform.date") },
  { value: "select", label: t("mer.platform.selectList") },
  { value: "media", label: t("mer.platform.builder.media") },
];

const categoryAttributeTypes = () => [
  { value: "text", label: t("mer.platform.text") },
  { value: "number", label: t("mer.platform.number") },
  { value: "select", label: t("mer.platform.selectList") },
  { value: "boolean", label: t("mer.platform.trueFalse") },
];

export const contentCmsSections = (): Record<string, PlatformSectionConfig> => ({
  types: {
    moduleSlug: "content-cms",
    moduleTitle: t("mer.platform.contentManagementCms"),
    title: t("mer.platform.contentType"),
    listPath: "/types",
    groupBy: "code",
    columns: [
      { key: "name", header: t("mer.platform.contentType"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "fields", header: t("mer.platform.fieldCount"), kind: "count" },
      { key: "createdAt", header: t("mer.platform.createdDate"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.addContentType"),
      path: "/types",
      fields: [
        slugField("code", t("mer.platform.contentTypeCode")),
        text("name", t("mer.platform.contentTypeName"), { required: true }),
        fieldDefinitionsField("fields", t("mer.platform.dataField"), {
          required: true,
          types: contentFieldTypes(),
        }),
      ],
      success: t("mer.platform.contentTypeCreated"),
    },
  },
  entries: {
    moduleSlug: "content-cms",
    moduleTitle: t("mer.platform.contentManagementCms"),
    title: t("mer.platform.contentItem"),
    listPath: "/entries",
    columns: [
      { key: "title", header: t("mer.platform.title"), kind: "strong" },
      { key: "typeCode", header: t("mer.platform.contentType") },
      { key: "slug", header: t("mer.platform.path") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "locale", header: t("mer.platform.language") },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.addContentItem"),
      path: "/entries",
      fields: [
        slugField("typeCode", t("mer.platform.contentTypeCode")),
        text("title", t("mer.platform.title"), { required: true }),
        slugField("slug", t("mer.platform.path")),
        localeField(),
        entryFieldsField("fields", t("mer.platform.contentByField")),
      ],
      success: t("mer.platform.contentItemCreatedAsADraft"),
    },
    edit: {
      path: row => `/entries/${row.id}`,
      fields: [
        text("typeCode", t("mer.platform.contentType"), { disabled: true }),
        text("title", t("mer.platform.title"), { required: true }),
        slugField("slug", t("mer.platform.path")),
        localeField(),
        entryFieldsField("fields", t("mer.platform.contentByField")),
      ],
      body: values => ({
        title: values.title,
        slug: values.slug,
        locale: values.locale,
        fields: JSON.parse(String(values.fields || "{}")),
      }),
      success: t("mer.platform.contentItemUpdated"),
    },
    actions: entryTransitions().map(([to, label, from]) => ({
      label,
      icon: "ri-arrow-right-circle-line",
      when: (row: Record<string, unknown>) => row.status === from,
      path: (row: Record<string, unknown>) => `/entries/${row.id}/transition`,
      body: () => ({ to }),
      success: t("mer.platform.contentItemMovedValue", { v0: label.toLowerCase() }),
    })),
  },
});

// ── website-packs ────────────────────────────────────────────────────────────

const provisionFields = (): PlatformField[] => [
  slugField("siteCode", t("mer.platform.websiteCode")),
  text("siteName", t("mer.platform.websiteName"), { required: true }),
  {
    name: "domains",
    label: t("mer.platform.domainsCommaSeparated"),
    kind: "csv",
    required: true,
    placeholder: "mercms.shop",
  },
  text("primaryDomain", t("mer.platform.primaryDomain")),
  localeField(),
  text("timezone", t("mer.platform.timeZone"), { placeholder: "Asia/Ho_Chi_Minh" }),
  { name: "withSampleData", label: t("mer.platform.includeSampleContent"), type: "checkbox", col: 6 },
];

export const websitePacksSections = (): Record<string, PlatformSectionConfig> => ({
  blueprints: {
    moduleSlug: "website-packs",
    moduleTitle: t("mer.platform.websitePackage"),
    title: t("mer.platform.websitePackageLibrary"),
    listPath: "/blueprints",
    groupBy: "code",
    columns: [
      { key: "name", header: t("mer.platform.websitePackage"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "version", header: t("mer.platform.version") },
      { key: "description", header: t("mer.platform.description") },
      { key: "modules", header: t("mer.platform.moduleCount"), kind: "count" },
      { key: "contentTypes", header: t("mer.platform.contentType"), kind: "count" },
    ],
    actions: [
      {
        label: t("mer.platform.buildAWebsiteFromThisPackage"),
        icon: "ri-magic-line",
        path: () => "/provision",
        fields: provisionFields(),
        body: (row, values) => ({
          blueprintCode: row.code,
          siteCode: values.siteCode,
          siteName: values.siteName,
          domains: String(values.domains ?? "")
            .split(",")
            .map(d => d.trim())
            .filter(Boolean),
          primaryDomain: values.primaryDomain || undefined,
          locale: values.locale || undefined,
          timezone: values.timezone || undefined,
          withSampleData: values.withSampleData === true,
        }),
        success: t("mer.platform.websiteBuiltFromTheSelectedPackage"),
      },
    ],
  },
  provision: {
    moduleSlug: "website-packs",
    moduleTitle: t("mer.platform.websitePackage"),
    title: t("mer.platform.provisionWebsite"),
    columns: [],
    standalone: {
      intro:
        t("mer.platform.buildACompleteWebsiteFromATemplate"),
      fields: [slugField("blueprintCode", t("mer.platform.websitePackageCode")), ...provisionFields()],
      submitLabel: t("mer.platform.provisionWebsite"),
      path: "/provision",
      body: values => ({
        blueprintCode: values.blueprintCode,
        siteCode: values.siteCode,
        siteName: values.siteName,
        domains: String(values.domains ?? "")
          .split(",")
          .map(d => d.trim())
          .filter(Boolean),
        primaryDomain: values.primaryDomain || undefined,
        locale: values.locale || undefined,
        timezone: values.timezone || undefined,
        withSampleData: values.withSampleData === true,
      }),
      success: t("mer.platform.websiteProvisioned"),
    },
  },
});

// ── customization-engine ─────────────────────────────────────────────────────

const customFieldTypes = (): [string, string][] => [
  ["text", t("mer.platform.text")],
  ["richtext", t("mer.platform.richText")],
  ["number", t("mer.platform.number")],
  ["boolean", t("mer.platform.trueFalse")],
  ["date", t("mer.platform.date")],
  ["select", t("mer.platform.selectList")],
  ["media", t("mer.platform.builder.media")],
  ["computed", t("mer.platform.computed")],
];

export const customizationSections = (): Record<string, PlatformSectionConfig> => ({
  objects: {
    moduleSlug: "customization-engine",
    moduleTitle: t("mer.platform.customizationEngine"),
    title: t("mer.platform.customObject"),
    listPath: "/objects",
    groupBy: "code",
    columns: [
      { key: "name", header: t("mer.platform.object"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "description", header: t("mer.platform.description") },
      { key: "fields", header: t("mer.platform.fieldCount"), kind: "count" },
      { key: "createdAt", header: t("mer.platform.createdDate"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.addObject"),
      path: "/objects",
      fields: [
        slugField("code", t("mer.platform.objectCode")),
        text("name", t("mer.platform.objectName"), { required: true }),
        text("description", t("mer.platform.description"), { col: 12 }),
        fieldDefinitionsField("fields", t("mer.platform.dataField"), {
          required: true,
          customObject: true,
          types: customFieldTypes().map(([value, label]) => ({ value, label })),
        }),
      ],
      success: t("mer.platform.customObjectCreated"),
    },
  },
  fields: {
    moduleSlug: "customization-engine",
    moduleTitle: t("mer.platform.customizationEngine"),
    title: t("mer.platform.customField"),
    listPath: "/fields",
    groupBy: "objectType",
    columns: [
      { key: "label", header: t("mer.platform.field"), kind: "strong" },
      { key: "key", header: t("mer.platform.key") },
      { key: "objectType", header: t("mer.platform.object") },
      { key: "type", header: t("mer.platform.type") },
      { key: "required", header: t("mer.platform.required") },
    ],
    create: {
      label: t("mer.platform.addCustomField"),
      path: "/fields",
      fields: [
        slugField("objectType", t("mer.platform.object")),
        slugField("key", t("mer.platform.fieldKey")),
        text("label", t("mer.platform.displayLabel"), { required: true }),
        select("type", t("mer.platform.fieldType"), customFieldTypes(), { required: true }),
        { name: "required", label: t("mer.platform.requiredInput"), type: "checkbox", col: 6 },
        {
          name: "options",
          label: t("mer.platform.choicesForListTypeCommaSeparated"),
          kind: "csv",
        },
        text("formula", t("mer.platform.formulaForComputedField"), { col: 12 }),
      ],
      success: t("mer.platform.customFieldAdded"),
    },
    remove: {
      path: row => `/fields/${row.id}`,
      label: row => t("mer.platform.fieldValue", { v0: String(row.label ?? row.key) }),
      success: t("mer.platform.customFieldDeleted"),
    },
  },
  rules: {
    moduleSlug: "customization-engine",
    moduleTitle: t("mer.platform.customizationEngine"),
    title: t("mer.platform.customRule"),
    listPath: "/rules",
    groupBy: "trigger",
    columns: [
      { key: "name", header: t("mer.platform.rule"), kind: "strong" },
      { key: "objectCode", header: t("mer.platform.object") },
      { key: "trigger", header: t("mer.platform.runTiming") },
      { key: "enabled", header: t("mer.platform.enabled") },
    ],
    create: {
      label: t("mer.platform.addRule"),
      path: "/rules",
      fields: [
        slugField("objectCode", t("mer.platform.objectCode")),
        text("name", t("mer.platform.ruleName"), { required: true }),
        select(
          "trigger",
          t("mer.platform.runTiming"),
          [
            ["beforeCreate", t("mer.platform.beforeCreate")],
            ["afterCreate", t("mer.platform.afterCreate")],
            ["beforeUpdate", t("mer.platform.beforeUpdate")],
            ["afterUpdate", t("mer.platform.afterUpdate")],
          ],
          { required: true }
        ),
        { name: "enabled", label: t("mer.platform.enableRule"), type: "checkbox", col: 6 },
        conditionsField("conditions", t("mer.platform.condition")),
        actionsField("actions", t("mer.platform.action0848")),
      ],
      success: t("mer.platform.customRuleCreated"),
    },
    remove: {
      path: row => `/rules/${row.id}`,
      label: row => t("mer.platform.ruleValue", { v0: String(row.name) }),
      success: t("mer.platform.ruleDeleted"),
    },
  },
  versions: {
    moduleSlug: "customization-engine",
    moduleTitle: t("mer.platform.customizationEngine"),
    title: t("mer.platform.configurationVersion"),
    listPath: "/versions",
    groupBy: "action",
    columns: [
      { key: "version", header: t("mer.platform.version"), kind: "strong" },
      { key: "action", header: t("mer.platform.change") },
      { key: "summary", header: t("mer.platform.summary") },
      { key: "at", header: t("mer.platform.time"), kind: "time" },
    ],
    headerActions: [
      {
        label: t("mer.platform.rollBackVersion"),
        icon: "ri-history-line",
        path: "/rollback",
        fields: [
          {
            name: "version",
            label: t("mer.platform.targetVersion"),
            type: "number",
            min: 1,
            required: true,
            col: 6,
          },
        ],
        success: t("mer.platform.customConfigurationRolledBack"),
      },
    ],
  },
});

// ── headless-api ─────────────────────────────────────────────────────────────

export const headlessApiSections = (): Record<string, PlatformSectionConfig> => ({
  keys: {
    moduleSlug: "headless-api",
    moduleTitle: t("mer.platform.websiteConnections"),
    title: t("mer.platform.websiteAccessKey"),
    listPath: "/keys",
    groupBy: "environment",
    columns: [
      { key: "name", header: t("mer.platform.keyName"), kind: "strong" },
      { key: "prefix", header: t("mer.platform.prefix") },
      { key: "environment", header: t("mer.platform.environment") },
      { key: "scopes", header: t("mer.platform.permissionScopes") },
      { key: "rateLimitPerMinute", header: t("mer.platform.limitMinute") },
      { key: "lastUsedAt", header: t("mer.platform.lastUsed"), kind: "time" },
      { key: "revokedAt", header: t("mer.platform.revokedAt"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.createAccessKey"),
      path: "/keys",
      fields: [
        text("siteId", t("mer.platform.websiteCode"), {
          required: true,
          helpText: t("mer.platform.theWebsiteCodeInSiteBuilder"),
        }),
        text("name", t("mer.platform.keyName"), { required: true, placeholder: t("mer.platform.customerHomepage") }),
        select(
          "environment",
          t("mer.platform.environment"),
          [
            ["live", t("mer.platform.production")],
            ["test", t("mer.platform.staging")],
          ],
          { required: true }
        ),
        {
          name: "scopes",
          label: t("mer.platform.permissionScopesCommaSeparated"),
          kind: "csv",
          required: true,
          placeholder: "content:read, site:read",
          validate: value =>
            value
              .split(",")
              .every(s => ["content:read", "site:read"].includes(s.trim()))
              ? null
              : t("mer.platform.permissionScopesMayOnlyIncludeContentRead"),
        },
        {
          name: "rateLimitPerMinute",
          label: t("mer.platform.callLimitMinute"),
          type: "number",
          min: 1,
          max: 10000,
          col: 6,
        },
      ],
      secretOf: result => {
        const record = result as { rawKey?: string; key?: unknown } | null;
        return typeof record?.rawKey === "string" ? record.rawKey : null;
      },
      success: t("mer.platform.websiteAccessKeyCreated"),
    },
    actions: [
      {
        label: t("mer.platform.revokeKey"),
        icon: "ri-key-line",
        color: "danger",
        when: row => !row.revokedAt,
        path: row => `/keys/${row.id}/revoke`,
        confirm: t("mer.platform.revokeThisKeyWebsitesUsingItWill"),
        success: t("mer.platform.accessKeyRevoked"),
      },
    ],
    emptyHint: t("mer.platform.createAKeySoTheCustomerWebsite"),
  },
});

// ── extension-sdk ────────────────────────────────────────────────────────────

export const extensionSdkSections = (): Record<string, PlatformSectionConfig> => ({
  plugins: {
    moduleSlug: "extension-sdk",
    moduleTitle: t("mer.platform.systemExtensions"),
    title: "Plugin",
    listPath: "/plugins",
    groupBy: "code",
    columns: [
      { key: "name", header: "Plugin", kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "version", header: t("mer.platform.version") },
      { key: "apiVersion", header: t("mer.platform.compatibility") },
      { key: "description", header: t("mer.platform.description") },
    ],
    create: {
      label: t("mer.platform.registerPlugin"),
      path: "/plugins",
      fields: [
        slugField("code", t("mer.platform.pluginCode")),
        text("name", t("mer.platform.pluginName"), { required: true }),
        text("version", t("mer.platform.version"), { required: true, placeholder: "1.0.0" }),
        text("apiVersion", t("mer.platform.compatibleVersion"), {
          required: true,
          placeholder: "1.0",
        }),
        text("description", t("mer.platform.description"), { col: 12 }),
        {
          name: "hooks",
          label: t("mer.platform.extensionPointsUsedCommaSeparated"),
          kind: "csv",
        },
      ],
      success: t("mer.platform.pluginRegistered"),
    },
    actions: [
      {
        label: t("mer.platform.install"),
        icon: "ri-download-line",
        path: row => `/plugins/${row.code}/install`,
        success: t("mer.platform.pluginInstalledForTheOrganisation"),
      },
      {
        label: t("mer.platform.enablePlugin"),
        icon: "ri-toggle-line",
        path: row => `/plugins/${row.code}/enable`,
        success: t("mer.platform.pluginEnabled"),
      },
      {
        label: t("mer.platform.disablePlugin"),
        icon: "ri-toggle-fill",
        color: "warning",
        path: row => `/plugins/${row.code}/disable`,
        success: t("mer.platform.pluginDisabled"),
      },
      {
        label: t("mer.platform.uninstall"),
        icon: "ri-delete-bin-line",
        color: "danger",
        path: row => `/plugins/${row.code}/uninstall`,
        confirm: t("mer.platform.uninstallThePluginFromTheOrganisationThe"),
        success: t("mer.platform.pluginUninstalled"),
      },
    ],
  },
  installed: {
    moduleSlug: "extension-sdk",
    moduleTitle: t("mer.platform.systemExtensions"),
    title: t("mer.platform.installedPlugins"),
    listPath: "/installed",
    groupBy: "install.status",
    columns: [
      { key: "plugin.name", header: "Plugin", kind: "strong" },
      { key: "plugin.code", header: t("mer.platform.code") },
      { key: "plugin.version", header: t("mer.platform.version") },
      { key: "install.status", header: t("mer.platform.status"), kind: "status" },
      { key: "install.installedAt", header: t("mer.platform.installedDate"), kind: "time" },
    ],
    rowKey: row =>
      String((row.plugin as Record<string, unknown> | undefined)?.code ?? JSON.stringify(row)),
  },
  hooks: {
    moduleSlug: "extension-sdk",
    moduleTitle: t("mer.platform.systemExtensions"),
    title: t("mer.platform.extensionPoints"),
    listPath: "/hooks",
    groupBy: "blockable",
    columns: [
      { key: "name", header: t("mer.platform.extensionPoints"), kind: "strong" },
      { key: "description", header: t("mer.platform.description") },
      { key: "blockable", header: t("mer.platform.canBlockActions") },
    ],
    rowKey: row => String(row.name),
  },
  policy: {
    moduleSlug: "extension-sdk",
    moduleTitle: t("mer.platform.systemExtensions"),
    title: t("mer.platform.versionPolicy"),
    listPath: "/policy",
    groupBy: "currentVersion",
    columns: [
      { key: "currentVersion", header: t("mer.platform.currentVersion"), kind: "strong" },
      { key: "supportedVersions", header: t("mer.platform.supportedVersions") },
      { key: "minExtensionApiVersion", header: t("mer.platform.minimumVersion") },
    ],
  },
  "admin-extensions": {
    moduleSlug: "extension-sdk",
    moduleTitle: t("mer.platform.systemExtensions"),
    title: t("mer.platform.adminInterfaceExtensions"),
    listPath: "/admin-extensions",
    groupBy: "type",
    columns: [
      { key: "label", header: t("mer.platform.extensionItem"), kind: "strong" },
      { key: "type", header: t("mer.platform.type") },
      { key: "pluginCode", header: "Plugin" },
      { key: "path", header: t("mer.platform.path") },
    ],
  },
});

// ── site-operations ──────────────────────────────────────────────────────────

export const siteOperationsSections = (): Record<string, PlatformSectionConfig> => ({
  operations: {
    moduleSlug: "site-operations",
    moduleTitle: t("mer.platform.websiteOperations"),
    title: t("mer.platform.operatingWebsites"),
    listPath: "/operations",
    columns: [
      { key: "siteCode", header: "Website", kind: "strong" },
      { key: "customerName", header: t("mer.platform.customer") },
      { key: "blueprintCode", header: t("mer.platform.websitePackage") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    actions: [
      {
        label: t("mer.platform.goLive"),
        icon: "ri-rocket-line",
        when: row => row.status === "handover" || row.status === "provisioning",
        path: row => `/operations/${row.id}/go-live`,
        success: t("mer.platform.websiteIsNowOfficiallyLive"),
      },
      {
        label: t("mer.platform.suspend"),
        icon: "ri-pause-circle-line",
        color: "warning",
        when: row => row.status === "live",
        path: row => `/operations/${row.id}/suspend`,
        confirm: t("mer.platform.suspendThisCustomerWebsite"),
        success: t("mer.platform.websiteSuspended"),
      },
      {
        label: t("mer.platform.resumeOperation"),
        icon: "ri-play-circle-line",
        when: row => row.status === "suspended",
        path: row => `/operations/${row.id}/resume`,
        success: t("mer.platform.websiteIsOperatingAgain"),
      },
    ],
    emptyHint: t("mer.platform.provisionACustomerWebsiteToStartTracking"),
  },
  "upgrade-waves": {
    moduleSlug: "site-operations",
    moduleTitle: t("mer.platform.websiteOperations"),
    title: t("mer.platform.upgradeWave"),
    listPath: "/upgrade-waves",
    columns: [
      { key: "name", header: t("mer.platform.upgradeWave"), kind: "strong" },
      { key: "targetVersion", header: t("mer.platform.targetVersion") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "sites", header: t("mer.platform.websiteCount"), kind: "count" },
      { key: "createdAt", header: t("mer.platform.createdDate"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.createUpgradeWave"),
      path: "/upgrade-waves",
      fields: [
        text("name", t("mer.platform.upgradeWaveName"), { required: true }),
        text("targetVersion", t("mer.platform.targetVersion"), {
          required: true,
          placeholder: "1.1.0",
          pattern: /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/,
          patternMessage: t("mer.platform.versionIn110Format"),
        }),
        {
          name: "siteIds",
          label: t("mer.platform.websiteCodesCommaSeparated"),
          kind: "csv",
          required: true,
        },
      ],
      success: t("mer.platform.upgradeWaveCreated"),
    },
    actions: [
      {
        label: t("mer.platform.runUpgrade"),
        icon: "ri-arrow-up-circle-line",
        when: row => row.status === "planned",
        path: row => `/upgrade-waves/${row.id}/run`,
        confirm:
          t("mer.platform.runTheUpgradeForEveryWebsiteIn"),
        success: t("mer.platform.upgradeWaveRun"),
      },
    ],
  },
  provision: {
    moduleSlug: "site-operations",
    moduleTitle: t("mer.platform.websiteOperations"),
    title: t("mer.platform.provisionAWebsiteForACustomer"),
    columns: [],
    standalone: {
      intro:
        t("mer.platform.buildAWebsiteFromATemplatePackage"),
      fields: [
        slugField("blueprintCode", t("mer.platform.websitePackageCode")),
        ...provisionFields(),
        text("customerName", t("mer.platform.customerName")),
        {
          name: "contactEmail",
          label: t("mer.platform.contactEmail"),
          type: "email",
          col: 6,
        },
      ],
      submitLabel: t("mer.platform.provisionForCustomer"),
      path: "/provision",
      body: values => ({
        blueprintCode: values.blueprintCode,
        siteCode: values.siteCode,
        siteName: values.siteName,
        domains: String(values.domains ?? "")
          .split(",")
          .map(d => d.trim())
          .filter(Boolean),
        primaryDomain: values.primaryDomain || undefined,
        locale: values.locale || undefined,
        timezone: values.timezone || undefined,
        withSampleData: values.withSampleData === true,
        customerName: values.customerName || undefined,
        contactEmail: values.contactEmail || undefined,
      }),
      success: t("mer.platform.websiteProvisionedAndOperationsRecordOpened"),
    },
  },
});

// ── media-publishing ─────────────────────────────────────────────────────────

export const mediaPublishingSections = (): Record<string, PlatformSectionConfig> => ({
  homepage: {
    moduleSlug: "media-publishing",
    moduleTitle: t("mer.platform.newsPublishing"),
    title: t("mer.platform.newsHomepage"),
    listPath: "/homepage",
    groupBy: "slot",
    columns: [
      { key: "slot", header: t("mer.platform.slot"), kind: "strong" },
      { key: "items", header: t("mer.platform.articleCount"), kind: "count" },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    rowKey: row => String(row.slot),
    actions: [
      {
        label: t("mer.platform.addArticleToSlot"),
        icon: "ri-add-line",
        path: row => `/homepage/slots/${row.slot}/items`,
        fields: [text("articleRef", t("mer.platform.articleCode"), { required: true, col: 12 })],
        success: t("mer.platform.articleAddedToTheHomepage"),
      },
    ],
  },
  categories: {
    moduleSlug: "media-publishing",
    moduleTitle: t("mer.platform.newsPublishing"),
    title: t("mer.platform.newsCategories"),
    listPath: "/categories",
    groupBy: "active",
    columns: [
      { key: "name", header: t("mer.platform.categoryd824"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "parentCode", header: t("mer.platform.parentCategory74f9") },
      { key: "order", header: t("mer.platform.order") },
      { key: "active", header: t("mer.platform.active") },
    ],
    create: {
      label: t("mer.platform.addCategory"),
      path: "/categories",
      fields: [
        slugField("code", t("mer.platform.categoryCode")),
        text("name", t("mer.platform.categoryName"), { required: true }),
        slugField("parentCode", t("mer.platform.parentCategoryCode"), false),
        { name: "order", label: t("mer.platform.displayOrder"), type: "number", min: 0, col: 6 },
        { name: "active", label: t("mer.platform.active"), type: "checkbox", col: 6 },
      ],
      success: t("mer.platform.newsCategoryCreated"),
    },
    edit: {
      path: row => `/categories/${row.code}`,
      fields: [
        text("name", t("mer.platform.categoryName"), { required: true }),
        slugField("parentCode", t("mer.platform.parentCategoryCode"), false),
        { name: "order", label: t("mer.platform.displayOrder"), type: "number", min: 0, col: 6 },
        { name: "active", label: t("mer.platform.active"), type: "checkbox", col: 6 },
      ],
      success: t("mer.platform.categoryUpdated"),
    },
  },
  breaking: {
    moduleSlug: "media-publishing",
    moduleTitle: t("mer.platform.newsPublishing"),
    title: t("mer.platform.breakingNews"),
    listPath: "/breaking",
    groupBy: "priority",
    columns: [
      { key: "articleRef", header: t("mer.platform.article"), kind: "strong" },
      { key: "priority", header: t("mer.platform.priority") },
      { key: "expiresAt", header: t("mer.platform.expiresAt"), kind: "time" },
      { key: "createdAt", header: t("mer.platform.pinnedDate"), kind: "time" },
    ],
    rowKey: row => String(row.articleRef),
    create: {
      label: t("mer.platform.pinBreakingNews"),
      path: "/breaking",
      fields: [
        text("articleRef", t("mer.platform.articleCode"), { required: true }),
        {
          name: "priority",
          label: t("mer.platform.priority"),
          type: "number",
          min: 1,
          max: 10,
          col: 6,
        },
        {
          name: "ttlMinutes",
          label: t("mer.platform.displayDurationMinutes"),
          type: "number",
          min: 1,
          col: 6,
        },
      ],
      success: t("mer.platform.breakingNewsPinned"),
    },
    remove: {
      path: row => `/breaking/${row.articleRef}`,
      label: row => t("mer.platform.breakingNewsValue", { v0: String(row.articleRef) }),
      success: t("mer.platform.breakingNewsRemoved"),
    },
  },
  assignments: {
    moduleSlug: "media-publishing",
    moduleTitle: t("mer.platform.newsPublishing"),
    title: t("mer.platform.newsroomAssignments"),
    listPath: "/assignments",
    columns: [
      { key: "articleRef", header: t("mer.platform.article"), kind: "strong" },
      { key: "authorId", header: t("mer.platform.author") },
      { key: "editorId", header: t("mer.platform.editor") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "dueAt", header: t("mer.platform.deadline"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.assignArticle"),
      path: "/assignments",
      fields: [
        text("articleRef", t("mer.platform.articleCode"), { required: true }),
        text("authorId", t("mer.platform.authorCode"), { required: true }),
        text("editorId", t("mer.platform.editorCode")),
        { name: "dueAt", label: t("mer.platform.deadline"), type: "date", col: 6 },
        { name: "scheduledAt", label: t("mer.platform.schedulePublishing"), type: "date", col: 6 },
      ],
      success: t("mer.platform.articleAssigned"),
    },
    headerActions: [
      {
        label: t("mer.platform.publishDueArticles"),
        icon: "ri-time-line",
        path: "/assignments/publish-due",
        fields: [],
        success: t("mer.platform.dueArticlesPublished"),
      },
    ],
    actions: [
      ["writing", t("mer.platform.startWriting")],
      ["editing", t("mer.platform.sendToEditing")],
      ["approved", t("mer.platform.approveArticle")],
      ["scheduled", t("mer.platform.schedulePublishing")],
      ["published", t("mer.platform.publishNow")],
    ].map(([to, label]) => ({
      label,
      icon: "ri-arrow-right-circle-line",
      path: (row: Record<string, unknown>) =>
        `/assignments/${row.id}/transition`,
      body: () => ({ to }),
      success: t("mer.platform.assignmentUpdatedValue", { v0: label.toLowerCase() }),
    })),
  },
});

// ── real-estate ──────────────────────────────────────────────────────────────

export const realEstateSections = (): Record<string, PlatformSectionConfig> => ({
  listings: {
    moduleSlug: "real-estate",
    moduleTitle: t("mer.platform.property"),
    title: t("mer.platform.propertyListings"),
    listPath: "/listings",
    columns: [
      { key: "propertyCode", header: t("mer.platform.property"), kind: "strong" },
      { key: "kind", header: t("mer.platform.listingType") },
      { key: "priceVnd", header: t("mer.platform.price"), kind: "money" },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "expiresAt", header: t("mer.platform.expires"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.postListing"),
      path: "/listings",
      fields: [
        slugField("propertyCode", t("mer.platform.propertyCode")),
        select(
          "kind",
          t("mer.platform.listingType"),
          [
            ["ban", t("mer.platform.forSale")],
            ["cho-thue", t("mer.platform.forRent")],
          ],
          { required: true }
        ),
        {
          name: "priceVnd",
          label: t("mer.platform.priceVnd"),
          type: "number",
          min: 0,
          required: true,
          col: 6,
        },
        { name: "expiresAt", label: t("mer.platform.expiryDate"), type: "date", col: 6 },
      ],
      success: t("mer.platform.propertyListingCreated"),
    },
    actions: [
      {
        label: t("mer.platform.submitForReview"),
        icon: "ri-send-plane-line",
        when: row => row.status === "draft" || row.status === "rejected",
        path: row => `/listings/${row.id}/submit`,
        success: t("mer.platform.listingSubmittedForReview"),
      },
      {
        label: t("mer.platform.approveListing"),
        icon: "ri-check-line",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/approve`,
        success: t("mer.platform.listingApproved"),
      },
      {
        label: t("mer.platform.reject"),
        icon: "ri-close-line",
        color: "danger",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/reject`,
        fields: [
          text("rejectReason", t("mer.platform.rejectionReason"), { required: true, col: 12 }),
        ],
        success: t("mer.platform.listingRejected"),
      },
      {
        label: t("mer.platform.hideListing"),
        icon: "ri-eye-off-line",
        color: "warning",
        when: row => row.status === "approved",
        path: row => `/listings/${row.id}/hide`,
        success: t("mer.platform.listingHidden"),
      },
      {
        label: t("mer.platform.showAgain"),
        icon: "ri-eye-line",
        when: row => row.status === "hidden",
        path: row => `/listings/${row.id}/unhide`,
        success: t("mer.platform.listingIsVisibleAgain"),
      },
      {
        label: t("mer.platform.extend"),
        icon: "ri-calendar-line",
        path: row => `/listings/${row.id}/renew`,
        fields: [
          {
            name: "days",
            label: t("mer.platform.extensionDays"),
            type: "number",
            min: 1,
            required: true,
            col: 12,
          },
        ],
        success: t("mer.platform.listingExtended"),
      },
      {
        label: t("mer.platform.featureListing"),
        icon: "ri-star-line",
        path: row => `/listings/${row.id}/featured`,
        fields: [
          {
            name: "days",
            label: t("mer.platform.featuredDays"),
            type: "number",
            min: 1,
            required: true,
            col: 12,
          },
        ],
        success: t("mer.platform.listingFeatured"),
      },
    ],
  },
  properties: {
    moduleSlug: "real-estate",
    moduleTitle: t("mer.platform.property"),
    title: t("mer.platform.property"),
    listPath: "/properties",
    groupBy: "type",
    columns: [
      { key: "title", header: t("mer.platform.property"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "type", header: t("mer.platform.propertyType") },
      { key: "province", header: t("mer.platform.provinceCity") },
      { key: "areaM2", header: t("mer.platform.areaM") },
      { key: "priceVnd", header: t("mer.platform.price"), kind: "money" },
    ],
    create: {
      label: t("mer.platform.addProperty"),
      path: "/properties",
      fields: [
        slugField("code", t("mer.platform.propertyCode")),
        text("title", t("mer.platform.title"), { required: true }),
        select(
          "type",
          t("mer.platform.propertyType"),
          [
            ["can-ho", t("mer.platform.apartment")],
            ["nha-pho", t("mer.platform.townhouse")],
            ["dat-nen", t("mer.platform.landPlot")],
            ["biet-thu", t("mer.platform.villa")],
            ["van-phong", t("mer.platform.office")],
            ["mat-bang", t("mer.platform.commercialSpace")],
          ],
          { required: true }
        ),
        slugField("projectCode", t("mer.platform.projectCode"), false),
        text("province", t("mer.platform.provinceCity"), { required: true }),
        text("district", t("mer.platform.district")),
        text("address", t("mer.platform.address"), { col: 12 }),
        { name: "areaM2", label: t("mer.platform.areaM"), type: "number", min: 0, col: 6 },
        { name: "bedrooms", label: t("mer.platform.bedrooms"), type: "number", min: 0, col: 6 },
        { name: "bathrooms", label: t("mer.platform.bathrooms"), type: "number", min: 0, col: 6 },
        select("legalStatus", t("mer.platform.legalStatus"), [
          ["so-do", t("mer.platform.redBookLandTitle")],
          ["so-hong", t("mer.platform.pinkBookOwnershipCertificate")],
          ["hop-dong", t("mer.platform.contract")],
          ["dang-cho-so", t("mer.platform.awaitingTitle")],
          ["khac", t("mer.platform.other")],
        ]),
        {
          name: "priceVnd",
          label: t("mer.platform.priceVnd"),
          type: "number",
          min: 0,
          col: 6,
        },
      ],
      success: t("mer.platform.propertyAdded"),
    },
  },
  projects: {
    moduleSlug: "real-estate",
    moduleTitle: t("mer.platform.property"),
    title: t("mer.platform.realEstateProjects"),
    listPath: "/projects",
    columns: [
      { key: "name", header: t("mer.platform.project"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "developer", header: t("mer.platform.developer") },
      { key: "province", header: t("mer.platform.provinceCity") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
    ],
    create: {
      label: t("mer.platform.addProject"),
      path: "/projects",
      fields: [
        slugField("code", t("mer.platform.projectCode")),
        text("name", t("mer.platform.projectName"), { required: true }),
        text("developer", t("mer.platform.developer")),
        text("province", t("mer.platform.provinceCity")),
        text("district", t("mer.platform.district")),
        select("status", t("mer.platform.status"), [
          ["sap-mo-ban", t("mer.platform.comingSoon")],
          ["dang-mo-ban", t("mer.platform.nowSelling")],
          ["dang-xay-dung", t("mer.platform.underConstruction")],
          ["da-ban-giao", t("mer.platform.handedOver")],
          ["tam-dung", t("mer.platform.paused")],
        ]),
      ],
      success: t("mer.platform.realEstateProjectAdded"),
    },
  },
  leads: {
    moduleSlug: "real-estate",
    moduleTitle: t("mer.platform.property"),
    title: t("mer.platform.interestedCustomers"),
    listPath: "/leads",
    columns: [
      { key: "name", header: t("mer.platform.customer"), kind: "strong" },
      { key: "phone", header: t("mer.platform.phoneNumber") },
      { key: "propertyCode", header: t("mer.platform.property") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "createdAt", header: t("mer.platform.recordedDateffba"), kind: "time" },
    ],
    create: {
      label: t("mer.platform.recordInterestedCustomer"),
      path: "/leads",
      fields: [
        text("name", t("mer.platform.customerName"), { required: true }),
        {
          name: "phone",
          label: t("mer.platform.phoneNumber"),
          type: "tel",
          required: true,
          col: 6,
          pattern: /^[0-9+\s]{9,15}$/,
          patternMessage: t("mer.platform.phoneNumberMayOnlyContainDigits"),
        },
        { name: "email", label: "Email", type: "email", col: 6 },
        slugField("propertyCode", t("mer.platform.propertyCode"), false),
        text("listingId", t("mer.platform.listingCode")),
        text("message", t("mer.platform.interestDetails"), { type: "textarea", col: 12 }),
      ],
      success: t("mer.platform.interestedCustomerRecorded"),
    },
    actions: [
      ["contacted", t("mer.platform.contacted")],
      ["viewing", t("mer.platform.viewingAppointment")],
      ["negotiating", t("mer.platform.negotiating")],
      ["closed", t("mer.platform.closed")],
      ["lost", t("mer.platform.unsuccessful")],
    ].map(([to, label]) => ({
      label,
      icon: "ri-arrow-right-circle-line",
      path: (row: Record<string, unknown>) => `/leads/${row.id}/transition`,
      body: () => ({ to }),
      success: t("mer.platform.interestedCustomerUpdatedValue", { v0: label.toLowerCase() }),
    })),
  },
});

// ── classifieds ──────────────────────────────────────────────────────────────

export const classifiedsSections = (): Record<string, PlatformSectionConfig> => ({
  listings: {
    moduleSlug: "classifieds",
    moduleTitle: t("mer.platform.postAClassifiedAd"),
    title: t("mer.platform.classifiedListings"),
    listPath: "/listings",
    columns: [
      { key: "title", header: t("mer.platform.listing"), kind: "strong" },
      { key: "categoryCode", header: t("mer.platform.category") },
      { key: "province", header: t("mer.platform.provinceCity") },
      { key: "priceVnd", header: t("mer.platform.price"), kind: "money" },
      { key: "posterName", header: t("mer.platform.posterName") },
      { key: "posterPhone", header: t("mer.platform.posterPhoneNumber") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "createdAt", header: t("mer.platform.postedDate"), kind: "time" },
    ],
    emptyHint: t("mer.platform.emptyListings"),
    // MARK3: admin edit — a public listing returns to pending for
    // re-moderation (backend-enforced), never edited live in place.
    edit: {
      path: row => `/listings/${row.id}`,
      fields: [
        slugField("categoryCode", t("mer.platform.categoryCode9ae9")),
        text("title", t("mer.platform.listingTitle"), { required: true }),
        text("description", t("mer.platform.description"), { type: "textarea", col: 12 }),
        { name: "priceVnd", label: t("mer.platform.priceVnd"), type: "number", min: 0, col: 6 },
        text("province", t("mer.platform.provinceCity")),
        text("posterName", t("mer.platform.posterName")),
        {
          name: "posterPhone",
          label: t("mer.platform.posterPhoneNumber"),
          type: "tel",
          col: 6,
          pattern: /^[0-9+\s]{9,15}$/,
          patternMessage: t("mer.platform.phoneNumberMayOnlyContainDigits"),
        },
        { name: "images", label: t("mer.platform.imagesPathsCommaSeparated"), kind: "csv" },
      ],
      body: values => ({
        categoryCode: values.categoryCode,
        title: values.title,
        description: values.description,
        // Empty price clears to "contact for price", not "keep old".
        priceVnd:
          values.priceVnd === "" || values.priceVnd === undefined
            ? null
            : Number(values.priceVnd),
        province: values.province,
        posterName: values.posterName,
        posterPhone: values.posterPhone,
        images:
          typeof values.images === "string"
            ? values.images.split(",").map(v => v.trim()).filter(Boolean)
            : values.images,
      }),
      success: t("mer.platform.listingUpdated"),
    },
    create: {
      label: t("mer.platform.postListing"),
      path: "/listings",
      fields: [
        slugField("categoryCode", t("mer.platform.categoryCode9ae9")),
        text("title", t("mer.platform.listingTitle"), { required: true }),
        text("description", t("mer.platform.description"), { type: "textarea", col: 12 }),
        {
          name: "priceVnd",
          label: t("mer.platform.priceVnd"),
          type: "number",
          min: 0,
          col: 6,
        },
        text("province", t("mer.platform.provinceCity")),
        text("posterId", t("mer.platform.posterCode"), { required: true }),
        {
          name: "posterPhone",
          label: t("mer.platform.posterPhoneNumber"),
          type: "tel",
          col: 6,
          pattern: /^[0-9+\s]{9,15}$/,
          patternMessage: t("mer.platform.phoneNumberMayOnlyContainDigits"),
        },
        {
          name: "images",
          label: t("mer.platform.imagesPathsCommaSeparated"),
          kind: "csv",
        },
      ],
      success: t("mer.platform.classifiedAdPostedAwaitingReview"),
    },
    actions: [
      {
        label: t("mer.platform.approveListing"),
        icon: "ri-check-line",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/approve`,
        success: t("mer.platform.listingApproved"),
      },
      {
        label: t("mer.platform.reject"),
        icon: "ri-close-line",
        color: "danger",
        when: row => row.status === "pending",
        path: row => `/listings/${row.id}/reject`,
        fields: [
          text("reason", t("mer.platform.rejectReason"), { required: true, type: "textarea", col: 12 }),
        ],
        body: (_row, values) => ({ reason: values.reason }),
        success: t("mer.platform.listingRejected"),
      },
      {
        label: t("mer.platform.extend"),
        icon: "ri-calendar-line",
        path: row => `/listings/${row.id}/renew`,
        success: t("mer.platform.listingExtended"),
      },
      {
        label: t("mer.platform.refreshListing"),
        icon: "ri-refresh-line",
        when: row => row.status === "approved",
        path: row => `/listings/${row.id}/refresh`,
        success: t("mer.platform.listingRefreshed"),
      },
      {
        label: t("mer.platform.hideListing"),
        icon: "ri-eye-off-line",
        color: "warning",
        when: row => row.status === "approved",
        path: row => `/listings/${row.id}/hide`,
        success: t("mer.platform.listingHidden"),
      },
      {
        label: t("mer.platform.showAgain"),
        icon: "ri-eye-line",
        when: row => row.status === "hidden",
        path: row => `/listings/${row.id}/show`,
        success: t("mer.platform.listingIsVisibleAgain"),
      },
    ],
  },
  categories: {
    moduleSlug: "classifieds",
    moduleTitle: t("mer.platform.postAClassifiedAd"),
    title: t("mer.platform.classifiedCategories"),
    listPath: "/categories",
    groupBy: "parentCode",
    columns: [
      { key: "name", header: t("mer.platform.category"), kind: "strong" },
      { key: "code", header: t("mer.platform.code") },
      { key: "parentCode", header: t("mer.platform.parentCategory") },
      { key: "attributes", header: t("mer.platform.customAttributes"), kind: "count" },
    ],
    create: {
      label: t("mer.platform.addCategoryc587"),
      path: "/categories",
      fields: [
        slugField("code", t("mer.platform.categoryCode9ae9")),
        text("name", t("mer.platform.categoryName731a"), { required: true }),
        slugField("parentCode", t("mer.platform.parentCategoryCodef591"), false),
        fieldDefinitionsField(
          "attributes",
          t("mer.platform.categorySpecificAttributes"),
          { types: categoryAttributeTypes() }
        ),
      ],
      success: t("mer.platform.classifiedCategoryCreated"),
    },
  },
  reports: {
    moduleSlug: "classifieds",
    moduleTitle: t("mer.platform.postAClassifiedAd"),
    title: t("mer.platform.violationReports"),
    listPath: "/reports",
    columns: [
      { key: "listingTitle", header: t("mer.platform.listing"), kind: "strong" },
      { key: "reason", header: t("mer.platform.reason") },
      { key: "reporterId", header: t("mer.platform.reporterCode") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "createdAt", header: t("mer.platform.reportDate"), kind: "time" },
    ],
    emptyHint: t("mer.platform.emptyReports"),
    create: {
      label: t("mer.platform.recordReport"),
      path: "/reports",
      fields: [
        text("listingId", t("mer.platform.listingCode"), { required: true }),
        text("reporterId", t("mer.platform.reporterCode")),
        text("reason", t("mer.platform.reportReason"), { required: true, type: "textarea", col: 12 }),
      ],
      success: t("mer.platform.violationReportRecorded"),
    },
    actions: [
      {
        label: t("mer.platform.handled"),
        icon: "ri-check-line",
        when: row => row.status === "open",
        path: row => `/reports/${row.id}/resolve`,
        fields: [
          text("note", t("mer.platform.resolutionNote"), { type: "textarea", col: 12 }),
        ],
        body: (_row, values) => ({ status: "resolved", note: values.note }),
        success: t("mer.platform.violationReportHandled"),
      },
      {
        label: t("mer.platform.dismissReport"),
        icon: "ri-close-line",
        color: "warning",
        when: row => row.status === "open",
        path: row => `/reports/${row.id}/resolve`,
        fields: [
          text("note", t("mer.platform.resolutionNote"), { type: "textarea", col: 12 }),
        ],
        body: (_row, values) => ({ status: "dismissed", note: values.note }),
        success: t("mer.platform.reportDismissed"),
      },
    ],
  },
  posters: {
    moduleSlug: "classifieds",
    moduleTitle: t("mer.platform.postAClassifiedAd"),
    title: t("mer.platform.posters"),
    // MARK3: seller list derived from real listings + block state.
    listPath: "/posters?pageSize=200",
    rowKey: row => String(row.posterId),
    groupBy: "blocked",
    columns: [
      { key: "posterName", header: t("mer.platform.posterName"), kind: "strong" },
      { key: "posterPhone", header: t("mer.platform.posterPhoneNumber") },
      { key: "totalListings", header: t("mer.platform.sellerListings") },
      { key: "pendingListings", header: t("mer.platform.pendingListings") },
      { key: "approvedListings", header: t("mer.platform.approvedListings") },
      { key: "openReports", header: t("mer.platform.openReports") },
      { key: "blocked", header: t("mer.platform.blocked"), kind: "bool" },
      { key: "lastPostedAt", header: t("mer.platform.lastPosted"), kind: "time" },
    ],
    emptyHint: t("mer.platform.emptyPosters"),
    actions: [
      {
        label: t("mer.platform.lockPosterAction"),
        icon: "ri-lock-line",
        color: "danger",
        when: row => row.blocked !== true,
        path: row => `/posters/${encodeURIComponent(String(row.posterId))}/block`,
        fields: [
          text("reason", t("mer.platform.blockReason"), { type: "textarea", col: 12 }),
        ],
        body: (_row, values) => ({ reason: values.reason }),
        success: t("mer.platform.posterLocked"),
      },
      {
        label: t("mer.platform.unlockPosterAction"),
        icon: "ri-lock-unlock-line",
        when: row => row.blocked === true,
        path: row => `/posters/${encodeURIComponent(String(row.posterId))}/unblock`,
        success: t("mer.platform.posterUnlocked"),
      },
    ],
  },
});

// ── mer-platform (site administration) ─────────────────────────────────────
// Items/history reuse the Velzon PlatformCrudView shell; dashboard and
// settings are dedicated screens in MerPlatformSection.tsx.

const merPlatformKinds = (): [string, string][] => [
  ["page", t("mer.merPlatform.kindPage")],
  ["article", t("mer.merPlatform.kindArticle")],
  ["project", t("mer.merPlatform.kindProject")],
  ["pricing-plan", t("mer.merPlatform.kindPricing")],
  ["faq", t("mer.merPlatform.kindFaq")],
  ["menu-item", t("mer.merPlatform.kindMenu")],
  ["industry", t("mer.merPlatform.kindIndustry")],
  ["seo", t("mer.merPlatform.kindSeo")],
  ["tech-product", t("mer.merPlatform.kindTechProduct")],
  ["food-item", t("mer.merPlatform.kindFoodItem")],
  ["classified-listing", t("mer.merPlatform.kindClassifiedListing")],
  ["site-copy", t("mer.merPlatform.kindSiteCopy")],
];

// Website-content items: every per-kind data key (the backend
// whitelist MER_PLATFORM_ITEM_DATA_FIELDS) is a real typed field —
// text/number/select/switch/textarea/image picker — shown only for
// the kinds that use it via visibleWhen on the kind select (edit
// shows the kind disabled, since kind never changes). The body
// builder merges the visible kind's keys over the existing data, so
// keys without a field here are preserved untouched on save.
type MerPlatformItemKindName =
  | "page"
  | "article"
  | "project"
  | "pricing-plan"
  | "faq"
  | "menu-item"
  | "industry"
  | "seo"
  | "tech-product"
  | "food-item"
  | "classified-listing"
  | "site-copy";

const merPlatformItemFields = (withKind: boolean): PlatformField[] => {
  const when =
    (...kinds: MerPlatformItemKindName[]) =>
    (values: Record<string, string | boolean>) =>
      kinds.includes(
        (typeof values.kind === "string" && values.kind
          ? values.kind
          : "page") as MerPlatformItemKindName
      );
  const commerceKinds: MerPlatformItemKindName[] = [
    "tech-product",
    "food-item",
    "classified-listing",
  ];
  const coverKinds: MerPlatformItemKindName[] = [
    "article",
    "project",
    "industry",
    ...commerceKinds,
  ];
  const urlPattern = /^(\/|https?:\/\/)/;
  const dataText = (
    name: string,
    labelKey: string,
    kinds: MerPlatformItemKindName[],
    extra: Partial<PlatformField> = {}
  ): PlatformField =>
    text(name, t(labelKey), {
      valueFrom: `data.${name}`,
      visibleWhen: when(...kinds),
      ...extra,
    });
  const dataUrl = (
    name: string,
    labelKey: string,
    kinds: MerPlatformItemKindName[],
    extra: Partial<PlatformField> = {}
  ): PlatformField =>
    dataText(name, labelKey, kinds, {
      col: 12,
      placeholder: "https://…",
      pattern: urlPattern,
      patternMessage: t("mer.merPlatform.invalidUrl"),
      ...extra,
    });
  const dataNumber = (
    name: string,
    labelKey: string,
    kinds: MerPlatformItemKindName[],
    extra: Partial<PlatformField> = {}
  ): PlatformField => ({
    name,
    label: t(labelKey),
    type: "number",
    col: 6,
    min: 0,
    max: 100000,
    step: "1",
    valueFrom: `data.${name}`,
    visibleWhen: when(...kinds),
    ...extra,
  });
  const dataSwitch = (
    name: string,
    labelKey: string,
    kinds: MerPlatformItemKindName[]
  ): PlatformField => ({
    name,
    label: t(labelKey),
    type: "checkbox",
    col: 6,
    valueFrom: `data.${name}`,
    visibleWhen: when(...kinds),
  });
  const imagePicker = (
    name: string,
    labelKey: string,
    kinds: MerPlatformItemKindName[]
  ): PlatformField => ({
    name,
    label: t(labelKey),
    type: "select",
    col: 12,
    optionsFrom: {
      path: "/media",
      valueKeys: ["publicPath", "publicUrl", "url"],
      labelKeys: ["filename", "fileName", "name", "altVi", "altEn"],
      valuePrefix: MER_API_URL,
    },
    emptyOptionLabel: t("mer.merPlatform.coverPickerNone"),
    helpText: t("mer.merPlatform.imagePickerHelp"),
    visibleWhen: when(...kinds),
  });
  const rangeValidate =
    (minName: string, messageKey: string) =>
    (value: string, values: Record<string, string | boolean>) => {
      const min = Number(values[minName]);
      const max = Number(value);
      return value && values[minName] && Number.isFinite(min) && max < min
        ? t(messageKey)
        : null;
    };
  return [
    select("kind", t("mer.merPlatform.kind"), merPlatformKinds(), {
      required: true,
      disabled: !withKind,
    }),
    text("title", t("mer.merPlatform.itemTitle"), { required: true }),
    slugField("slug", t("mer.merPlatform.slug")),
    localeField(),
    {
      name: "sortOrder",
      label: t("mer.merPlatform.sortOrder"),
      type: "number",
      col: 6,
      min: -10000,
      max: 10000,
    },
    text("summary", t("mer.merPlatform.summary"), { type: "textarea", col: 12 }),
    text("body", t("mer.merPlatform.body"), {
      type: "textarea",
      col: 12,
      validate: (value, values) =>
        ["faq", "article", "page"].includes(String(values.kind || "page")) &&
        !value
          ? t("mer.merPlatform.required")
          : null,
    }),
    // page
    imagePicker("heroPicker", "mer.merPlatform.imagePicker", ["page"]),
    dataUrl("heroImageUrl", "mer.merPlatform.heroImageUrl", ["page"]),
    dataText("ctaLabel", "mer.merPlatform.ctaLabel", ["page", "pricing-plan"]),
    dataUrl("ctaHref", "mer.merPlatform.ctaHref", ["page", "pricing-plan"], {
      col: 6,
      placeholder: "/lien-he",
    }),
    // article
    dataText("articleCategory", "mer.merPlatform.category", ["article"], {
      valueFrom: "data.category",
    }),
    // Slug of the /bai-viet/danh-muc/<slug> hub this article belongs
    // to (e.g. van-hanh); without it the article cannot be linked
    // from its category page and ends up orphaned in the sitemap.
    dataText("categorySlug", "mer.merPlatform.categorySlug", ["article"], {
      placeholder: "van-hanh",
    }),
    dataText("authorLabel", "mer.merPlatform.authorLabel", ["article"]),
    // project
    dataText("clientLabel", "mer.merPlatform.clientLabel", ["project"]),
    dataText("projectIndustry", "mer.merPlatform.projectIndustry", ["project"], {
      valueFrom: "data.industry",
    }),
    dataUrl("liveUrl", "mer.merPlatform.liveUrl", ["project"], { col: 6 }),
    dataNumber("year", "mer.merPlatform.year", ["project"], {
      min: 1900,
      max: 2100,
      placeholder: "2026",
    }),
    // pricing-plan
    dataText("priceLabel", "mer.merPlatform.priceLabel", ["pricing-plan"], {
      placeholder: t("mer.merPlatform.priceLabelPlaceholder"),
    }),
    dataSwitch("popular", "mer.merPlatform.popular", ["pricing-plan"]),
    dataNumber("budgetMinMillionVnd", "mer.merPlatform.budgetMin", [
      "pricing-plan",
    ]),
    dataNumber("budgetMaxMillionVnd", "mer.merPlatform.budgetMax", [
      "pricing-plan",
    ], { validate: rangeValidate("budgetMinMillionVnd", "mer.merPlatform.budgetRange") }),
    dataNumber("weeksMin", "mer.merPlatform.weeksMin", ["pricing-plan"]),
    dataNumber("weeksMax", "mer.merPlatform.weeksMax", ["pricing-plan"], {
      validate: rangeValidate("weeksMin", "mer.merPlatform.weeksRange"),
    }),
    text("features", t("mer.merPlatform.features"), {
      type: "textarea",
      col: 12,
      kind: "lines",
      valueFrom: "data.features",
      helpText: t("mer.merPlatform.featuresHelp"),
      visibleWhen: when("pricing-plan"),
    }),
    // faq
    dataText("group", "mer.merPlatform.faqGroup", ["faq"], {
      placeholder: "home",
      helpText: t("mer.merPlatform.faqGroupHelp"),
    }),
    // menu-item
    dataUrl("href", "mer.merPlatform.href", ["menu-item"], {
      col: 6,
      required: true,
      placeholder: "/bang-gia",
    }),
    select(
      "location",
      t("mer.merPlatform.location"),
      [
        ["", "—"],
        ["header", t("mer.merPlatform.locationHeader")],
        ["footer", t("mer.merPlatform.locationFooter")],
        ["both", t("mer.merPlatform.locationBoth")],
      ],
      { valueFrom: "data.location", visibleWhen: when("menu-item") }
    ),
    {
      ...slugField("parentSlug", t("mer.merPlatform.parentSlug"), false),
      valueFrom: "data.parentSlug",
      visibleWhen: when("menu-item"),
      helpText: t("mer.merPlatform.parentSlugHelp"),
    },
    // industry
    dataText("variant", "mer.merPlatform.variant", ["industry"]),
    dataText("tool", "mer.merPlatform.tool", ["industry"]),
    dataText("heroNote", "mer.merPlatform.heroNote", ["industry"], {
      type: "textarea",
      col: 12,
    }),
    dataText("benefits", "mer.merPlatform.benefits", ["industry"], {
      type: "textarea",
      col: 12,
    }),
    dataText("pains", "mer.merPlatform.pains", ["industry"], {
      type: "textarea",
      col: 12,
    }),
    dataText("solutions", "mer.merPlatform.solutions", ["industry"], {
      type: "textarea",
      col: 12,
    }),
    dataText("checklist", "mer.merPlatform.checklist", ["industry"], {
      type: "textarea",
      col: 12,
    }),
    dataText("sideTitle", "mer.merPlatform.sideTitle", ["industry"], {
      col: 12,
    }),
    // seo
    dataText("path", "mer.merPlatform.seoPath", ["seo"], {
      required: true,
      placeholder: "/bang-gia",
      pattern: /^\/(?!.*\.\.)/,
      patternMessage: t("mer.merPlatform.pathPattern"),
      helpText: t("mer.merPlatform.seoPathHelp"),
    }),
    dataSwitch("noIndex", "mer.merPlatform.noIndex", ["seo"]),
    imagePicker("ogPicker", "mer.merPlatform.imagePicker", ["seo"]),
    dataUrl("ogImageUrl", "mer.merPlatform.ogImageUrl", ["seo"]),
    dataUrl("canonicalUrl", "mer.merPlatform.canonicalUrl", ["seo"], {
      pattern: /^https?:\/\//,
      patternMessage: t("mer.merPlatform.invalidUrl"),
    }),
    // commerce kinds (same typed fields as their dedicated sections)
    select(
      "techCategory",
      t("mer.merPlatform.category"),
      [["", "—"], ...merPlatformCategoryOptions("tech-product")],
      {
        required: true,
        valueFrom: "data.category",
        visibleWhen: when("tech-product"),
      }
    ),
    select(
      "foodCategory",
      t("mer.merPlatform.category"),
      [["", "—"], ...merPlatformCategoryOptions("food-item")],
      {
        required: true,
        valueFrom: "data.category",
        visibleWhen: when("food-item"),
      }
    ),
    select(
      "classifiedCategory",
      t("mer.merPlatform.category"),
      [["", "—"], ...merPlatformCategoryOptions("classified-listing")],
      {
        required: true,
        valueFrom: "data.category",
        visibleWhen: when("classified-listing"),
      }
    ),
    dataText("brand", "mer.merPlatform.brand", ["tech-product"]),
    dataText("unit", "mer.merPlatform.unit", ["food-item"], {
      placeholder: t("mer.merPlatform.unitPlaceholder"),
    }),
    dataText("area", "mer.merPlatform.area", ["classified-listing"], {
      placeholder: t("mer.merPlatform.areaPlaceholder"),
    }),
    dataText("sellerLabel", "mer.merPlatform.sellerLabel", [
      "classified-listing",
    ]),
    dataText("contactPhone", "mer.merPlatform.contactPhone", [
      "classified-listing",
    ], {
      type: "tel",
      pattern: /^\+?[0-9 ]+$/,
      patternMessage: t("mer.merPlatform.contactPhonePattern"),
    }),
    {
      ...merPlatformPriceField("priceVnd", "mer.merPlatform.priceVnd"),
      visibleWhen: when(...commerceKinds),
    },
    {
      ...merPlatformPriceField(
        "compareAtPriceVnd",
        "mer.merPlatform.compareAtPriceVnd"
      ),
      visibleWhen: when("tech-product"),
      validate: rangeValidate("priceVnd", "mer.merPlatform.compareAtRange"),
    },
    select(
      "stockStatus",
      t("mer.merPlatform.stockStatus"),
      [
        ["", "—"],
        ["in-stock", t("mer.merPlatform.stockInStock")],
        ["low-stock", t("mer.merPlatform.stockLowStock")],
        ["out-of-stock", t("mer.merPlatform.stockOutOfStock")],
        ["preorder", t("mer.merPlatform.stockPreorder")],
      ],
      { valueFrom: "data.stockStatus", visibleWhen: when("tech-product") }
    ),
    select(
      "condition",
      t("mer.merPlatform.condition"),
      [
        ["", "—"],
        ["new", t("mer.merPlatform.conditionNew")],
        ["used", t("mer.merPlatform.conditionUsed")],
        ["refurbished", t("mer.merPlatform.conditionRefurbished")],
      ],
      {
        valueFrom: "data.condition",
        visibleWhen: when("tech-product", "classified-listing"),
      }
    ),
    dataText("warranty", "mer.merPlatform.warranty", ["tech-product"], {
      placeholder: t("mer.merPlatform.warrantyPlaceholder"),
    }),
    dataSwitch("featured", "mer.merPlatform.featured", commerceKinds),
    dataSwitch("available", "mer.merPlatform.available", ["food-item"]),
    // shared cover + tags
    imagePicker("coverPicker", "mer.merPlatform.coverPicker", coverKinds),
    dataUrl("coverImageUrl", "mer.merPlatform.coverImageUrl", coverKinds),
    text("tags", t("mer.merPlatform.tags"), {
      valueFrom: "data.tags",
      helpText: t("mer.merPlatform.tagsHelp"),
      visibleWhen: when("article", ...commerceKinds),
    }),
  ];
};

const merPlatformItemBody = (
  values: Record<string, string | boolean>,
  row?: Record<string, unknown>
): Record<string, unknown> => {
  const str = (key: string) =>
    typeof values[key] === "string" ? (values[key] as string).trim() : "";
  const kind = String(row?.kind ?? str("kind") ?? "page") || "page";
  const existingData =
    row && row.data && typeof row.data === "object"
      ? (row.data as Record<string, unknown>)
      : {};
  // Merge over existing data: keys without a field in this form
  // (legacy/unknown keys) survive the save untouched.
  const data: Record<string, unknown> = { ...existingData };
  const setText = (formName: string, dataKey = formName) => {
    if (str(formName)) data[dataKey] = str(formName);
    else delete data[dataKey];
  };
  const setNumber = (formName: string) => {
    if (str(formName)) data[formName] = Number(str(formName));
    else delete data[formName];
  };
  const setSwitch = (formName: string) => {
    data[formName] = values[formName] === true;
  };
  const setImage = (picker: string, urlField: string) => {
    const url = str(picker) || str(urlField);
    if (url) data[urlField] = url;
    else delete data[urlField];
  };
  const setTags = () => {
    const tags = str("tags")
      .split(",")
      .map(tag => tag.trim())
      .filter(Boolean);
    if (tags.length > 0) data.tags = tags;
    else delete data.tags;
  };
  switch (kind) {
    case "page":
      setImage("heroPicker", "heroImageUrl");
      setText("ctaLabel");
      setText("ctaHref");
      break;
    case "article":
      setText("articleCategory", "category");
      setText("categorySlug");
      setText("authorLabel");
      setImage("coverPicker", "coverImageUrl");
      setTags();
      break;
    case "project":
      setText("clientLabel");
      setText("projectIndustry", "industry");
      setText("liveUrl");
      setNumber("year");
      setImage("coverPicker", "coverImageUrl");
      break;
    case "pricing-plan":
      setText("priceLabel");
      setSwitch("popular");
      setNumber("budgetMinMillionVnd");
      setNumber("budgetMaxMillionVnd");
      setNumber("weeksMin");
      setNumber("weeksMax");
      setText("ctaLabel");
      setText("ctaHref");
      {
        const features = str("features")
          .split("\n")
          .map(line => line.trim())
          .filter(Boolean);
        if (features.length > 0) data.features = features;
        else delete data.features;
      }
      break;
    case "faq":
      setText("group");
      break;
    case "menu-item":
      setText("href");
      setText("location");
      setText("parentSlug");
      break;
    case "industry":
      setText("variant");
      setText("tool");
      setText("heroNote");
      setText("benefits");
      setText("pains");
      setText("solutions");
      setText("checklist");
      setText("sideTitle");
      setImage("coverPicker", "coverImageUrl");
      break;
    case "seo":
      setText("path");
      setSwitch("noIndex");
      setImage("ogPicker", "ogImageUrl");
      setText("canonicalUrl");
      break;
    case "tech-product":
    case "food-item":
    case "classified-listing": {
      const categoryField =
        kind === "tech-product"
          ? "techCategory"
          : kind === "food-item"
            ? "foodCategory"
            : "classifiedCategory";
      setText(categoryField, "category");
      setNumber("priceVnd");
      setSwitch("featured");
      setImage("coverPicker", "coverImageUrl");
      setTags();
      if (kind === "tech-product") {
        setText("brand");
        setNumber("compareAtPriceVnd");
        setText("stockStatus");
        setText("condition");
        setText("warranty");
      } else if (kind === "food-item") {
        setText("unit");
        setSwitch("available");
      } else {
        setText("area");
        setText("condition");
        setText("sellerLabel");
        setText("contactPhone");
      }
      break;
    }
    default:
      break;
  }
  const body: Record<string, unknown> = {
    title: str("title"),
    slug: str("slug"),
    locale: str("locale") || "vi",
    summary: str("summary"),
    body: str("body"),
    data,
  };
  if (str("sortOrder")) body.sortOrder = Number(str("sortOrder"));
  return body;
};

const merPlatformItemActions = () => [
  {
    label: t("mer.platform.publish"),
    icon: "ri-send-plane-line",
    when: (row: Record<string, unknown>) => row.status === "draft",
    path: (row: Record<string, unknown>) => `/items/${row.id}/transition`,
    body: () => ({ to: "published" }),
    success: t("mer.merPlatform.publishedOk"),
  },
  {
    label: t("mer.merPlatform.backToDraft"),
    icon: "ri-arrow-go-back-line",
    when: (row: Record<string, unknown>) =>
      row.status === "published" || row.status === "archived",
    path: (row: Record<string, unknown>) => `/items/${row.id}/transition`,
    body: () => ({ to: "draft" }),
    success: t("mer.merPlatform.itemUpdated"),
  },
  {
    label: t("mer.merPlatform.archive"),
    icon: "ri-archive-line",
    color: "warning" as const,
    when: (row: Record<string, unknown>) => row.status !== "archived",
    path: (row: Record<string, unknown>) => `/items/${row.id}/transition`,
    body: () => ({ to: "archived" }),
    success: t("mer.merPlatform.itemUpdated"),
  },
];

// Article fields: cover/category/tags live in item.data (the shape
// the public frontend reads); valueFrom seeds the edit form from
// there and the body builders below merge them back without
// dropping other data keys. The cover picker lists the real image
// library (media section); a pasted URL still works when the
// library is empty.
const merPlatformArticleFields = (): PlatformField[] => [
  text("title", t("mer.merPlatform.itemTitle"), { required: true, col: 12 }),
  slugField("slug", t("mer.merPlatform.slug")),
  localeField(),
  text("summary", t("mer.merPlatform.summary"), { type: "textarea", col: 12 }),
  text("body", t("mer.merPlatform.body"), { type: "textarea", col: 12 }),
  {
    name: "coverPicker",
    label: t("mer.merPlatform.coverPicker"),
    type: "select",
    col: 12,
    optionsFrom: {
      path: "/media",
      valueKeys: ["publicPath", "publicUrl", "url"],
      labelKeys: ["filename", "fileName", "name", "altVi", "altEn"],
      valuePrefix: MER_API_URL,
    },
    emptyOptionLabel: t("mer.merPlatform.coverPickerNone"),
    helpText: t("mer.merPlatform.coverPickerHelp"),
  },
  text("coverImageUrl", t("mer.merPlatform.coverImageUrl"), {
    col: 12,
    valueFrom: "data.coverImageUrl",
    placeholder: "https://…",
  }),
  text("category", t("mer.merPlatform.category"), {
    valueFrom: "data.category",
  }),
  text("tags", t("mer.merPlatform.tags"), {
    valueFrom: "data.tags",
    helpText: t("mer.merPlatform.tagsHelp"),
  }),
  text("relatedProductSlugs", t("mer.merPlatform.relatedProductSlugs"), {
    valueFrom: "data.relatedProductSlugs",
    helpText: t("mer.merPlatform.relatedProductSlugsHelp"),
    col: 12,
  }),
  {
    name: "sortOrder",
    label: t("mer.merPlatform.sortOrder"),
    type: "number",
    col: 6,
    min: -10000,
    max: 10000,
  },
];

const merPlatformArticleBody = (
  values: Record<string, string | boolean>,
  row?: Record<string, unknown>
): Record<string, unknown> => {
  const str = (key: string) =>
    typeof values[key] === "string" ? (values[key] as string).trim() : "";
  const existingData =
    row && row.data && typeof row.data === "object"
      ? (row.data as Record<string, unknown>)
      : {};
  const body: Record<string, unknown> = {
    title: str("title"),
    slug: str("slug"),
    locale: str("locale") || "vi",
    summary: str("summary"),
    body: str("body"),
    data: {
      ...existingData,
      coverImageUrl: str("coverPicker") || str("coverImageUrl"),
      category: str("category"),
      tags: str("tags")
        .split(",")
        .map(tag => tag.trim())
        .filter(Boolean),
      relatedProductSlugs: str("relatedProductSlugs")
        .split(",")
        .map(slug => slug.trim().toLowerCase())
        .filter(Boolean),
    },
  };
  if (str("sortOrder")) body.sortOrder = Number(str("sortOrder"));
  return body;
};

// Commerce kinds (MER Tech / MER An Vat / MER Rao Vat): real records
// with typed data fields — price/stock/condition/category are selects
// and numbers, never JSON. The body builder sends numbers as numbers
// and booleans as booleans, and drops empty optional fields from data
// instead of persisting "" (the backend rejects mistyped values).
type MerPlatformCommerceKind =
  | "tech-product"
  | "food-item"
  | "classified-listing";

const merPlatformCategoryOptions = (
  kind: MerPlatformCommerceKind
): [string, string][] => {
  if (kind === "tech-product") {
    return [
      ["linh-kien", t("mer.merPlatform.categoryLinhKien")],
      ["laptop", t("mer.merPlatform.categoryLaptop")],
      ["pc-may-ban", t("mer.merPlatform.categoryPcMayBan")],
      ["dien-thoai", t("mer.merPlatform.categoryDienThoai")],
      ["may-tinh-bang", t("mer.merPlatform.categoryMayTinhBang")],
      ["phu-kien", t("mer.merPlatform.categoryPhuKien")],
    ];
  }
  if (kind === "food-item") {
    return [
      ["an-vat", t("mer.merPlatform.categoryAnVat")],
      ["do-an", t("mer.merPlatform.categoryDoAn")],
      ["hai-san", t("mer.merPlatform.categoryHaiSan")],
      ["dac-san", t("mer.merPlatform.categoryDacSan")],
      ["do-uong", t("mer.merPlatform.categoryDoUong")],
    ];
  }
  return [
    ["dien-tu", t("mer.merPlatform.categoryDienTu")],
    ["xe-co", t("mer.merPlatform.categoryXeCo")],
    ["nha-dat", t("mer.merPlatform.categoryNhaDat")],
    ["do-gia-dung", t("mer.merPlatform.categoryDoGiaDung")],
    ["thoi-trang", t("mer.merPlatform.categoryThoiTrang")],
    ["viec-lam", t("mer.merPlatform.categoryViecLam")],
    ["dich-vu", t("mer.merPlatform.categoryDichVu")],
    ["khac", t("mer.merPlatform.categoryKhac")],
  ];
};

const merPlatformBoolOptions = (): [string, string][] => [
  ["", "—"],
  ["true", t("mer.platform.yes")],
  ["false", t("mer.platform.no")],
];

const merPlatformPriceField = (
  name: string,
  labelKey: string
): PlatformField => ({
  name,
  label: t(labelKey),
  type: "number",
  col: 6,
  min: 0,
  max: 1000000000000,
  step: "1",
  valueFrom: `data.${name}`,
  placeholder: "15000000",
});

const merPlatformCommerceFields = (
  kind: MerPlatformCommerceKind
): PlatformField[] => [
  text("title", t("mer.merPlatform.itemTitle"), { required: true, col: 12 }),
  slugField("slug", t("mer.merPlatform.slug")),
  localeField(),
  select(
    "category",
    t("mer.merPlatform.category"),
    [["", "—"], ...merPlatformCategoryOptions(kind)],
    { required: true, valueFrom: "data.category" }
  ),
  ...(kind === "tech-product"
    ? [
        text("brand", t("mer.merPlatform.brand"), {
          valueFrom: "data.brand",
        }),
      ]
    : []),
  ...(kind === "food-item"
    ? [
        text("unit", t("mer.merPlatform.unit"), {
          valueFrom: "data.unit",
          placeholder: t("mer.merPlatform.unitPlaceholder"),
        }),
      ]
    : []),
  ...(kind === "classified-listing"
    ? [
        text("area", t("mer.merPlatform.area"), {
          valueFrom: "data.area",
          placeholder: t("mer.merPlatform.areaPlaceholder"),
        }),
        text("sellerLabel", t("mer.merPlatform.sellerLabel"), {
          valueFrom: "data.sellerLabel",
        }),
        text("contactPhone", t("mer.merPlatform.contactPhone"), {
          type: "tel",
          valueFrom: "data.contactPhone",
          pattern: /^\+?[0-9 ]+$/,
          patternMessage: t("mer.merPlatform.contactPhonePattern"),
        }),
      ]
    : []),
  merPlatformPriceField("priceVnd", "mer.merPlatform.priceVnd"),
  ...(kind === "tech-product"
    ? [
        merPlatformPriceField(
          "compareAtPriceVnd",
          "mer.merPlatform.compareAtPriceVnd"
        ),
        select(
          "stockStatus",
          t("mer.merPlatform.stockStatus"),
          [
            ["", "—"],
            ["in-stock", t("mer.merPlatform.stockInStock")],
            ["low-stock", t("mer.merPlatform.stockLowStock")],
            ["out-of-stock", t("mer.merPlatform.stockOutOfStock")],
            ["preorder", t("mer.merPlatform.stockPreorder")],
          ],
          { valueFrom: "data.stockStatus" }
        ),
        text("warranty", t("mer.merPlatform.warranty"), {
          valueFrom: "data.warranty",
          placeholder: t("mer.merPlatform.warrantyPlaceholder"),
        }),
      ]
    : []),
  ...(kind === "tech-product" || kind === "classified-listing"
    ? [
        select(
          "condition",
          t("mer.merPlatform.condition"),
          [
            ["", "—"],
            ["new", t("mer.merPlatform.conditionNew")],
            ["used", t("mer.merPlatform.conditionUsed")],
            ["refurbished", t("mer.merPlatform.conditionRefurbished")],
          ],
          { valueFrom: "data.condition" }
        ),
      ]
    : []),
  select("featured", t("mer.merPlatform.featured"), merPlatformBoolOptions(), {
    valueFrom: "data.featured",
  }),
  ...(kind === "food-item"
    ? [
        select(
          "available",
          t("mer.merPlatform.available"),
          merPlatformBoolOptions(),
          { valueFrom: "data.available" }
        ),
      ]
    : []),
  {
    name: "coverPicker",
    label: t("mer.merPlatform.coverPicker"),
    type: "select",
    col: 12,
    optionsFrom: {
      path: "/media",
      valueKeys: ["publicPath", "publicUrl", "url"],
      labelKeys: ["filename", "fileName", "name", "altVi", "altEn"],
      valuePrefix: MER_API_URL,
    },
    emptyOptionLabel: t("mer.merPlatform.coverPickerNone"),
    helpText: t("mer.merPlatform.coverPickerHelp"),
  },
  text("coverImageUrl", t("mer.merPlatform.coverImageUrl"), {
    col: 12,
    valueFrom: "data.coverImageUrl",
    placeholder: "https://…",
  }),
  text("summary", t("mer.merPlatform.summary"), { type: "textarea", col: 12 }),
  text("body", t("mer.merPlatform.body"), { type: "textarea", col: 12 }),
  text("tags", t("mer.merPlatform.tags"), {
    valueFrom: "data.tags",
    helpText: t("mer.merPlatform.tagsHelp"),
  }),
  text("relatedProductSlugs", t("mer.merPlatform.relatedProductSlugs"), {
    valueFrom: "data.relatedProductSlugs",
    helpText: t("mer.merPlatform.relatedProductSlugsHelp"),
    col: 12,
  }),
  {
    name: "sortOrder",
    label: t("mer.merPlatform.sortOrder"),
    type: "number",
    col: 6,
    min: -10000,
    max: 10000,
  },
];

const merPlatformCommerceBody = (
  kind: MerPlatformCommerceKind,
  values: Record<string, string | boolean>,
  row?: Record<string, unknown>
): Record<string, unknown> => {
  const str = (key: string) =>
    typeof values[key] === "string" ? (values[key] as string).trim() : "";
  const existingData =
    row && row.data && typeof row.data === "object"
      ? (row.data as Record<string, unknown>)
      : {};
  const data: Record<string, unknown> = { ...existingData };
  const setText = (key: string) => {
    if (str(key)) data[key] = str(key);
    else delete data[key];
  };
  const setNumber = (key: string) => {
    if (str(key)) data[key] = Number(str(key));
    else delete data[key];
  };
  const setBool = (key: string) => {
    if (str(key) === "true") data[key] = true;
    else if (str(key) === "false") data[key] = false;
    else delete data[key];
  };
  setText("category");
  setNumber("priceVnd");
  setBool("featured");
  const cover = str("coverPicker") || str("coverImageUrl");
  if (cover) data.coverImageUrl = cover;
  else delete data.coverImageUrl;
  const tags = str("tags")
    .split(",")
    .map(tag => tag.trim())
    .filter(Boolean);
  if (tags.length > 0) data.tags = tags;
  else delete data.tags;
  if (kind === "tech-product") {
    setText("brand");
    setNumber("compareAtPriceVnd");
    setText("stockStatus");
    setText("condition");
    setText("warranty");
  } else if (kind === "food-item") {
    setText("unit");
    setBool("available");
  } else {
    setText("area");
    setText("condition");
    setText("sellerLabel");
    setText("contactPhone");
  }
  const body: Record<string, unknown> = {
    title: str("title"),
    slug: str("slug"),
    locale: str("locale") || "vi",
    summary: str("summary"),
    body: str("body"),
    data,
  };
  if (str("sortOrder")) body.sortOrder = Number(str("sortOrder"));
  return body;
};

const merPlatformCommerceSection = (
  kind: MerPlatformCommerceKind,
  keys: {
    title: string;
    add: string;
    created: string;
    updated: string;
    deleted: string;
    empty: string;
  },
  extraColumns: PlatformSectionConfig["columns"]
): PlatformSectionConfig => ({
  moduleSlug: "mer-platform",
  moduleTitle: t("mer.merPlatform.title"),
  title: t(keys.title),
  listPath: `/items?kind=${kind}&pageSize=200`,
  rowFilter: row => row.kind === kind,
  groupBy: "status",
  columns: [
    { key: "title", header: t("mer.merPlatform.itemTitle"), kind: "strong" },
    { key: "data.category", header: t("mer.merPlatform.category") },
    { key: "data.priceVnd", header: t("mer.merPlatform.priceVnd"), kind: "money" },
    ...extraColumns,
    { key: "locale", header: t("mer.platform.language") },
    { key: "status", header: t("mer.platform.status"), kind: "status" },
    { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
  ],
  create: {
    label: t(keys.add),
    path: "/items",
    fields: merPlatformCommerceFields(kind),
    body: values => ({ kind, ...merPlatformCommerceBody(kind, values) }),
    success: t(keys.created),
  },
  edit: {
    path: row => `/items/${row.id}`,
    fields: merPlatformCommerceFields(kind),
    body: (values, row) => merPlatformCommerceBody(kind, values, row),
    success: t(keys.updated),
  },
  remove: {
    path: row => `/items/${row.id}`,
    label: row => String(row.title ?? row.slug ?? ""),
    success: t(keys.deleted),
  },
  actions: merPlatformItemActions(),
  emptyHint: t(keys.empty),
});

export const merPlatformSections = (): Record<string, PlatformSectionConfig> => ({
  items: {
    moduleSlug: "mer-platform",
    moduleTitle: t("mer.merPlatform.title"),
    title: t("mer.merPlatform.items"),
    listPath: "/items?pageSize=200",
    groupBy: "kind",
    columns: [
      { key: "title", header: t("mer.merPlatform.itemTitle"), kind: "strong" },
      { key: "kind", header: t("mer.merPlatform.kind") },
      { key: "slug", header: t("mer.merPlatform.slug") },
      { key: "locale", header: t("mer.platform.language") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "sortOrder", header: t("mer.merPlatform.sortOrder") },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    create: {
      label: t("mer.merPlatform.addItem"),
      path: "/items",
      fields: merPlatformItemFields(true),
      body: values => ({
        kind: typeof values.kind === "string" && values.kind ? values.kind : "page",
        ...merPlatformItemBody(values),
      }),
      success: t("mer.merPlatform.itemCreated"),
    },
    edit: {
      path: row => `/items/${row.id}`,
      fields: merPlatformItemFields(false),
      body: (values, row) => merPlatformItemBody(values, row),
      success: t("mer.merPlatform.itemUpdated"),
    },
    remove: {
      path: row => `/items/${row.id}`,
      label: row => String(row.title ?? row.slug ?? ""),
      success: t("mer.merPlatform.itemDeleted"),
    },
    actions: merPlatformItemActions(),
    headerActions: [
      {
        label: t("mer.merPlatform.seedDefaults"),
        icon: "ri-download-cloud-line",
        fields: [],
        path: "/seed-defaults",
        body: () => ({}),
        success: t("mer.merPlatform.seededOk"),
      },
    ],
    emptyHint: t("mer.merPlatform.emptyItems"),
  },
  articles: {
    moduleSlug: "mer-platform",
    moduleTitle: t("mer.merPlatform.title"),
    title: t("mer.merPlatform.articles"),
    listPath: "/items?kind=article&pageSize=200",
    rowFilter: row => row.kind === "article",
    groupBy: "status",
    columns: [
      { key: "title", header: t("mer.merPlatform.itemTitle"), kind: "strong" },
      { key: "slug", header: t("mer.merPlatform.slug") },
      { key: "locale", header: t("mer.platform.language") },
      { key: "data.category", header: t("mer.merPlatform.category") },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "updatedAt", header: t("mer.platform.updated"), kind: "time" },
    ],
    create: {
      label: t("mer.merPlatform.addArticle"),
      path: "/items",
      fields: merPlatformArticleFields(),
      body: values => ({ kind: "article", ...merPlatformArticleBody(values) }),
      success: t("mer.merPlatform.articleCreated"),
    },
    edit: {
      path: row => `/items/${row.id}`,
      fields: merPlatformArticleFields(),
      body: (values, row) => merPlatformArticleBody(values, row),
      success: t("mer.merPlatform.articleUpdated"),
    },
    remove: {
      path: row => `/items/${row.id}`,
      label: row => String(row.title ?? row.slug ?? ""),
      success: t("mer.merPlatform.articleDeleted"),
    },
    actions: merPlatformItemActions(),
    emptyHint: t("mer.merPlatform.emptyArticles"),
  },
  "tech-products": merPlatformCommerceSection(
    "tech-product",
    {
      title: "mer.merPlatform.techProducts",
      add: "mer.merPlatform.addTechProduct",
      created: "mer.merPlatform.techProductCreated",
      updated: "mer.merPlatform.techProductUpdated",
      deleted: "mer.merPlatform.techProductDeleted",
      empty: "mer.merPlatform.emptyTechProducts",
    },
    [
      { key: "data.brand", header: t("mer.merPlatform.brand") },
      { key: "data.stockStatus", header: t("mer.merPlatform.stockStatus") },
    ]
  ),
  "food-items": merPlatformCommerceSection(
    "food-item",
    {
      title: "mer.merPlatform.foodItems",
      add: "mer.merPlatform.addFoodItem",
      created: "mer.merPlatform.foodItemCreated",
      updated: "mer.merPlatform.foodItemUpdated",
      deleted: "mer.merPlatform.foodItemDeleted",
      empty: "mer.merPlatform.emptyFoodItems",
    },
    [
      { key: "data.unit", header: t("mer.merPlatform.unit") },
      { key: "data.available", header: t("mer.merPlatform.available"), kind: "bool" },
    ]
  ),
  "classified-listings": merPlatformCommerceSection(
    "classified-listing",
    {
      title: "mer.merPlatform.classifiedListings",
      add: "mer.merPlatform.addClassifiedListing",
      created: "mer.merPlatform.classifiedListingCreated",
      updated: "mer.merPlatform.classifiedListingUpdated",
      deleted: "mer.merPlatform.classifiedListingDeleted",
      empty: "mer.merPlatform.emptyClassifiedListings",
    },
    [
      { key: "data.area", header: t("mer.merPlatform.area") },
      { key: "data.condition", header: t("mer.merPlatform.condition") },
    ]
  ),
  // MARK3 kitchen board: pending -> confirmed -> preparing ->
  // delivering -> done (cancel with a customer-visible reason).
  // Confirming may carry the real fee MER agreed when the order's
  // area had no configured zone.
  "food-orders": {
    moduleSlug: "mer-platform",
    moduleTitle: t("mer.merPlatform.title"),
    title: t("mer.merPlatform.foodOrders"),
    listPath: "/food-orders?pageSize=200",
    columns: [
      { key: "code", header: t("mer.merPlatform.foodOrderCode"), kind: "strong" },
      { key: "customerName", header: t("mer.merPlatform.customer") },
      { key: "customerPhone", header: t("mer.merPlatform.customerPhone") },
      { key: "deliveryArea", header: t("mer.merPlatform.deliveryArea") },
      { key: "subtotalVnd", header: t("mer.merPlatform.subtotal"), kind: "money" },
      { key: "deliveryFeeVnd", header: t("mer.merPlatform.deliveryFee"), kind: "money" },
      { key: "feeStatus", header: t("mer.merPlatform.feeStatus"), kind: "status" },
      { key: "totalVnd", header: t("mer.merPlatform.total"), kind: "money" },
      { key: "status", header: t("mer.platform.status"), kind: "status" },
      { key: "createdAt", header: t("mer.merPlatform.orderedAt"), kind: "time" },
    ],
    emptyHint: t("mer.merPlatform.emptyFoodOrders"),
    actions: [
      {
        label: t("mer.merPlatform.confirmOrder"),
        icon: "ri-check-line",
        when: row => row.status === "pending",
        path: row => `/food-orders/${row.id}/transition`,
        fields: [
          { name: "deliveryFeeVnd", label: t("mer.merPlatform.agreedDeliveryFee"), type: "number", min: 0, col: 12 },
          text("note", t("mer.merPlatform.orderNote"), { type: "textarea", col: 12 }),
        ],
        body: (_row, values) => ({
          to: "confirmed",
          ...(values.deliveryFeeVnd === "" || values.deliveryFeeVnd === undefined
            ? {}
            : { deliveryFeeVnd: Number(values.deliveryFeeVnd) }),
          note: values.note,
        }),
        success: t("mer.merPlatform.orderConfirmed"),
      },
      {
        label: t("mer.merPlatform.startPreparing"),
        icon: "ri-restaurant-line",
        when: row => row.status === "confirmed",
        path: row => `/food-orders/${row.id}/transition`,
        body: () => ({ to: "preparing" }),
        success: t("mer.merPlatform.orderPreparing"),
      },
      {
        label: t("mer.merPlatform.startDelivering"),
        icon: "ri-e-bike-line",
        when: row => row.status === "preparing",
        path: row => `/food-orders/${row.id}/transition`,
        body: () => ({ to: "delivering" }),
        success: t("mer.merPlatform.orderDelivering"),
      },
      {
        label: t("mer.merPlatform.markDone"),
        icon: "ri-checkbox-circle-line",
        when: row => row.status === "delivering",
        path: row => `/food-orders/${row.id}/transition`,
        body: () => ({ to: "done" }),
        success: t("mer.merPlatform.orderDone"),
      },
      {
        label: t("mer.merPlatform.cancelOrder"),
        icon: "ri-close-line",
        color: "danger",
        when: row =>
          row.status === "pending" ||
          row.status === "confirmed" ||
          row.status === "preparing",
        path: row => `/food-orders/${row.id}/transition`,
        fields: [
          text("reason", t("mer.merPlatform.cancelReason"), { required: true, type: "textarea", col: 12 }),
        ],
        body: (_row, values) => ({ to: "cancelled", reason: values.reason }),
        success: t("mer.merPlatform.orderCancelled"),
      },
    ],
  },
  // MARK3 delivery zones: the ONLY source of delivery fees. No zone
  // configured = the cart honestly says the fee is not configured.
  "delivery-zones": {
    moduleSlug: "mer-platform",
    moduleTitle: t("mer.merPlatform.title"),
    title: t("mer.merPlatform.deliveryZones"),
    listPath: "/delivery-zones",
    groupBy: "active",
    columns: [
      { key: "name", header: t("mer.merPlatform.zoneName"), kind: "strong" },
      { key: "code", header: t("mer.merPlatform.zoneCode") },
      { key: "areas", header: t("mer.merPlatform.deliveryArea"), kind: "count" },
      { key: "feeVnd", header: t("mer.merPlatform.zoneFee"), kind: "money" },
      { key: "minOrderVnd", header: t("mer.merPlatform.zoneMinOrder"), kind: "money" },
      { key: "freeAboveVnd", header: t("mer.merPlatform.zoneFreeAbove"), kind: "money" },
      { key: "active", header: t("mer.merPlatform.zoneActive"), kind: "bool" },
    ],
    emptyHint: t("mer.merPlatform.emptyDeliveryZones"),
    create: {
      label: t("mer.merPlatform.addDeliveryZone"),
      path: "/delivery-zones",
      fields: [
        slugField("code", t("mer.merPlatform.zoneCode")),
        text("name", t("mer.merPlatform.zoneName"), { required: true }),
        { name: "areas", label: t("mer.merPlatform.zoneAreas"), kind: "csv", required: true, col: 12 },
        { name: "feeVnd", label: t("mer.merPlatform.zoneFee"), type: "number", min: 0, required: true, col: 6 },
        { name: "minOrderVnd", label: t("mer.merPlatform.zoneMinOrder"), type: "number", min: 0, col: 6 },
        { name: "freeAboveVnd", label: t("mer.merPlatform.zoneFreeAbove"), type: "number", min: 0, col: 6 },
        { name: "sortOrder", label: t("mer.merPlatform.sortOrder"), type: "number", col: 6 },
        { name: "active", label: t("mer.merPlatform.zoneActive"), type: "checkbox", col: 6 },
      ],
      success: t("mer.merPlatform.zoneCreated"),
    },
    edit: {
      path: row => `/delivery-zones/${row.id}`,
      fields: [
        slugField("code", t("mer.merPlatform.zoneCode")),
        text("name", t("mer.merPlatform.zoneName"), { required: true }),
        { name: "areas", label: t("mer.merPlatform.zoneAreas"), kind: "csv", required: true, col: 12 },
        { name: "feeVnd", label: t("mer.merPlatform.zoneFee"), type: "number", min: 0, required: true, col: 6 },
        { name: "minOrderVnd", label: t("mer.merPlatform.zoneMinOrder"), type: "number", min: 0, col: 6 },
        { name: "freeAboveVnd", label: t("mer.merPlatform.zoneFreeAbove"), type: "number", min: 0, col: 6 },
        { name: "sortOrder", label: t("mer.merPlatform.sortOrder"), type: "number", col: 6 },
        { name: "active", label: t("mer.merPlatform.zoneActive"), type: "checkbox", col: 6 },
      ],
      body: values => ({
        code: values.code,
        name: values.name,
        areas:
          typeof values.areas === "string"
            ? values.areas.split(",").map(v => v.trim()).filter(Boolean)
            : values.areas,
        feeVnd: Number(values.feeVnd),
        minOrderVnd:
          values.minOrderVnd === "" || values.minOrderVnd === undefined
            ? 0
            : Number(values.minOrderVnd),
        // Empty clears the free-delivery threshold (explicit null).
        freeAboveVnd:
          values.freeAboveVnd === "" || values.freeAboveVnd === undefined
            ? null
            : Number(values.freeAboveVnd),
        sortOrder:
          values.sortOrder === "" || values.sortOrder === undefined
            ? 0
            : Number(values.sortOrder),
        active: values.active === true,
      }),
      success: t("mer.merPlatform.zoneUpdated"),
    },
    remove: {
      path: row => `/delivery-zones/${row.id}`,
      label: row => String(row.name ?? row.code ?? ""),
      success: t("mer.merPlatform.zoneDeleted"),
    },
  },
  history: {
    moduleSlug: "mer-platform",
    moduleTitle: t("mer.merPlatform.title"),
    title: t("mer.merPlatform.history"),
    listPath: "/history",
    groupBy: "objectType",
    columns: [
      { key: "summary", header: t("mer.merPlatform.historySummary"), kind: "strong" },
      { key: "action", header: t("mer.merPlatform.historyAction") },
      { key: "createdAt", header: t("mer.merPlatform.historyTime"), kind: "time" },
    ],
    emptyHint: t("mer.merPlatform.emptyHistory"),
  },
});

// ── customer-delivery (group I) ────────────────────────────────────────────────────────

export const customerDeliverySections = (): Record<string, PlatformSectionConfig> => ({
  projects: {
    moduleSlug: "customer-delivery",
    moduleTitle: t("mer.groupI.module.customer-delivery"),
    title: t("mer.groupI.section.customer-delivery.projects"),
    listPath: "/projects",
    groupBy: "status",
    columns: [
      { key: "name", header: t("mer.groupI.field.name"), kind: "strong" },
      { key: "customerName", header: t("mer.groupI.field.customerName") },
      { key: "packageTier", header: t("mer.groupI.field.packageTier") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "ownerName", header: t("mer.groupI.field.ownerName") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/projects",
      fields: [
        text("name", t("mer.groupI.field.name"), { required: true }),
        text("customerName", t("mer.groupI.field.customerName"), { required: true }),
        select("packageTier", t("mer.groupI.field.packageTier"), [["starter", t("mer.groupI.enum.starter")], ["growth", t("mer.groupI.enum.growth")], ["business", t("mer.groupI.enum.business")], ["enterprise", t("mer.groupI.enum.enterprise")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["draft", t("mer.groupI.enum.draft")], ["in-progress", t("mer.groupI.enum.in-progress")], ["uat", t("mer.groupI.enum.uat")], ["go-live", t("mer.groupI.enum.go-live")], ["completed", t("mer.groupI.enum.completed")], ["on-hold", t("mer.groupI.enum.on-hold")]], { required: true }),
        text("ownerName", t("mer.groupI.field.ownerName")),
        text("targetGoLiveDate", t("mer.groupI.field.targetGoLiveDate"), { type: "date" }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/projects/${row.id}`,
      fields: [
        text("name", t("mer.groupI.field.name"), { required: true }),
        text("customerName", t("mer.groupI.field.customerName"), { required: true }),
        select("packageTier", t("mer.groupI.field.packageTier"), [["starter", t("mer.groupI.enum.starter")], ["growth", t("mer.groupI.enum.growth")], ["business", t("mer.groupI.enum.business")], ["enterprise", t("mer.groupI.enum.enterprise")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["draft", t("mer.groupI.enum.draft")], ["in-progress", t("mer.groupI.enum.in-progress")], ["uat", t("mer.groupI.enum.uat")], ["go-live", t("mer.groupI.enum.go-live")], ["completed", t("mer.groupI.enum.completed")], ["on-hold", t("mer.groupI.enum.on-hold")]], { required: true }),
        text("ownerName", t("mer.groupI.field.ownerName")),
        text("targetGoLiveDate", t("mer.groupI.field.targetGoLiveDate"), { type: "date" }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/projects/${row.id}`,
      label: row => String(row.name ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  milestones: {
    moduleSlug: "customer-delivery",
    moduleTitle: t("mer.groupI.module.customer-delivery"),
    title: t("mer.groupI.section.customer-delivery.milestones"),
    listPath: "/milestones",
    groupBy: "status",
    columns: [
      { key: "projectId", header: t("mer.groupI.field.projectId") },
      { key: "title", header: t("mer.groupI.field.title"), kind: "strong" },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "dueDate", header: t("mer.groupI.field.dueDate") },
      { key: "acceptanceNote", header: t("mer.groupI.field.acceptanceNote") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/milestones",
      fields: [
        { name: "projectId", label: t("mer.groupI.field.projectId"), type: "select", required: true, col: 6, optionsFrom: { path: "/projects", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("title", t("mer.groupI.field.title"), { required: true }),
        select("status", t("mer.groupI.field.status"), [["pending", t("mer.groupI.enum.pending")], ["in-progress", t("mer.groupI.enum.in-progress")], ["done", t("mer.groupI.enum.done")], ["blocked", t("mer.groupI.enum.blocked")]], { required: true }),
        text("dueDate", t("mer.groupI.field.dueDate"), { type: "date" }),
        text("acceptanceNote", t("mer.groupI.field.acceptanceNote")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/milestones/${row.id}`,
      fields: [
        { name: "projectId", label: t("mer.groupI.field.projectId"), type: "select", required: true, col: 6, optionsFrom: { path: "/projects", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("title", t("mer.groupI.field.title"), { required: true }),
        select("status", t("mer.groupI.field.status"), [["pending", t("mer.groupI.enum.pending")], ["in-progress", t("mer.groupI.enum.in-progress")], ["done", t("mer.groupI.enum.done")], ["blocked", t("mer.groupI.enum.blocked")]], { required: true }),
        text("dueDate", t("mer.groupI.field.dueDate"), { type: "date" }),
        text("acceptanceNote", t("mer.groupI.field.acceptanceNote")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/milestones/${row.id}`,
      label: row => String(row.title ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  handovers: {
    moduleSlug: "customer-delivery",
    moduleTitle: t("mer.groupI.module.customer-delivery"),
    title: t("mer.groupI.section.customer-delivery.handovers"),
    listPath: "/handovers",
    groupBy: "status",
    columns: [
      { key: "projectId", header: t("mer.groupI.field.projectId") },
      { key: "type", header: t("mer.groupI.field.type") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "scheduledAt", header: t("mer.groupI.field.scheduledAt") },
      { key: "note", header: t("mer.groupI.field.note") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/handovers",
      fields: [
        { name: "projectId", label: t("mer.groupI.field.projectId"), type: "select", required: true, col: 6, optionsFrom: { path: "/projects", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        select("type", t("mer.groupI.field.type"), [["training", t("mer.groupI.enum.training")], ["documentation", t("mer.groupI.enum.documentation")], ["credentials", t("mer.groupI.enum.credentials")], ["acceptance", t("mer.groupI.enum.acceptance")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["pending", t("mer.groupI.enum.pending")], ["scheduled", t("mer.groupI.enum.scheduled")], ["done", t("mer.groupI.enum.done")]], { required: true }),
        text("scheduledAt", t("mer.groupI.field.scheduledAt"), { type: "date" }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/handovers/${row.id}`,
      fields: [
        { name: "projectId", label: t("mer.groupI.field.projectId"), type: "select", required: true, col: 6, optionsFrom: { path: "/projects", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        select("type", t("mer.groupI.field.type"), [["training", t("mer.groupI.enum.training")], ["documentation", t("mer.groupI.enum.documentation")], ["credentials", t("mer.groupI.enum.credentials")], ["acceptance", t("mer.groupI.enum.acceptance")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["pending", t("mer.groupI.enum.pending")], ["scheduled", t("mer.groupI.enum.scheduled")], ["done", t("mer.groupI.enum.done")]], { required: true }),
        text("scheduledAt", t("mer.groupI.field.scheduledAt"), { type: "date" }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/handovers/${row.id}`,
      label: row => String(row.title ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
});


// ── data-migration (group I) ────────────────────────────────────────────────────────

export const dataMigrationSections = (): Record<string, PlatformSectionConfig> => ({
  jobs: {
    moduleSlug: "data-migration",
    moduleTitle: t("mer.groupI.module.data-migration"),
    title: t("mer.groupI.section.data-migration.jobs"),
    listPath: "/jobs",
    groupBy: "status",
    columns: [
      { key: "name", header: t("mer.groupI.field.name"), kind: "strong" },
      { key: "sourceSystem", header: t("mer.groupI.field.sourceSystem") },
      { key: "entityType", header: t("mer.groupI.field.entityType") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "totalRows", header: t("mer.groupI.field.totalRows") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/jobs",
      fields: [
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("sourceSystem", t("mer.groupI.field.sourceSystem"), [["kiotviet", t("mer.groupI.enum.kiotviet")], ["sapo", t("mer.groupI.enum.sapo")], ["misa", t("mer.groupI.enum.misa")], ["haravan", t("mer.groupI.enum.haravan")], ["wordpress", t("mer.groupI.enum.wordpress")], ["excel-csv", t("mer.groupI.enum.excel-csv")], ["other", t("mer.groupI.enum.other")]], { required: true }),
        select("entityType", t("mer.groupI.field.entityType"), [["products", t("mer.groupI.enum.products")], ["customers", t("mer.groupI.enum.customers")], ["orders", t("mer.groupI.enum.orders")], ["inventory", t("mer.groupI.enum.inventory")], ["suppliers", t("mer.groupI.enum.suppliers")], ["accounting", t("mer.groupI.enum.accounting")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["draft", t("mer.groupI.enum.draft")], ["mapping", t("mer.groupI.enum.mapping")], ["dry-run", t("mer.groupI.enum.dry-run")], ["importing", t("mer.groupI.enum.importing")], ["completed", t("mer.groupI.enum.completed")], ["failed", t("mer.groupI.enum.failed")], ["rolled-back", t("mer.groupI.enum.rolled-back")]], { required: true }),
        text("totalRows", t("mer.groupI.field.totalRows"), { type: "number", min: 0 }),
        text("importedRows", t("mer.groupI.field.importedRows"), { type: "number", min: 0 }),
        text("failedRows", t("mer.groupI.field.failedRows"), { type: "number", min: 0 }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/jobs/${row.id}`,
      fields: [
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("sourceSystem", t("mer.groupI.field.sourceSystem"), [["kiotviet", t("mer.groupI.enum.kiotviet")], ["sapo", t("mer.groupI.enum.sapo")], ["misa", t("mer.groupI.enum.misa")], ["haravan", t("mer.groupI.enum.haravan")], ["wordpress", t("mer.groupI.enum.wordpress")], ["excel-csv", t("mer.groupI.enum.excel-csv")], ["other", t("mer.groupI.enum.other")]], { required: true }),
        select("entityType", t("mer.groupI.field.entityType"), [["products", t("mer.groupI.enum.products")], ["customers", t("mer.groupI.enum.customers")], ["orders", t("mer.groupI.enum.orders")], ["inventory", t("mer.groupI.enum.inventory")], ["suppliers", t("mer.groupI.enum.suppliers")], ["accounting", t("mer.groupI.enum.accounting")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["draft", t("mer.groupI.enum.draft")], ["mapping", t("mer.groupI.enum.mapping")], ["dry-run", t("mer.groupI.enum.dry-run")], ["importing", t("mer.groupI.enum.importing")], ["completed", t("mer.groupI.enum.completed")], ["failed", t("mer.groupI.enum.failed")], ["rolled-back", t("mer.groupI.enum.rolled-back")]], { required: true }),
        text("totalRows", t("mer.groupI.field.totalRows"), { type: "number", min: 0 }),
        text("importedRows", t("mer.groupI.field.importedRows"), { type: "number", min: 0 }),
        text("failedRows", t("mer.groupI.field.failedRows"), { type: "number", min: 0 }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/jobs/${row.id}`,
      label: row => String(row.name ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  mappings: {
    moduleSlug: "data-migration",
    moduleTitle: t("mer.groupI.module.data-migration"),
    title: t("mer.groupI.section.data-migration.mappings"),
    listPath: "/mappings",
    groupBy: "status",
    columns: [
      { key: "jobId", header: t("mer.groupI.field.jobId") },
      { key: "sourceField", header: t("mer.groupI.field.sourceField") },
      { key: "targetField", header: t("mer.groupI.field.targetField") },
      { key: "transform", header: t("mer.groupI.field.transform") },
      { key: "required", header: t("mer.groupI.field.required") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/mappings",
      fields: [
        { name: "jobId", label: t("mer.groupI.field.jobId"), type: "select", required: true, col: 6, optionsFrom: { path: "/jobs", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("sourceField", t("mer.groupI.field.sourceField"), { required: true }),
        text("targetField", t("mer.groupI.field.targetField"), { required: true }),
        select("transform", t("mer.groupI.field.transform"), [["none", t("mer.groupI.enum.none")], ["trim", t("mer.groupI.enum.trim")], ["lowercase", t("mer.groupI.enum.lowercase")], ["uppercase", t("mer.groupI.enum.uppercase")], ["number", t("mer.groupI.enum.number")], ["date", t("mer.groupI.enum.date")], ["boolean", t("mer.groupI.enum.boolean")]], { required: true }),
        { name: "required", label: t("mer.groupI.field.required"), type: "checkbox", col: 6 },
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/mappings/${row.id}`,
      fields: [
        { name: "jobId", label: t("mer.groupI.field.jobId"), type: "select", required: true, col: 6, optionsFrom: { path: "/jobs", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("sourceField", t("mer.groupI.field.sourceField"), { required: true }),
        text("targetField", t("mer.groupI.field.targetField"), { required: true }),
        select("transform", t("mer.groupI.field.transform"), [["none", t("mer.groupI.enum.none")], ["trim", t("mer.groupI.enum.trim")], ["lowercase", t("mer.groupI.enum.lowercase")], ["uppercase", t("mer.groupI.enum.uppercase")], ["number", t("mer.groupI.enum.number")], ["date", t("mer.groupI.enum.date")], ["boolean", t("mer.groupI.enum.boolean")]], { required: true }),
        { name: "required", label: t("mer.groupI.field.required"), type: "checkbox", col: 6 },
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/mappings/${row.id}`,
      label: row => String(row.title ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  runs: {
    moduleSlug: "data-migration",
    moduleTitle: t("mer.groupI.module.data-migration"),
    title: t("mer.groupI.section.data-migration.runs"),
    listPath: "/runs",
    groupBy: "status",
    columns: [
      { key: "jobId", header: t("mer.groupI.field.jobId") },
      { key: "mode", header: t("mer.groupI.field.mode") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "processedRows", header: t("mer.groupI.field.processedRows") },
      { key: "errorRows", header: t("mer.groupI.field.errorRows") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/runs",
      fields: [
        { name: "jobId", label: t("mer.groupI.field.jobId"), type: "select", required: true, col: 6, optionsFrom: { path: "/jobs", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        select("mode", t("mer.groupI.field.mode"), [["dry-run", t("mer.groupI.enum.dry-run")], ["import", t("mer.groupI.enum.import")], ["rollback", t("mer.groupI.enum.rollback")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["queued", t("mer.groupI.enum.queued")], ["running", t("mer.groupI.enum.running")], ["completed", t("mer.groupI.enum.completed")], ["failed", t("mer.groupI.enum.failed")]], { required: true }),
        text("processedRows", t("mer.groupI.field.processedRows"), { type: "number", min: 0 }),
        text("errorRows", t("mer.groupI.field.errorRows"), { type: "number", min: 0 }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/runs/${row.id}`,
      fields: [
        { name: "jobId", label: t("mer.groupI.field.jobId"), type: "select", required: true, col: 6, optionsFrom: { path: "/jobs", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        select("mode", t("mer.groupI.field.mode"), [["dry-run", t("mer.groupI.enum.dry-run")], ["import", t("mer.groupI.enum.import")], ["rollback", t("mer.groupI.enum.rollback")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["queued", t("mer.groupI.enum.queued")], ["running", t("mer.groupI.enum.running")], ["completed", t("mer.groupI.enum.completed")], ["failed", t("mer.groupI.enum.failed")]], { required: true }),
        text("processedRows", t("mer.groupI.field.processedRows"), { type: "number", min: 0 }),
        text("errorRows", t("mer.groupI.field.errorRows"), { type: "number", min: 0 }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/runs/${row.id}`,
      label: row => String(row.title ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
});


// ── frontend-delivery-kit (group I) ────────────────────────────────────────────────────────

export const frontendDeliveryKitSections = (): Record<string, PlatformSectionConfig> => ({
  kits: {
    moduleSlug: "frontend-delivery-kit",
    moduleTitle: t("mer.groupI.module.frontend-delivery-kit"),
    title: t("mer.groupI.section.frontend-delivery-kit.kits"),
    listPath: "/kits",
    groupBy: "status",
    columns: [
      { key: "name", header: t("mer.groupI.field.name"), kind: "strong" },
      { key: "framework", header: t("mer.groupI.field.framework") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "figmaUrl", header: t("mer.groupI.field.figmaUrl") },
      { key: "repositoryUrl", header: t("mer.groupI.field.repositoryUrl") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/kits",
      fields: [
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("framework", t("mer.groupI.field.framework"), [["nuxt", t("mer.groupI.enum.nuxt")], ["next", t("mer.groupI.enum.next")], ["react", t("mer.groupI.enum.react")], ["vue", t("mer.groupI.enum.vue")], ["static-html", t("mer.groupI.enum.static-html")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["draft", t("mer.groupI.enum.draft")], ["design", t("mer.groupI.enum.design")], ["development", t("mer.groupI.enum.development")], ["qa", t("mer.groupI.enum.qa")], ["delivered", t("mer.groupI.enum.delivered")]], { required: true }),
        text("figmaUrl", t("mer.groupI.field.figmaUrl")),
        text("repositoryUrl", t("mer.groupI.field.repositoryUrl")),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/kits/${row.id}`,
      fields: [
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("framework", t("mer.groupI.field.framework"), [["nuxt", t("mer.groupI.enum.nuxt")], ["next", t("mer.groupI.enum.next")], ["react", t("mer.groupI.enum.react")], ["vue", t("mer.groupI.enum.vue")], ["static-html", t("mer.groupI.enum.static-html")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["draft", t("mer.groupI.enum.draft")], ["design", t("mer.groupI.enum.design")], ["development", t("mer.groupI.enum.development")], ["qa", t("mer.groupI.enum.qa")], ["delivered", t("mer.groupI.enum.delivered")]], { required: true }),
        text("figmaUrl", t("mer.groupI.field.figmaUrl")),
        text("repositoryUrl", t("mer.groupI.field.repositoryUrl")),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/kits/${row.id}`,
      label: row => String(row.name ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  pages: {
    moduleSlug: "frontend-delivery-kit",
    moduleTitle: t("mer.groupI.module.frontend-delivery-kit"),
    title: t("mer.groupI.section.frontend-delivery-kit.pages"),
    listPath: "/pages",
    groupBy: "status",
    columns: [
      { key: "kitId", header: t("mer.groupI.field.kitId") },
      { key: "name", header: t("mer.groupI.field.name"), kind: "strong" },
      { key: "routePath", header: t("mer.groupI.field.routePath") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "responsive", header: t("mer.groupI.field.responsive") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/pages",
      fields: [
        { name: "kitId", label: t("mer.groupI.field.kitId"), type: "select", required: true, col: 6, optionsFrom: { path: "/kits", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("name", t("mer.groupI.field.name"), { required: true }),
        text("routePath", t("mer.groupI.field.routePath"), { required: true }),
        select("status", t("mer.groupI.field.status"), [["todo", t("mer.groupI.enum.todo")], ["design", t("mer.groupI.enum.design")], ["building", t("mer.groupI.enum.building")], ["qa", t("mer.groupI.enum.qa")], ["done", t("mer.groupI.enum.done")]], { required: true }),
        { name: "responsive", label: t("mer.groupI.field.responsive"), type: "checkbox", col: 6 },
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/pages/${row.id}`,
      fields: [
        { name: "kitId", label: t("mer.groupI.field.kitId"), type: "select", required: true, col: 6, optionsFrom: { path: "/kits", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("name", t("mer.groupI.field.name"), { required: true }),
        text("routePath", t("mer.groupI.field.routePath"), { required: true }),
        select("status", t("mer.groupI.field.status"), [["todo", t("mer.groupI.enum.todo")], ["design", t("mer.groupI.enum.design")], ["building", t("mer.groupI.enum.building")], ["qa", t("mer.groupI.enum.qa")], ["done", t("mer.groupI.enum.done")]], { required: true }),
        { name: "responsive", label: t("mer.groupI.field.responsive"), type: "checkbox", col: 6 },
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/pages/${row.id}`,
      label: row => String(row.name ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  components: {
    moduleSlug: "frontend-delivery-kit",
    moduleTitle: t("mer.groupI.module.frontend-delivery-kit"),
    title: t("mer.groupI.section.frontend-delivery-kit.components"),
    listPath: "/components",
    groupBy: "status",
    columns: [
      { key: "kitId", header: t("mer.groupI.field.kitId") },
      { key: "name", header: t("mer.groupI.field.name"), kind: "strong" },
      { key: "category", header: t("mer.groupI.field.category") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "note", header: t("mer.groupI.field.note") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/components",
      fields: [
        { name: "kitId", label: t("mer.groupI.field.kitId"), type: "select", required: true, col: 6, optionsFrom: { path: "/kits", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("category", t("mer.groupI.field.category"), [["layout", t("mer.groupI.enum.layout")], ["navigation", t("mer.groupI.enum.navigation")], ["commerce", t("mer.groupI.enum.commerce")], ["content", t("mer.groupI.enum.content")], ["form", t("mer.groupI.enum.form")], ["feedback", t("mer.groupI.enum.feedback")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["todo", t("mer.groupI.enum.todo")], ["building", t("mer.groupI.enum.building")], ["qa", t("mer.groupI.enum.qa")], ["done", t("mer.groupI.enum.done")]], { required: true }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/components/${row.id}`,
      fields: [
        { name: "kitId", label: t("mer.groupI.field.kitId"), type: "select", required: true, col: 6, optionsFrom: { path: "/kits", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("category", t("mer.groupI.field.category"), [["layout", t("mer.groupI.enum.layout")], ["navigation", t("mer.groupI.enum.navigation")], ["commerce", t("mer.groupI.enum.commerce")], ["content", t("mer.groupI.enum.content")], ["form", t("mer.groupI.enum.form")], ["feedback", t("mer.groupI.enum.feedback")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["todo", t("mer.groupI.enum.todo")], ["building", t("mer.groupI.enum.building")], ["qa", t("mer.groupI.enum.qa")], ["done", t("mer.groupI.enum.done")]], { required: true }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/components/${row.id}`,
      label: row => String(row.name ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
});


// ── product-insights (group I) ────────────────────────────────────────────────────────

export const productInsightsSections = (): Record<string, PlatformSectionConfig> => ({
  metrics: {
    moduleSlug: "product-insights",
    moduleTitle: t("mer.groupI.module.product-insights"),
    title: t("mer.groupI.section.product-insights.metrics"),
    listPath: "/metrics",
    groupBy: "status",
    columns: [
      { key: "code", header: t("mer.groupI.field.code"), kind: "strong" },
      { key: "name", header: t("mer.groupI.field.name"), kind: "strong" },
      { key: "unit", header: t("mer.groupI.field.unit") },
      { key: "direction", header: t("mer.groupI.field.direction") },
      { key: "targetValue", header: t("mer.groupI.field.targetValue") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/metrics",
      fields: [
        text("code", t("mer.groupI.field.code"), { required: true }),
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("unit", t("mer.groupI.field.unit"), [["count", t("mer.groupI.enum.count")], ["percent", t("mer.groupI.enum.percent")], ["vnd", t("mer.groupI.enum.vnd")], ["minutes", t("mer.groupI.enum.minutes")], ["score", t("mer.groupI.enum.score")]], { required: true }),
        select("direction", t("mer.groupI.field.direction"), [["higher-better", t("mer.groupI.enum.higher-better")], ["lower-better", t("mer.groupI.enum.lower-better")]], { required: true }),
        text("targetValue", t("mer.groupI.field.targetValue"), { type: "number", min: 0 }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/metrics/${row.id}`,
      fields: [
        text("code", t("mer.groupI.field.code"), { required: true }),
        text("name", t("mer.groupI.field.name"), { required: true }),
        select("unit", t("mer.groupI.field.unit"), [["count", t("mer.groupI.enum.count")], ["percent", t("mer.groupI.enum.percent")], ["vnd", t("mer.groupI.enum.vnd")], ["minutes", t("mer.groupI.enum.minutes")], ["score", t("mer.groupI.enum.score")]], { required: true }),
        select("direction", t("mer.groupI.field.direction"), [["higher-better", t("mer.groupI.enum.higher-better")], ["lower-better", t("mer.groupI.enum.lower-better")]], { required: true }),
        text("targetValue", t("mer.groupI.field.targetValue"), { type: "number", min: 0 }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/metrics/${row.id}`,
      label: row => String(row.name ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  snapshots: {
    moduleSlug: "product-insights",
    moduleTitle: t("mer.groupI.module.product-insights"),
    title: t("mer.groupI.section.product-insights.snapshots"),
    listPath: "/snapshots",
    groupBy: "status",
    columns: [
      { key: "metricId", header: t("mer.groupI.field.metricId") },
      { key: "periodLabel", header: t("mer.groupI.field.periodLabel") },
      { key: "value", header: t("mer.groupI.field.value") },
      { key: "source", header: t("mer.groupI.field.source") },
      { key: "capturedAt", header: t("mer.groupI.field.capturedAt") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/snapshots",
      fields: [
        { name: "metricId", label: t("mer.groupI.field.metricId"), type: "select", required: true, col: 6, optionsFrom: { path: "/metrics", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("periodLabel", t("mer.groupI.field.periodLabel"), { required: true }),
        text("value", t("mer.groupI.field.value"), { type: "number", min: 0, required: true }),
        select("source", t("mer.groupI.field.source"), [["manual", t("mer.groupI.enum.manual")], ["api", t("mer.groupI.enum.api")], ["import", t("mer.groupI.enum.import")], ["system", t("mer.groupI.enum.system")]], { required: true }),
        text("capturedAt", t("mer.groupI.field.capturedAt"), { type: "date" }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/snapshots/${row.id}`,
      fields: [
        { name: "metricId", label: t("mer.groupI.field.metricId"), type: "select", required: true, col: 6, optionsFrom: { path: "/metrics", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("periodLabel", t("mer.groupI.field.periodLabel"), { required: true }),
        text("value", t("mer.groupI.field.value"), { type: "number", min: 0, required: true }),
        select("source", t("mer.groupI.field.source"), [["manual", t("mer.groupI.enum.manual")], ["api", t("mer.groupI.enum.api")], ["import", t("mer.groupI.enum.import")], ["system", t("mer.groupI.enum.system")]], { required: true }),
        text("capturedAt", t("mer.groupI.field.capturedAt"), { type: "date" }),
        text("note", t("mer.groupI.field.note")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/snapshots/${row.id}`,
      label: row => String(row.title ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
  insights: {
    moduleSlug: "product-insights",
    moduleTitle: t("mer.groupI.module.product-insights"),
    title: t("mer.groupI.section.product-insights.insights"),
    listPath: "/insights",
    groupBy: "status",
    columns: [
      { key: "metricId", header: t("mer.groupI.field.metricId") },
      { key: "title", header: t("mer.groupI.field.title"), kind: "strong" },
      { key: "severity", header: t("mer.groupI.field.severity") },
      { key: "status", header: t("mer.groupI.field.status"), kind: "status" },
      { key: "description", header: t("mer.groupI.field.description") },
    ],
    create: {
      label: t("mer.groupI.create"),
      path: "/insights",
      fields: [
        { name: "metricId", label: t("mer.groupI.field.metricId"), type: "select", required: false, col: 6, optionsFrom: { path: "/metrics", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("title", t("mer.groupI.field.title"), { required: true }),
        select("severity", t("mer.groupI.field.severity"), [["info", t("mer.groupI.enum.info")], ["warning", t("mer.groupI.enum.warning")], ["critical", t("mer.groupI.enum.critical")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["open", t("mer.groupI.enum.open")], ["acknowledged", t("mer.groupI.enum.acknowledged")], ["resolved", t("mer.groupI.enum.resolved")]], { required: true }),
        text("description", t("mer.groupI.field.description")),
        text("recommendation", t("mer.groupI.field.recommendation")),
      ],
      success: t("mer.groupI.created"),
    },
    edit: {
      path: row => `/insights/${row.id}`,
      fields: [
        { name: "metricId", label: t("mer.groupI.field.metricId"), type: "select", required: false, col: 6, optionsFrom: { path: "/metrics", valueKeys: ["id"], labelKeys: ["name", "title", "code"] } },
        text("title", t("mer.groupI.field.title"), { required: true }),
        select("severity", t("mer.groupI.field.severity"), [["info", t("mer.groupI.enum.info")], ["warning", t("mer.groupI.enum.warning")], ["critical", t("mer.groupI.enum.critical")]], { required: true }),
        select("status", t("mer.groupI.field.status"), [["open", t("mer.groupI.enum.open")], ["acknowledged", t("mer.groupI.enum.acknowledged")], ["resolved", t("mer.groupI.enum.resolved")]], { required: true }),
        text("description", t("mer.groupI.field.description")),
        text("recommendation", t("mer.groupI.field.recommendation")),
      ],
      success: t("mer.groupI.updated"),
    },
    remove: {
      path: row => `/insights/${row.id}`,
      label: row => String(row.title ?? row.id ?? ""),
      success: t("mer.groupI.deleted"),
    },
    emptyHint: t("mer.groupI.emptyHint"),
  },
});
