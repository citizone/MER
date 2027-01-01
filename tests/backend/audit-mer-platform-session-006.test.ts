import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { MerPlatformService } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform.service";
import { InMemoryMerPlatformStore } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/application/mer-platform-store";
import { InMemoryAccountStore } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/account-store";
import { UserAccountsService } from "../../packages/backend-modules/src/groups/system/modules/user-accounts/application/user-accounts.service";

/**
 * Muse 006 work 002: mer-platform audit events carry module +
 * objectType + allowlisted before/after snapshots, and session
 * trust/revoke/logout/revoke-all emit their own events instead of
 * relying on the generic interceptor entry.
 */

function events(store: AuditStore, tenant: string, action: string) {
	return store.query(tenant, { action }, { pageSize: 200 }).items;
}

test("mer-platform: settings/item/zone/media/submission audit before/after, secrets stay out", () => {
	const audit = new AuditStore();
	const svc = new MerPlatformService(new InMemoryMerPlatformStore(), {
		audit,
	});
	const org = randomUUID();
	const actor = { actorId: "owner-1" };
	svc.seedDefaults(org, actor);

	svc.updateSettings(
		org,
		{ home: { heroTitleVi: "Tiêu đề audit mới" } },
		actor,
	);
	svc.publishSettings(org, actor);
	const published = events(audit, org, "mer-platform.settings.published");
	assert.ok(published.length >= 1);
	const lastPublish = published[0]!;
	assert.equal(lastPublish.module, "mer-platform");
	assert.equal(lastPublish.objectType, "mer-platform/settings");
	assert.equal(lastPublish.actorId, "owner-1");
	assert.equal(lastPublish.result, "allowed");
	assert.ok(lastPublish.before);
	assert.ok(lastPublish.after);
	assert.equal(lastPublish.after?.hasPublished, true);
	assert.ok(
		Number(lastPublish.after?.publishedVersion) >
			Number(lastPublish.before?.publishedVersion),
	);
	// Module filter finds the event (the pre-006 gap).
	assert.ok(
		audit
			.query(org, { module: "mer-platform" }, { pageSize: 200 })
			.items.some((event) => event.id === lastPublish.id),
	);

	const item = svc.createItem(
		org,
		{
			kind: "article",
			slug: "bai-audit-006",
			locale: "vi",
			title: "Bài audit 006",
			body: "Nội dung bí mật không vào audit nguyên văn",
			data: { category: "cong-nghe" },
		},
		actor,
	);
	svc.updateItem(org, item.id, { title: "Bài audit 006 (sửa)" }, actor);
	svc.transitionItem(org, item.id, "published", actor);
	svc.deleteItem(org, item.id, actor);

	const updated = events(audit, org, "mer-platform.item.updated")[0]!;
	assert.equal(updated.objectType, "mer-platform/item");
	assert.equal(updated.before?.title, "Bài audit 006");
	assert.equal(updated.after?.title, "Bài audit 006 (sửa)");
	assert.ok(
		updated.changes.some(
			(change) =>
				change.field === "title" &&
				change.from === "Bài audit 006" &&
				change.to === "Bài audit 006 (sửa)",
		),
	);
	const deleted = events(audit, org, "mer-platform.item.deleted")[0]!;
	assert.equal(deleted.before?.status, "published");
	assert.equal(deleted.after, undefined);
	assert.ok(
		!JSON.stringify(events(audit, org, "mer-platform.item.created")).includes(
			"Nội dung bí mật",
		),
		"item body never enters the trail verbatim",
	);

	const zone = svc.createDeliveryZone(
		org,
		{
			code: "quan-1",
			name: "Quận 1",
			areas: ["Quận 1"],
			feeVnd: 15000,
			minOrderVnd: 0,
			active: true,
		},
		actor,
	);
	svc.updateDeliveryZone(org, zone.id, { feeVnd: 20000 }, actor);
	const zoneUpdated = events(
		audit,
		org,
		"mer-platform.delivery-zone.updated",
	)[0]!;
	assert.equal(zoneUpdated.before?.feeVnd, 15000);
	assert.equal(zoneUpdated.after?.feeVnd, 20000);
	svc.deleteDeliveryZone(org, zone.id, actor);
	assert.equal(
		events(audit, org, "mer-platform.delivery-zone.deleted")[0]?.before
			?.feeVnd,
		20000,
	);

	const png =
		"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=";
	const media = svc.uploadMedia(
		org,
		{ filename: "cover.png", dataUrl: png, altVi: "Ảnh bìa" },
		actor,
	);
	svc.deleteMedia(org, media.id, actor);
	const mediaDeleted = events(audit, org, "mer-platform.media.deleted")[0]!;
	assert.equal(mediaDeleted.before?.filename, "cover.png");
	assert.ok(
		!JSON.stringify(mediaDeleted).includes("base64"),
		"media bytes never enter the trail",
	);

	const submission = svc.submitPublic("mercms", {
		kind: "contact",
		name: "Khách audit",
		phone: "0901234567",
		message: "Tin nhắn riêng tư",
	});
	svc.updateSubmission(
		org,
		submission.id,
		{ status: "contacted", note: "Ghi chú nội bộ" },
		actor,
	);
	const subUpdated = events(
		audit,
		org,
		"mer-platform.submission.updated",
	)[0]!;
	assert.equal(subUpdated.before?.status, "new");
	assert.equal(subUpdated.after?.status, "contacted");
	const serialized = JSON.stringify(subUpdated);
	assert.ok(!serialized.includes("0901234567"), "phone stays out");
	assert.ok(!serialized.includes("Tin nhắn riêng tư"), "message stays out");
	assert.ok(!serialized.includes("Ghi chú nội bộ"), "note stays out");
});

test("user-accounts: trust/revoke/logout/revoke-all emit session audit with actor + before/after", async () => {
	const audit = new AuditStore();
	const service = new UserAccountsService(
		new InMemoryAccountStore(),
		audit,
	);
	const tenant = randomUUID();
	const { account, inviteToken } = service.inviteStaff(tenant, {
		email: "staff006@mer.example",
		displayName: "Staff 006",
		invitedBy: "owner-1",
	});
	service.acceptInvite(tenant, inviteToken, "Str0ng!Passw0rd");

	const first = service.createSession(tenant, account.id, {
		deviceLabel: "Chrome",
	});
	const second = service.createSession(tenant, account.id, {
		deviceLabel: "Safari",
	});
	const third = service.createSession(tenant, account.id, {
		deviceLabel: "Firefox",
	});

	service.trustDevice(tenant, account.id, first.id, {
		actorId: account.id,
	});
	// Re-trusting an already trusted device is not a change: no event.
	service.trustDevice(tenant, account.id, first.id, {
		actorId: account.id,
	});
	const trusted = events(
		audit,
		tenant,
		"user-account.session.device-trusted",
	);
	assert.equal(trusted.length, 1);
	assert.equal(trusted[0]?.module, "user-accounts");
	assert.equal(trusted[0]?.objectType, "user-session");
	assert.equal(trusted[0]?.objectId, first.id);
	assert.equal(trusted[0]?.before?.trustedDevice, false);
	assert.equal(trusted[0]?.after?.trustedDevice, true);

	// Self-revoke is a logout; admin revoke of someone else is not.
	await service.closeSession(tenant, account.id, first.id, {
		actorId: account.id,
	});
	const logout = events(audit, tenant, "user-account.session.logout");
	assert.equal(logout.length, 1);
	assert.equal(logout[0]?.actorId, account.id);
	assert.equal(logout[0]?.before?.revokedAt, null);
	assert.ok(typeof logout[0]?.after?.revokedAt === "number");
	assert.equal(logout[0]?.metadata?.self, true);

	// Idempotent re-revoke emits nothing new.
	await service.closeSession(tenant, account.id, first.id, {
		actorId: account.id,
	});
	assert.equal(
		events(audit, tenant, "user-account.session.logout").length,
		1,
	);

	service.revokeSession(tenant, account.id, second.id, {
		actorId: "owner-1",
	});
	const revoked = events(audit, tenant, "user-account.session.revoked");
	assert.equal(revoked.length, 1);
	assert.equal(revoked[0]?.actorId, "owner-1");
	assert.equal(revoked[0]?.metadata?.targetId, account.id);
	assert.equal(revoked[0]?.metadata?.self, false);

	const count = await service.closeAllSessions(tenant, account.id, {
		actorId: "owner-1",
		via: "admin-revoke-all",
	});
	assert.equal(count, 1);
	const revokedAll = events(
		audit,
		tenant,
		"user-account.sessions.revoked-all",
	);
	assert.equal(revokedAll.length, 1);
	assert.equal(revokedAll[0]?.before?.liveSessions, 1);
	assert.equal(revokedAll[0]?.after?.revoked, 1);
	assert.equal(revokedAll[0]?.metadata?.via, "admin-revoke-all");
	assert.equal(service.listSessions(tenant, account.id).length, 0);
	assert.ok(third.id);
});
