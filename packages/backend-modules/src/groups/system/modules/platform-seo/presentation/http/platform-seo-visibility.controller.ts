import { Body, Controller, Get, Inject, Param, Post, Put, Query } from "@nestjs/common";
import { PlatformSeoVisibilityService } from "../../application/platform-seo-visibility.service";
import { RequirePlatformSeoPermission } from "./permission";

interface ActorBody {
	actorId?: string;
}

/**
 * Search-visibility HTTP surface (PSEO-16..22) on the same base path
 * and permission model as the platform SEO foundation: sitelinks
 * readiness + searchbox, branch local profiles + GBP sync, region
 * landing pages, topic clusters and SERP-feature tracking. Reads
 * need platform-seo.read; writes need platform-seo.manage.
 */
@Controller("orgs/:orgId/seo")
export class PlatformSeoVisibilityController {
	constructor(@Inject(PlatformSeoVisibilityService) private readonly service: PlatformSeoVisibilityService) {}

	// -----------------------------------------------------------
	// Sitelinks readiness + searchbox (PSEO-16/17)
	// -----------------------------------------------------------

	@Get("sitelinks/readiness")
	@RequirePlatformSeoPermission("platform-seo.read")
	sitelinksReadiness(@Param("orgId") orgId: string) {
		return { data: this.service.sitelinksReadiness(orgId) };
	}

	@Get("searchbox/config")
	@RequirePlatformSeoPermission("platform-seo.read")
	getSearchboxConfig(@Param("orgId") orgId: string) {
		return { data: this.service.getSearchboxConfig(orgId) };
	}

	@Put("searchbox/config")
	@RequirePlatformSeoPermission("platform-seo.manage")
	updateSearchboxConfig(
		@Param("orgId") orgId: string,
		@Body()
		body: ActorBody & {
			searchPath?: string;
			queryParam?: string;
			targetTemplate?: string;
			enabled?: boolean;
		},
	) {
		return { data: this.service.updateSearchboxConfig(body?.actorId, orgId, body ?? {}) };
	}

	@Get("searchbox/schema")
	@RequirePlatformSeoPermission("platform-seo.read")
	searchboxSchema(@Param("orgId") orgId: string) {
		return { data: this.service.searchboxSchema(orgId) };
	}

	@Post("searchbox/validate")
	@RequirePlatformSeoPermission("platform-seo.read")
	validateSearchbox(@Param("orgId") orgId: string) {
		return { data: this.service.validateSearchbox(orgId) };
	}

	// -----------------------------------------------------------
	// Branches: local pack + GBP (PSEO-18/19)
	// -----------------------------------------------------------

	@Post("branches")
	@RequirePlatformSeoPermission("platform-seo.manage")
	upsertBranch(
		@Param("orgId") orgId: string,
		@Body()
		body: ActorBody & {
			branchEntityId: string;
			name: string;
			category?: string;
			address: {
				street: string;
				locality: string;
				region?: string;
				postalCode?: string;
				country: string;
			};
			geo?: { latitude: number; longitude: number };
			phone?: string;
			openingHours?: string[];
			sameAs?: string[];
			path: string;
			regionCode: string;
			status?: "active" | "inactive";
		},
	) {
		return { data: this.service.upsertBranch(body?.actorId, orgId, body ?? ({} as Parameters<PlatformSeoVisibilityService["upsertBranch"]>[2])) };
	}

	@Get("branches")
	@RequirePlatformSeoPermission("platform-seo.read")
	listBranches(
		@Param("orgId") orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
		@Query("q") q?: string,
	) {
		return { data: this.service.listBranches(orgId, {
			...(page ? { page: Number(page) } : {}),
			...(pageSize ? { pageSize: Number(pageSize) } : {}),
			...(q ? { q } : {}),
		}) };
	}

	@Get("branches/:branchId")
	@RequirePlatformSeoPermission("platform-seo.read")
	getBranch(
		@Param("orgId") orgId: string,
		@Param("branchId") branchId: string,
	) {
		return { data: this.service.getBranch(orgId, branchId) };
	}

	@Get("branches/:branchId/schema")
	@RequirePlatformSeoPermission("platform-seo.read")
	branchSchema(
		@Param("orgId") orgId: string,
		@Param("branchId") branchId: string,
	) {
		return { data: this.service.branchSchema(orgId, branchId) };
	}

	@Post("branches/:branchId/gbp/sync")
	@RequirePlatformSeoPermission("platform-seo.manage")
	syncBranchToGbp(
		@Param("orgId") orgId: string,
		@Param("branchId") branchId: string,
		@Body() body: ActorBody,
	) {
		return { data: this.service.syncBranchToGbp(body?.actorId, orgId, branchId) };
	}

	@Get("branches/:branchId/gbp")
	@RequirePlatformSeoPermission("platform-seo.read")
	getBranchGbp(
		@Param("orgId") orgId: string,
		@Param("branchId") branchId: string,
	) {
		return { data: this.service.getBranchGbp(orgId, branchId) };
	}

	@Post("branches/:branchId/gbp/review-response")
	@RequirePlatformSeoPermission("platform-seo.manage")
	handleGbpReviewResponse(
		@Param("orgId") orgId: string,
		@Param("branchId") branchId: string,
		@Body() body: ActorBody,
	) {
		return { data: this.service.handleGbpReviewResponse(
			body?.actorId,
			orgId,
			branchId,
		) };
	}

	@Get("gbp/consistency")
	@RequirePlatformSeoPermission("platform-seo.read")
	gbpConsistency(@Param("orgId") orgId: string) {
		return { data: this.service.gbpConsistency(orgId) };
	}

	@Get("gbp/export")
	@RequirePlatformSeoPermission("platform-seo.read")
	gbpExport(@Param("orgId") orgId: string) {
		return { data: this.service.gbpExport(orgId) };
	}

	// -----------------------------------------------------------
	// Region landing pages (PSEO-20)
	// -----------------------------------------------------------

	@Post("regions")
	@RequirePlatformSeoPermission("platform-seo.manage")
	upsertRegionPage(
		@Param("orgId") orgId: string,
		@Body()
		body: ActorBody & {
			regionCode: string;
			name: string;
			path: string;
			locale?: string;
			title: string;
			description: string;
			sections?: string[];
			branchIds?: string[];
			featuredPaths?: string[];
			status?: "active" | "inactive";
		},
	) {
		return { data: this.service.upsertRegionPage(body?.actorId, orgId, body ?? ({} as Parameters<PlatformSeoVisibilityService["upsertRegionPage"]>[2])) };
	}

	@Get("regions")
	@RequirePlatformSeoPermission("platform-seo.read")
	listRegionPages(@Param("orgId") orgId: string) {
		return { data: this.service.listRegionPages(orgId) };
	}

	@Get("regions/:regionCode")
	@RequirePlatformSeoPermission("platform-seo.read")
	getRegionPage(
		@Param("orgId") orgId: string,
		@Param("regionCode") regionCode: string,
	) {
		return { data: this.service.getRegionPage(orgId, regionCode) };
	}

	@Post("regions/selection")
	@RequirePlatformSeoPermission("platform-seo.manage")
	selectRegion(
		@Param("orgId") orgId: string,
		@Body() body: { visitorId: string; regionCode: string },
	) {
		return { data: this.service.selectRegion(orgId, body ?? ({} as { visitorId: string; regionCode: string })) };
	}

	@Get("regions/selection/:visitorId")
	@RequirePlatformSeoPermission("platform-seo.read")
	getRegionSelection(
		@Param("orgId") orgId: string,
		@Param("visitorId") visitorId: string,
	) {
		return { data: this.service.getRegionSelection(orgId, visitorId) };
	}

	// -----------------------------------------------------------
	// Topic clusters (PSEO-21)
	// -----------------------------------------------------------

	@Post("clusters")
	@RequirePlatformSeoPermission("platform-seo.manage")
	upsertCluster(
		@Param("orgId") orgId: string,
		@Body()
		body: ActorBody & {
			name: string;
			pillarPath: string;
			members: {
				path: string;
				role: "pillar" | "satellite";
				intent: string;
			}[];
		},
	) {
		return { data: this.service.upsertCluster(body?.actorId, orgId, body ?? ({} as Parameters<PlatformSeoVisibilityService["upsertCluster"]>[2])) };
	}

	@Get("clusters")
	@RequirePlatformSeoPermission("platform-seo.read")
	listClusters(@Param("orgId") orgId: string) {
		return { data: this.service.listClusters(orgId) };
	}

	@Get("clusters/:clusterId/evaluate")
	@RequirePlatformSeoPermission("platform-seo.read")
	evaluateCluster(
		@Param("orgId") orgId: string,
		@Param("clusterId") clusterId: string,
	) {
		return { data: this.service.evaluateCluster(orgId, clusterId) };
	}

	// -----------------------------------------------------------
	// SERP features (PSEO-22)
	// -----------------------------------------------------------

	@Post("search-console/serp/sync")
	@RequirePlatformSeoPermission("platform-seo.manage")
	syncSerpFeatures(
		@Param("orgId") orgId: string,
		@Body()
		body: ActorBody & {
			domain?: string;
			fromDate: string;
			toDate: string;
		},
	) {
		return { data: this.service.syncSerpFeatures(body?.actorId, orgId, body ?? ({} as { fromDate: string; toDate: string })) };
	}

	@Get("search-console/serp")
	@RequirePlatformSeoPermission("platform-seo.read")
	listSerpFeatures(
		@Param("orgId") orgId: string,
		@Query("domain") domain?: string,
		@Query("feature") feature?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.service.listSerpFeatures(orgId, {
			...(domain ? { domain } : {}),
			...(feature ? { feature } : {}),
			...(page ? { page: Number(page) } : {}),
			...(pageSize ? { pageSize: Number(pageSize) } : {}),
		}) };
	}

	@Get("search-console/serp/trends")
	@RequirePlatformSeoPermission("platform-seo.read")
	serpTrends(
		@Param("orgId") orgId: string,
		@Query("domain") domain?: string,
	) {
		return { data: this.service.serpTrends(orgId, {
			...(domain ? { domain } : {}),
		}) };
	}

	@Post("search-console/serp/alerts/evaluate")
	@RequirePlatformSeoPermission("platform-seo.manage")
	evaluateSerpAlerts(
		@Param("orgId") orgId: string,
		@Body() body: ActorBody & { splitDate: string },
	) {
		return { data: this.service.evaluateSerpAlerts(body?.actorId, orgId, body ?? ({} as { splitDate: string })) };
	}
}
