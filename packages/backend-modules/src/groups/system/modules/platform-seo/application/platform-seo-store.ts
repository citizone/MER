import type {
  CwvBudget,
  CwvMeasurement,
  EntitySeoData,
  JsonLdTemplate,
  LocalBusinessConfig,
  MetadataTemplate,
  RedirectRule,
  SearchMetricRecord,
  SeoAuditRun,
  SeoPageType,
  SeoSettings,
  SitemapProviderRegistration,
  SlugRecord,
  UrlIndexRecord,
} from "../domain/platform-seo";
import type {
  SearchHealthAlert,
  SearchSnapshotRecord,
} from "../domain/search-health";

/**
 * Storage contract for platform-seo. It stores only the SEO
 * foundation's own registries — settings, templates, entity SEO
 * projections registered by owning modules (ids + public fields),
 * slugs, redirects, sitemap providers, schema registry, CWV data,
 * indexation records, search metrics and audit runs. Business data
 * stays with the owning modules; a PostgreSQL implementation can
 * replace the in-memory one behind this interface.
 */
export interface PlatformSeoStore {
  getSettings(tenantId: string): SeoSettings | undefined;
  /** Every tenant's settings; backs global domain uniqueness. */
  listSettings(): SeoSettings[];
  saveSettings(settings: SeoSettings): void;
  getTemplate(
    tenantId: string,
    pageType: SeoPageType,
  ): MetadataTemplate | undefined;
  saveTemplate(tenantId: string, template: MetadataTemplate): void;
  listTemplates(tenantId: string): MetadataTemplate[];
  upsertEntity(entity: EntitySeoData): EntitySeoData;
  findEntity(
    tenantId: string,
    entityType: string,
    entityId: string,
  ): EntitySeoData | undefined;
  findEntityByPath(tenantId: string, path: string): EntitySeoData | undefined;
  listEntities(tenantId: string): EntitySeoData[];
  insertSlug(slug: SlugRecord): void;
  updateSlug(slug: SlugRecord): void;
  findSlug(tenantId: string, path: string): SlugRecord | undefined;
  listSlugs(tenantId: string): SlugRecord[];
  insertRedirect(rule: RedirectRule): void;
  deleteRedirect(tenantId: string, redirectId: string): boolean;
  findRedirectBySource(
    tenantId: string,
    fromPath: string,
  ): RedirectRule | undefined;
  listRedirects(tenantId: string): RedirectRule[];
  saveProvider(provider: SitemapProviderRegistration): void;
  listProviders(tenantId: string): SitemapProviderRegistration[];
  getSchemaTemplate(
    tenantId: string,
    entityType: string,
  ): JsonLdTemplate | undefined;
  saveSchemaTemplate(tenantId: string, template: JsonLdTemplate): void;
  listSchemaTemplates(tenantId: string): JsonLdTemplate[];
  saveLocalBusiness(config: LocalBusinessConfig): void;
  getLocalBusiness(tenantId: string): LocalBusinessConfig | undefined;
  saveCwvBudget(tenantId: string, budget: CwvBudget): void;
  listCwvBudgets(tenantId: string): CwvBudget[];
  insertCwvMeasurement(measurement: CwvMeasurement): void;
  listCwvMeasurements(tenantId: string): CwvMeasurement[];
  upsertUrlRecord(record: UrlIndexRecord): void;
  listUrlRecords(tenantId: string): UrlIndexRecord[];
  saveSearchMetrics(records: SearchMetricRecord[]): void;
  listSearchMetrics(tenantId: string): SearchMetricRecord[];
  insertAuditRun(run: SeoAuditRun): void;
  listAuditRuns(tenantId: string): SeoAuditRun[];
  findAuditRun(tenantId: string, auditId: string): SeoAuditRun | undefined;
  // PSEO-UP26: imported search snapshots + health alerts.
  insertSearchSnapshots(records: SearchSnapshotRecord[]): void;
  listSearchSnapshots(tenantId: string): SearchSnapshotRecord[];
  insertSearchHealthAlert(alert: SearchHealthAlert): void;
  updateSearchHealthAlert(alert: SearchHealthAlert): void;
  listSearchHealthAlerts(tenantId: string): SearchHealthAlert[];
  findSearchHealthAlert(
    tenantId: string,
    alertId: string,
  ): SearchHealthAlert | undefined;
}

export class InMemoryPlatformSeoStore implements PlatformSeoStore {
  private readonly settings = new Map<string, SeoSettings>();
  private readonly templates = new Map<string, MetadataTemplate>();
  private readonly entities = new Map<string, EntitySeoData>();
  private readonly slugs = new Map<string, SlugRecord>();
  private readonly redirects = new Map<string, RedirectRule>();
  private readonly providers = new Map<string, SitemapProviderRegistration>();
  private readonly schemaTemplates = new Map<string, JsonLdTemplate>();
  private readonly localBusiness = new Map<string, LocalBusinessConfig>();
  private readonly cwvBudgets = new Map<string, CwvBudget>();
  private readonly cwvMeasurements: CwvMeasurement[] = [];
  private readonly urlRecords = new Map<string, UrlIndexRecord>();
  private readonly searchMetrics = new Map<string, SearchMetricRecord>();
  private readonly auditRuns = new Map<string, SeoAuditRun>();
  private readonly searchSnapshots: SearchSnapshotRecord[] = [];
  private readonly searchHealthAlerts = new Map<string, SearchHealthAlert>();

  getSettings(tenantId: string): SeoSettings | undefined {
    return this.settings.get(tenantId);
  }

  listSettings(): SeoSettings[] {
    return [...this.settings.values()];
  }

  saveSettings(settings: SeoSettings): void {
    // Defence in depth: the plaintext verification token is issued
    // to the operator exactly once and must never reach storage,
    // even if a caller saves a settings object that carries it.
    this.settings.set(settings.tenantId, {
      ...settings,
      domains: settings.domains.map((domain) => {
        if (domain.verificationToken === undefined) return domain;
        const { verificationToken: _transient, ...stored } = domain;
        return stored;
      }),
    });
  }

  getTemplate(
    tenantId: string,
    pageType: SeoPageType,
  ): MetadataTemplate | undefined {
    return this.templates.get(`${tenantId}:${pageType}`);
  }

  saveTemplate(tenantId: string, template: MetadataTemplate): void {
    this.templates.set(`${tenantId}:${template.pageType}`, template);
  }

  listTemplates(tenantId: string): MetadataTemplate[] {
    return [...this.templates.entries()]
      .filter(([key]) => key.startsWith(`${tenantId}:`))
      .map(([, template]) => template)
      .sort((a, b) => a.pageType.localeCompare(b.pageType));
  }

  upsertEntity(entity: EntitySeoData): EntitySeoData {
    const key = `${entity.tenantId}:${entity.entityType}:${entity.entityId}`;
    const existing = this.entities.get(key);
    const stored = existing
      ? { ...entity, id: existing.id, createdAt: existing.createdAt }
      : entity;
    this.entities.set(key, stored);
    return stored;
  }

  findEntity(
    tenantId: string,
    entityType: string,
    entityId: string,
  ): EntitySeoData | undefined {
    return this.entities.get(`${tenantId}:${entityType}:${entityId}`);
  }

  findEntityByPath(tenantId: string, path: string): EntitySeoData | undefined {
    return [...this.entities.values()].find(
      (entity) => entity.tenantId === tenantId && entity.path === path,
    );
  }

  listEntities(tenantId: string): EntitySeoData[] {
    return [...this.entities.values()]
      .filter((entity) => entity.tenantId === tenantId)
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  insertSlug(slug: SlugRecord): void {
    this.slugs.set(`${slug.tenantId}:${slug.path}`, slug);
  }

  updateSlug(slug: SlugRecord): void {
    this.slugs.set(`${slug.tenantId}:${slug.path}`, slug);
  }

  findSlug(tenantId: string, path: string): SlugRecord | undefined {
    return this.slugs.get(`${tenantId}:${path}`);
  }

  listSlugs(tenantId: string): SlugRecord[] {
    return [...this.slugs.values()]
      .filter((slug) => slug.tenantId === tenantId)
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  insertRedirect(rule: RedirectRule): void {
    this.redirects.set(rule.id, rule);
  }

  deleteRedirect(tenantId: string, redirectId: string): boolean {
    const rule = this.redirects.get(redirectId);
    if (!rule || rule.tenantId !== tenantId) return false;
    return this.redirects.delete(redirectId);
  }

  findRedirectBySource(
    tenantId: string,
    fromPath: string,
  ): RedirectRule | undefined {
    return [...this.redirects.values()].find(
      (rule) => rule.tenantId === tenantId && rule.fromPath === fromPath,
    );
  }

  listRedirects(tenantId: string): RedirectRule[] {
    return [...this.redirects.values()]
      .filter((rule) => rule.tenantId === tenantId)
      .sort((a, b) => a.fromPath.localeCompare(b.fromPath));
  }

  saveProvider(provider: SitemapProviderRegistration): void {
    this.providers.set(
      `${provider.tenantId}:${provider.module}:${provider.type}`,
      provider,
    );
  }

  listProviders(tenantId: string): SitemapProviderRegistration[] {
    return [...this.providers.values()]
      .filter((provider) => provider.tenantId === tenantId)
      .sort((a, b) => a.type.localeCompare(b.type));
  }

  getSchemaTemplate(
    tenantId: string,
    entityType: string,
  ): JsonLdTemplate | undefined {
    return this.schemaTemplates.get(`${tenantId}:${entityType}`);
  }

  saveSchemaTemplate(tenantId: string, template: JsonLdTemplate): void {
    this.schemaTemplates.set(`${tenantId}:${template.entityType}`, template);
  }

  listSchemaTemplates(tenantId: string): JsonLdTemplate[] {
    return [...this.schemaTemplates.entries()]
      .filter(([key]) => key.startsWith(`${tenantId}:`))
      .map(([, template]) => template)
      .sort((a, b) => a.entityType.localeCompare(b.entityType));
  }

  saveLocalBusiness(config: LocalBusinessConfig): void {
    this.localBusiness.set(config.tenantId, config);
  }

  getLocalBusiness(tenantId: string): LocalBusinessConfig | undefined {
    return this.localBusiness.get(tenantId);
  }

  saveCwvBudget(tenantId: string, budget: CwvBudget): void {
    this.cwvBudgets.set(`${tenantId}:${budget.pageType}`, budget);
  }

  listCwvBudgets(tenantId: string): CwvBudget[] {
    return [...this.cwvBudgets.entries()]
      .filter(([key]) => key.startsWith(`${tenantId}:`))
      .map(([, budget]) => budget)
      .sort((a, b) => a.pageType.localeCompare(b.pageType));
  }

  insertCwvMeasurement(measurement: CwvMeasurement): void {
    this.cwvMeasurements.push(measurement);
  }

  listCwvMeasurements(tenantId: string): CwvMeasurement[] {
    return this.cwvMeasurements.filter(
      (measurement) => measurement.tenantId === tenantId,
    );
  }

  upsertUrlRecord(record: UrlIndexRecord): void {
    this.urlRecords.set(`${record.tenantId}:${record.path}`, record);
  }

  listUrlRecords(tenantId: string): UrlIndexRecord[] {
    return [...this.urlRecords.values()]
      .filter((record) => record.tenantId === tenantId)
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  saveSearchMetrics(records: SearchMetricRecord[]): void {
    for (const record of records) {
      this.searchMetrics.set(
        `${record.tenantId}:${record.domain}:${record.date}`,
        record,
      );
    }
  }

  listSearchMetrics(tenantId: string): SearchMetricRecord[] {
    return [...this.searchMetrics.values()]
      .filter((record) => record.tenantId === tenantId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  insertAuditRun(run: SeoAuditRun): void {
    this.auditRuns.set(run.id, run);
  }

  listAuditRuns(tenantId: string): SeoAuditRun[] {
    return [...this.auditRuns.values()]
      .filter((run) => run.tenantId === tenantId)
      .sort((a, b) => b.ranAt - a.ranAt);
  }

  findAuditRun(tenantId: string, auditId: string): SeoAuditRun | undefined {
    const run = this.auditRuns.get(auditId);
    return run && run.tenantId === tenantId ? run : undefined;
  }

  insertSearchSnapshots(records: SearchSnapshotRecord[]): void {
    this.searchSnapshots.push(...records);
  }

  listSearchSnapshots(tenantId: string): SearchSnapshotRecord[] {
    return this.searchSnapshots.filter(
      (record) => record.tenantId === tenantId,
    );
  }

  insertSearchHealthAlert(alert: SearchHealthAlert): void {
    this.searchHealthAlerts.set(alert.id, alert);
  }

  updateSearchHealthAlert(alert: SearchHealthAlert): void {
    if (this.searchHealthAlerts.has(alert.id))
      this.searchHealthAlerts.set(alert.id, alert);
  }

  listSearchHealthAlerts(tenantId: string): SearchHealthAlert[] {
    return [...this.searchHealthAlerts.values()]
      .filter((alert) => alert.tenantId === tenantId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  findSearchHealthAlert(
    tenantId: string,
    alertId: string,
  ): SearchHealthAlert | undefined {
    const alert = this.searchHealthAlerts.get(alertId);
    return alert && alert.tenantId === tenantId ? alert : undefined;
  }
}
