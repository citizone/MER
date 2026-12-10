export { PlatformSeoModule } from "./platform-seo.module";
export {
	PlatformSeoService,
	type PlatformSeoServiceOptions,
} from "./application/platform-seo.service";
export {
	defaultDnsTxtResolver,
	type DnsTxtResolver,
} from "./application/dns-txt-resolver";
export {
  InMemoryPlatformSeoStore,
  type PlatformSeoStore,
} from "./application/platform-seo-store";
export {
  MockSearchProvider,
  type SearchProvider,
} from "./application/search-provider";
export { PlatformSeoVisibilityService } from "./application/platform-seo-visibility.service";
export { PlatformSeoHealthService } from "./application/platform-seo-health.service";
export type {
  PlatformSeoHealthServiceDeps,
  ProvisionPageInput,
  ProvisionPageResult,
  SearchSnapshotRowInput,
} from "./application/platform-seo-health.service";
export {
  InMemoryPlatformSeoVisibilityStore,
  type PlatformSeoVisibilityStore,
} from "./application/platform-seo-visibility-store";
export {
  MockGbpProvider,
  gbpRemoteLocationId,
  type GbpProvider,
  type GbpRemoteLocation,
} from "./application/gbp-provider";
export {
  MockSerpProvider,
  type SerpProvider,
  type SerpAppearanceRow,
} from "./application/serp-provider";
export * from "./domain/platform-seo";
export * from "./domain/host-policy";
export * from "./domain/visibility";
export * from "./domain/metadata";
export * from "./domain/redirects";
export * from "./domain/sitemap";
export * from "./domain/json-ld";
export * from "./domain/audit";
export * from "./domain/linking";
export * from "./domain/search-health";
