import {
	Body,
	Controller,
	Delete,
	Get,
	Header,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { requireSessionActor } from "../../../../../../shared/session-actor";
import { NotificationsService } from "../../application/notifications.service";
import type {
	ComposeNotificationInput,
	ListNotificationsQuery,
} from "../../application/notifications.service";
import { NOTIFICATIONS_PERMISSION } from "./permission";

/**
 * Notifications API. The recipient of every read/mutation is the
 * account stamped into `x-actor-id` by the session guard — never a
 * client-supplied user id — so a user can only ever see and change
 * their own notifications. Compose (POST /) is the one path that
 * names recipients and requires notifications.compose, which only
 * owner/admin hold. Literal routes (summary/changes/preferences/
 * bulk/mark-all-read) are declared before `:id`.
 */
@Controller({ path: "orgs/:orgId/notifications", version: "1" })
export class NotificationsController {
	constructor(
		@Inject(NotificationsService)
		private readonly notifications: NotificationsService,
	) {}

	@Get()
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.read")
	async list(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Query() query: ListNotificationsQuery,
	) {
		return {
			data: this.notifications.list(
				orgId,
				requireSessionActor(actorHeader),
				query ?? {},
			),
		};
	}

	// CONT-BE-2112: own-notifications export (before :id routes).
	@Get("export.csv")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.read")
	@Header("Content-Type", "text/csv; charset=utf-8")
	@Header(
		"Content-Disposition",
		'attachment; filename="mer-notifications.csv"',
	)
	async exportCsv(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Query() query: ListNotificationsQuery,
	) {
		return this.notifications.exportCsv(
			orgId,
			requireSessionActor(actorHeader),
			query ?? {},
		);
	}

	@Get("summary")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.read")
	async summary(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
	) {
		return {
			data: this.notifications.summary(
				orgId,
				requireSessionActor(actorHeader),
			),
		};
	}

	@Get("changes")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.read")
	async changes(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Query("since") since?: string,
	) {
		return {
			data: this.notifications.changes(
				orgId,
				requireSessionActor(actorHeader),
				since,
			),
		};
	}

	@Get("preferences")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.read")
	async getPreferences(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
	) {
		return {
			data: this.notifications.getPreferences(
				orgId,
				requireSessionActor(actorHeader),
			),
		};
	}

	@Patch("preferences")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.manage")
	async updatePreferences(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: unknown,
	) {
		return {
			data: this.notifications.updatePreferences(
				orgId,
				requireSessionActor(actorHeader),
				body ?? {},
			),
		};
	}

	@Post("bulk")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.manage")
	async bulk(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { ids?: unknown; action?: unknown },
	) {
		return {
			data: this.notifications.bulk(
				orgId,
				requireSessionActor(actorHeader),
				body ?? {},
			),
		};
	}

	@Post("mark-all-read")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.manage")
	async markAllRead(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: { tab?: unknown },
	) {
		return {
			data: this.notifications.markAllRead(
				orgId,
				requireSessionActor(actorHeader),
				body ?? {},
			),
		};
	}

	@Post()
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.compose")
	async compose(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Body() body: ComposeNotificationInput,
	) {
		return {
			data: this.notifications.compose(
				orgId,
				body ?? {},
				requireSessionActor(actorHeader),
			),
		};
	}

	@Get(":id")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.read")
	async get(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Param("id") id: string,
	) {
		return {
			data: this.notifications.get(
				orgId,
				requireSessionActor(actorHeader),
				id,
			),
		};
	}

	@Patch(":id")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.manage")
	async update(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Param("id") id: string,
		@Body() body: { read?: unknown; archived?: unknown },
	) {
		return {
			data: this.notifications.update(
				orgId,
				requireSessionActor(actorHeader),
				id,
				body ?? {},
			),
		};
	}

	@Delete(":id")
	@SetMetadata(NOTIFICATIONS_PERMISSION, "notifications.manage")
	async remove(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorHeader: string | undefined,
		@Param("id") id: string,
	) {
		return {
			data: this.notifications.remove(
				orgId,
				requireSessionActor(actorHeader),
				id,
			),
		};
	}
}
