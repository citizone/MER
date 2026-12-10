import { Body, Controller, Get, Param, Post, Query } from "@nestjs/common";
import { PlatformSeoHealthService } from "../../application/platform-seo-health.service";
import type {
  ProvisionPageInput,
  SearchSnapshotRowInput,
} from "../../application/platform-seo-health.service";
import type { SearchHealthAlert } from "../../domain/search-health";
import { RequirePlatformSeoPermission } from "./permission";

interface ActorBody {
  actorId?: string;
}

/**
 * Search-health HTTP surface (PSEO-UP26): per-page health scores
 * with a prioritized fix queue, imported search snapshots with
 * deindex / rank-drop alerts, and one-call page provisioning
 * (structured data + sitemap + redirect generated together).
 * Reads need platform-seo.read; writes need platform-seo.manage.
 */
@Controller("orgs/:orgId/seo")
export class PlatformSeoHealthController {
  constructor(private readonly health: PlatformSeoHealthService) {}

  @Get("health/pages")
  @RequirePlatformSeoPermission("platform-seo.read")
  pageHealth(
    @Param("orgId") orgId: string,
    @Query("fixLimit") fixLimit?: string,
  ) {
    return this.health.pageHealthReport(orgId, {
      fixLimit: fixLimit === undefined ? undefined : Number(fixLimit),
    });
  }

  @Post("health/snapshots/import")
  @RequirePlatformSeoPermission("platform-seo.manage")
  importSnapshot(
    @Param("orgId") orgId: string,
    @Body()
    body: ActorBody & {
      source: string;
      capturedAt?: number;
      rankDropThreshold?: number;
      rows: SearchSnapshotRowInput[];
    },
  ) {
    return this.health.importSearchSnapshot(body.actorId, orgId, body);
  }

  @Get("health/snapshots")
  @RequirePlatformSeoPermission("platform-seo.read")
  listSnapshots(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.health.listSearchSnapshots(orgId, {
      path: query.path,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Get("health/alerts")
  @RequirePlatformSeoPermission("platform-seo.read")
  listAlerts(
    @Param("orgId") orgId: string,
    @Query() query: Record<string, string | undefined>,
  ) {
    return this.health.listSearchHealthAlerts(orgId, {
      status: query.status as SearchHealthAlert["status"] | undefined,
      type: query.type as SearchHealthAlert["type"] | undefined,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  @Post("health/alerts/:alertId/acknowledge")
  @RequirePlatformSeoPermission("platform-seo.manage")
  acknowledgeAlert(
    @Param("orgId") orgId: string,
    @Param("alertId") alertId: string,
    @Body() body: ActorBody,
  ) {
    return this.health.acknowledgeSearchHealthAlert(
      body?.actorId,
      orgId,
      alertId,
    );
  }

  @Post("pages/provision")
  @RequirePlatformSeoPermission("platform-seo.manage")
  provisionPage(
    @Param("orgId") orgId: string,
    @Body() body: ActorBody & ProvisionPageInput,
  ) {
    return this.health.provisionPage(body.actorId, orgId, body);
  }
}
