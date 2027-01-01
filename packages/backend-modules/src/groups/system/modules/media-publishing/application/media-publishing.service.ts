import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNonEmptyString,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { SLUG_PATTERN } from "../../content-cms/domain/content-cms";
import type { WebsitePacksService } from "../../website-packs/application/website-packs.service";
import {
	ASSIGNMENT_STATUSES,
	ASSIGNMENT_TRANSITIONS,
	BREAKING_PRIORITY_MAX,
	BREAKING_PRIORITY_MIN,
	DEFAULT_HOMEPAGE_SLOTS,
	HOMEPAGE_SLOT_PATTERN,
	NEWS_BLUEPRINT,
	type AssignmentStatus,
	type BreakingNews,
	type EditorialAssignment,
	type HomepageLayout,
	type HomepageSlot,
	type NewsCategory,
} from "../domain/media-publishing";
import type { MediaPublishingStore } from "./media-publishing-store";

export interface MediaPublishingServiceDeps {
	audit?: AuditStore;
	/** WebsitePacksService the news-pro blueprint registers into. */
	packs?: WebsitePacksService;
	/** Clock override for tests; defaults to Date.now. */
	now?: () => number;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	emitSideEffects?: boolean;
}

export interface CreateCategoryInput {
	code?: unknown;
	name?: unknown;
	parentCode?: unknown;
	order?: unknown;
	active?: unknown;
}

export interface UpdateCategoryInput {
	name?: unknown;
	parentCode?: unknown;
	order?: unknown;
	active?: unknown;
}

export interface MarkBreakingInput {
	articleRef?: unknown;
	/** Alias of articleRef: the CMS entry slug. */
	entrySlug?: unknown;
	priority?: unknown;
	/** Epoch ms or ISO datetime; must be in the future. */
	expiresAt?: unknown;
	/** Alternative to expiresAt: minutes from now until it cools down. */
	ttlMinutes?: unknown;
}

export interface CreateAssignmentInput {
	articleRef?: unknown;
	authorId?: unknown;
	editorId?: unknown;
	dueAt?: unknown;
	scheduledAt?: unknown;
}

export interface TransitionAssignmentInput {
	to?: unknown;
	scheduledAt?: unknown;
	/** Required when rejecting. */
	reason?: unknown;
	note?: unknown;
}

export interface ListAssignmentsQuery {
	status?: string;
	authorId?: string;
	editorId?: string;
}

export interface RegisterBlueprintResult {
	code: string;
	registered: boolean;
	/** True when the blueprint was already in the registry. */
	skipped: boolean;
}

/**
 * Media publishing service (NEWS-01/02/07): the newsroom layer over
 * the shared CMS.
 *
 * NEWS-01: per-tenant category tree (unique slug code, optional
 * parent, display order, active flag), breaking-news flags with
 * priority and expiry, and homepage slot curation (hero /
 * top-stories / latest / category:<code> rails) with place, remove
 * and reorder. getHomepageLayout returns the slots plus the
 * breaking items still in effect.
 *
 * NEWS-02: editorial assignments move assigned -> writing ->
 * editing -> approved -> scheduled -> published (with rejection
 * carrying a reason, and re-assignment after rejection). Scheduling
 * requires a future scheduledAt; publishDue(now) publishes every
 * assignment whose time has come and returns them.
 *
 * NEWS-07: registerBlueprint() registers NEWS_BLUEPRINT ("news-pro")
 * into WebsitePacksService when wired; an already-registered code
 * is skipped quietly.
 *
 * Every input is validated at the boundary and ALL field errors are
 * reported together (VALIDATION_FAILED with details.fields),
 * matching the repo validation standard. Tenants are isolated:
 * another tenant's data is simply not found.
 */
export class MediaPublishingService {
	constructor(
		private readonly store: MediaPublishingStore,
		private readonly deps: MediaPublishingServiceDeps = {},
	) {}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	// ── Categories (NEWS-01) ───────────────────────────────────────

	createCategory(
		tenantId: string,
		input: CreateCategoryInput,
		options: CallOptions = {},
	): NewsCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const code = this.parseSlug(input?.code, "code", validator);
		const name = this.parseName(input?.name, validator);
		const parentCode = this.parseParentCode(
			tenant,
			code,
			input?.parentCode,
			validator,
		);
		const order = this.parseOrder(input?.order, validator);
		const active = this.parseActive(input?.active, validator);
		validator.throwIfInvalid();

		const existingCategory = this.store.getCategory(tenant, code);
		if (existingCategory) {
			this.audit(
				tenant,
				options,
				"media-publishing.category-created",
				code,
				{ code, name, parentCode, reasonCode: "CATEGORY_EXISTS" },
				this.snapshot(existingCategory),
				"denied",
			);
			throw new ApiError(
				"CATEGORY_EXISTS",
				`Category ${code} already exists in this newsroom`,
				409,
				{ code },
			);
		}
		const now = this.now();
		const category: NewsCategory = {
			id: randomUUID(),
			tenantId: tenant,
			code,
			name,
			...(parentCode ? { parentCode } : {}),
			order,
			active,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCategory(category);
		this.audit(
			tenant,
			options,
			"media-publishing.category-created",
			code,
			this.snapshot(category),
		);
		return category;
	}

	listCategories(
		tenantId: string,
		query: { includeInactive?: boolean } = {},
	): NewsCategory[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listCategories(tenant)
			.filter((category) => query.includeInactive || category.active)
			.sort((a, b) => a.order - b.order || a.code.localeCompare(b.code));
	}

	getCategory(tenantId: string, code: string): NewsCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const category = this.store.getCategory(
			tenant,
			assertNonEmptyString(code, "code"),
		);
		if (!category) {
			throw new ApiError(
				"CATEGORY_NOT_FOUND",
				`Category ${code} does not exist in this newsroom`,
				404,
				{ code },
			);
		}
		return category;
	}

	updateCategory(
		tenantId: string,
		code: string,
		input: UpdateCategoryInput,
		options: CallOptions = {},
	): NewsCategory {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const existing = this.getCategory(tenant, code);
		const validator = new FieldValidator();
		const name =
			input?.name === undefined
				? existing.name
				: this.parseName(input.name, validator);
		// parentCode: undefined keeps, null clears, string re-parents.
		let parentCode = existing.parentCode;
		if (input?.parentCode === null) {
			parentCode = undefined;
		} else if (input?.parentCode !== undefined) {
			parentCode = this.parseParentCode(
				tenant,
				existing.code,
				input.parentCode,
				validator,
			);
		}
		const order =
			input?.order === undefined
				? existing.order
				: this.parseOrder(input.order, validator);
		const active =
			input?.active === undefined
				? existing.active
				: this.parseActive(input.active, validator);
		validator.throwIfInvalid();

		const updated: NewsCategory = {
			...existing,
			name,
			order,
			active,
			updatedAt: this.now(),
		};
		if (parentCode) updated.parentCode = parentCode;
		else delete updated.parentCode;
		this.store.updateCategory(updated);
		this.audit(
			tenant,
			options,
			"media-publishing.category-updated",
			code,
			this.snapshot(updated),
			this.snapshot(existing),
		);
		return updated;
	}

	// ── Breaking news (NEWS-01) ────────────────────────────────────

	markBreaking(
		tenantId: string,
		input: MarkBreakingInput,
		options: CallOptions = {},
	): BreakingNews {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const articleRef = this.parseArticleRef(
			input?.articleRef ?? input?.entrySlug,
			validator,
		);
		const priority = this.parsePriority(input?.priority, validator);
		const expiresAt = this.parseExpiry(input, validator);
		validator.throwIfInvalid();

		const now = this.now();
		const existing = this.store.getBreaking(tenant, articleRef);
		const breaking: BreakingNews = {
			id: existing?.id ?? randomUUID(),
			tenantId: tenant,
			articleRef,
			priority,
			expiresAt,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now,
		};
		this.store.upsertBreaking(breaking);
		this.audit(
			tenant,
			options,
			"media-publishing.breaking-marked",
			articleRef,
			this.snapshot(breaking),
			existing ? this.snapshot(existing) : undefined,
		);
		return breaking;
	}

	/** Breaking items still in effect at `now`, most urgent first. */
	listBreaking(tenantId: string, now: number = this.now()): BreakingNews[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		return this.store
			.listBreaking(tenant)
			.filter((breaking) => breaking.expiresAt > now)
			.sort(
				(a, b) =>
					b.priority - a.priority ||
					a.expiresAt - b.expiresAt ||
					a.articleRef.localeCompare(b.articleRef),
			);
	}

	removeBreaking(
		tenantId: string,
		articleRef: string,
		options: CallOptions = {},
	): { articleRef: string; removed: boolean } {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const ref = assertNonEmptyString(articleRef, "articleRef");
		const existingBreaking = this.store.getBreaking(tenant, ref);
		if (!this.store.deleteBreaking(tenant, ref)) {
			throw new ApiError(
				"BREAKING_NOT_FOUND",
				`Entry ${ref} is not marked as breaking news`,
				404,
				{ articleRef: ref },
			);
		}
		this.audit(
			tenant,
			options,
			"media-publishing.breaking-removed",
			ref,
			{ articleRef: ref, removed: true },
			existingBreaking ? this.snapshot(existingBreaking) : undefined,
		);
		return { articleRef: ref, removed: true };
	}

	// ── Homepage slots (NEWS-01) ───────────────────────────────────

	/** Replace a slot's ordered items (also how reordering is saved). */
	setSlotItems(
		tenantId: string,
		slot: unknown,
		items: unknown,
		options: CallOptions = {},
	): HomepageSlot {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const slotName = this.parseSlot(slot, validator);
		const refs = this.parseItems(items, validator);
		validator.throwIfInvalid();
		return this.saveSlot(tenant, slotName, refs, options);
	}

	/** Place an article into a slot (moves it if already present). */
	placeInSlot(
		tenantId: string,
		slot: unknown,
		input: { articleRef?: unknown; position?: unknown },
		options: CallOptions = {},
	): HomepageSlot {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const slotName = this.parseSlot(slot, validator);
		const articleRef = this.parseArticleRef(input?.articleRef, validator);
		let position: number | undefined;
		if (input?.position !== undefined) {
			if (
				typeof input.position !== "number" ||
				!Number.isInteger(input.position) ||
				input.position < 0
			) {
				validator.add(
					"position",
					"INVALID_POSITION",
					"position must be a non-negative integer",
				);
			} else {
				position = input.position;
			}
		}
		validator.throwIfInvalid();

		const items = (
			this.store.getSlot(tenant, slotName)?.items ?? []
		).filter((ref) => ref !== articleRef);
		const at = Math.min(position ?? items.length, items.length);
		items.splice(at, 0, articleRef);
		return this.saveSlot(tenant, slotName, items, options);
	}

	removeFromSlot(
		tenantId: string,
		slot: unknown,
		articleRef: string,
		options: CallOptions = {},
	): HomepageSlot {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const slotName = this.parseSlot(slot, validator);
		validator.throwIfInvalid();
		const ref = assertNonEmptyString(articleRef, "articleRef");
		const existing = this.store.getSlot(tenant, slotName);
		if (!existing || !existing.items.includes(ref)) {
			throw new ApiError(
				"SLOT_ITEM_NOT_FOUND",
				`Entry ${ref} is not in slot ${slotName}`,
				404,
				{ slot: slotName, articleRef: ref },
			);
		}
		return this.saveSlot(
			tenant,
			slotName,
			existing.items.filter((item) => item !== ref),
			options,
		);
	}

	/** Move an item already in the slot to a new index. */
	moveInSlot(
		tenantId: string,
		slot: unknown,
		input: { articleRef?: unknown; toIndex?: unknown },
		options: CallOptions = {},
	): HomepageSlot {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const slotName = this.parseSlot(slot, validator);
		const articleRef = this.parseArticleRef(input?.articleRef, validator);
		let toIndex = -1;
		if (
			typeof input?.toIndex !== "number" ||
			!Number.isInteger(input.toIndex) ||
			input.toIndex < 0
		) {
			validator.add(
				"toIndex",
				"INVALID_INDEX",
				"toIndex must be a non-negative integer",
			);
		} else {
			toIndex = input.toIndex;
		}
		validator.throwIfInvalid();

		const existing = this.store.getSlot(tenant, slotName);
		if (!existing || !existing.items.includes(articleRef)) {
			throw new ApiError(
				"SLOT_ITEM_NOT_FOUND",
				`Entry ${articleRef} is not in slot ${slotName}`,
				404,
				{ slot: slotName, articleRef },
			);
		}
		const items = existing.items.filter((item) => item !== articleRef);
		items.splice(Math.min(toIndex, items.length), 0, articleRef);
		return this.saveSlot(tenant, slotName, items, options);
	}

	/**
	 * Homepage layout for the frontend: the default slots always
	 * present (empty when uncurated), category rails after them, and
	 * the breaking items still in effect at `now`.
	 */
	getHomepageLayout(
		tenantId: string,
		now: number = this.now(),
	): HomepageLayout {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const stored = new Map(
			this.store.listSlots(tenant).map((slot) => [slot.slot, slot]),
		);
		const slots: HomepageSlot[] = DEFAULT_HOMEPAGE_SLOTS.map(
			(name) =>
				stored.get(name) ?? {
					tenantId: tenant,
					slot: name,
					items: [],
					updatedAt: 0,
				},
		);
		for (const slot of [...stored.values()]
			.filter((slot) => !DEFAULT_HOMEPAGE_SLOTS.includes(slot.slot))
			.sort((a, b) => a.slot.localeCompare(b.slot))) {
			slots.push(slot);
		}
		return { slots, breaking: this.listBreaking(tenant, now) };
	}

	// ── Editorial assignments (NEWS-02) ────────────────────────────

	createAssignment(
		tenantId: string,
		input: CreateAssignmentInput,
		options: CallOptions = {},
	): EditorialAssignment {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const validator = new FieldValidator();
		const articleRef = this.parseArticleRef(input?.articleRef, validator);
		const authorId = this.parseRequiredString(
			input?.authorId,
			"authorId",
			validator,
		);
		const editorId =
			input?.editorId === undefined
				? undefined
				: this.parseRequiredString(
						input.editorId,
						"editorId",
						validator,
					);
		const dueAt = this.parseTimestamp(input?.dueAt, "dueAt", validator);
		const scheduledAt = this.parseTimestamp(
			input?.scheduledAt,
			"scheduledAt",
			validator,
		);
		validator.throwIfInvalid();

		const now = this.now();
		const assignment: EditorialAssignment = {
			id: randomUUID(),
			tenantId: tenant,
			articleRef,
			authorId,
			...(editorId ? { editorId } : {}),
			status: "assigned",
			...(dueAt !== undefined ? { dueAt } : {}),
			...(scheduledAt !== undefined ? { scheduledAt } : {}),
			history: [{ to: "assigned", at: now, actorId: options.actorId }],
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertAssignment(assignment);
		this.audit(
			tenant,
			options,
			"media-publishing.assignment-created",
			assignment.id,
			this.snapshot(assignment),
		);
		return assignment;
	}

	listAssignments(
		tenantId: string,
		query: ListAssignmentsQuery = {},
	): EditorialAssignment[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		if (
			query.status !== undefined &&
			!ASSIGNMENT_STATUSES.includes(query.status as AssignmentStatus)
		) {
			const validator = new FieldValidator();
			validator.add(
				"status",
				"INVALID_ENUM",
				`status must be one of: ${ASSIGNMENT_STATUSES.join(", ")}`,
			);
			validator.throwIfInvalid();
		}
		return this.store
			.listAssignments(tenant)
			.filter(
				(assignment) =>
					(!query.status || assignment.status === query.status) &&
					(!query.authorId ||
						assignment.authorId === query.authorId) &&
					(!query.editorId || assignment.editorId === query.editorId),
			)
			.sort(
				(a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id),
			);
	}

	getAssignment(tenantId: string, assignmentId: string): EditorialAssignment {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const assignment = this.store.getAssignment(
			tenant,
			assertNonEmptyString(assignmentId, "assignmentId"),
		);
		if (!assignment) {
			throw new ApiError(
				"ASSIGNMENT_NOT_FOUND",
				"Editorial assignment does not exist in this newsroom",
				404,
				{ assignmentId },
			);
		}
		return assignment;
	}

	transitionAssignment(
		tenantId: string,
		assignmentId: string,
		input: TransitionAssignmentInput,
		options: CallOptions = {},
	): EditorialAssignment {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const assignment = this.getAssignment(tenant, assignmentId);
		const validator = new FieldValidator();
		const to = typeof input?.to === "string" ? input.to.trim() : "";
		if (!ASSIGNMENT_STATUSES.includes(to as AssignmentStatus)) {
			validator.add(
				"to",
				"INVALID_ENUM",
				`to must be one of: ${ASSIGNMENT_STATUSES.join(", ")}`,
			);
		}
		const scheduledAt = this.parseTimestamp(
			input?.scheduledAt,
			"scheduledAt",
			validator,
		);
		const reason =
			typeof input?.reason === "string" ? input.reason.trim() : "";
		const note = typeof input?.note === "string" ? input.note.trim() : "";
		if (to === "rejected" && !reason) {
			validator.add(
				"reason",
				"REQUIRED",
				"reason is required when rejecting an assignment",
			);
		}
		// Scheduling needs a future time: the one in this request, or
		// one recorded earlier on the assignment.
		const effectiveScheduledAt = scheduledAt ?? assignment.scheduledAt;
		if (to === "scheduled") {
			if (effectiveScheduledAt === undefined) {
				validator.add(
					"scheduledAt",
					"REQUIRED",
					"scheduledAt is required when scheduling publication",
				);
			} else if (effectiveScheduledAt <= this.now()) {
				validator.add(
					"scheduledAt",
					"NOT_IN_FUTURE",
					"scheduledAt must be in the future khi scheduling publication",
				);
			}
		}
		validator.throwIfInvalid();

		const target = to as AssignmentStatus;
		const allowed = ASSIGNMENT_TRANSITIONS[assignment.status];
		if (!allowed.includes(target)) {
			this.audit(
				tenant,
				options,
				"media-publishing.assignment-transitioned",
				assignment.id,
				{
					...this.snapshot(assignment),
					to: target,
					reasonCode: "INVALID_TRANSITION",
				},
				this.snapshot(assignment),
				"denied",
			);
			throw new ApiError(
				"INVALID_TRANSITION",
				`Cannot transition assignment from ${assignment.status} sang ${target}`,
				409,
				{ from: assignment.status, to: target, allowed: [...allowed] },
			);
		}

		const now = this.now();
		const updated: EditorialAssignment = {
			...assignment,
			status: target,
			updatedAt: now,
			history: [
				...assignment.history,
				{
					from: assignment.status,
					to: target,
					at: now,
					actorId: options.actorId,
					...(note || reason ? { note: note || reason } : {}),
				},
			],
		};
		if (target === "scheduled") updated.scheduledAt = effectiveScheduledAt;
		if (target === "approved") delete updated.scheduledAt;
		if (target === "published") updated.publishedAt = now;
		if (target === "rejected") updated.rejectionReason = reason;
		if (target === "assigned") delete updated.rejectionReason;
		this.store.updateAssignment(updated);
		this.audit(
			tenant,
			options,
			"media-publishing.assignment-transitioned",
			assignment.id,
			{
				...this.snapshot(updated),
				from: assignment.status,
				to: target,
				reason: target === "rejected" ? reason : undefined,
			},
			this.snapshot(assignment),
		);
		return updated;
	}

	/**
	 * Publish every scheduled assignment whose time has come at
	 * `now`; returns the assignments that went live, earliest first.
	 */
	publishDue(
		tenantId: string,
		now: number = this.now(),
		options: CallOptions = {},
	): EditorialAssignment[] {
		const tenant = assertNonEmptyString(tenantId, "orgId").toLowerCase();
		const due = this.store
			.listAssignments(tenant)
			.filter(
				(assignment) =>
					assignment.status === "scheduled" &&
					assignment.scheduledAt !== undefined &&
					assignment.scheduledAt <= now,
			)
			.sort(
				(a, b) =>
					(a.scheduledAt ?? 0) - (b.scheduledAt ?? 0) ||
					a.id.localeCompare(b.id),
			);
		const published: EditorialAssignment[] = [];
		for (const assignment of due) {
			const updated: EditorialAssignment = {
				...assignment,
				status: "published",
				publishedAt: now,
				updatedAt: now,
				history: [
					...assignment.history,
					{
						from: "scheduled",
						to: "published",
						at: now,
						actorId: options.actorId,
						note: "Published automatically on schedule",
					},
				],
			};
			this.store.updateAssignment(updated);
			this.audit(
				tenant,
				options,
				"media-publishing.assignment-published",
				assignment.id,
				this.snapshot(updated),
				this.snapshot(assignment),
			);
			published.push(updated);
		}
		return published;
	}

	// ── Blueprint (NEWS-07) ────────────────────────────────────────

	/**
	 * Register the news-pro blueprint into WebsitePacksService when
	 * wired. Already-registered (BLUEPRINT_EXISTS) is skipped
	 * quietly; validation errors still surface.
	 */
	registerBlueprint(): RegisterBlueprintResult {
		if (!this.deps.packs) {
			return {
				code: NEWS_BLUEPRINT.code,
				registered: false,
				skipped: true,
			};
		}
		try {
			this.deps.packs.registerBlueprint(structuredClone(NEWS_BLUEPRINT));
			return {
				code: NEWS_BLUEPRINT.code,
				registered: true,
				skipped: false,
			};
		} catch (error) {
			if (
				error instanceof ApiError &&
				error.code === "BLUEPRINT_EXISTS"
			) {
				return {
					code: NEWS_BLUEPRINT.code,
					registered: false,
					skipped: true,
				};
			}
			throw error;
		}
	}

	// ── Helpers ────────────────────────────────────────────────────

	private saveSlot(
		tenant: string,
		slotName: string,
		items: string[],
		options: CallOptions,
	): HomepageSlot {
		const existingSlot = this.store.getSlot(tenant, slotName);
		const slot: HomepageSlot = {
			tenantId: tenant,
			slot: slotName,
			items,
			updatedAt: this.now(),
		};
		this.store.upsertSlot(slot);
		this.audit(
			tenant,
			options,
			"media-publishing.homepage-slot-updated",
			slotName,
			{ slot: slotName, items },
			existingSlot
				? { slot: slotName, items: existingSlot.items }
				: { slot: slotName, items: [] },
		);
		return slot;
	}

	private parseSlug(
		raw: unknown,
		field: string,
		validator: FieldValidator,
	): string {
		const value = typeof raw === "string" ? raw.trim() : "";
		if (!SLUG_PATTERN.test(value)) {
			validator.add(
				field,
				"INVALID_SLUG",
				`${field} must be a slug of lowercase letters, digits and dashes (e.g. thoi-su)`,
			);
		}
		return value;
	}

	private parseName(raw: unknown, validator: FieldValidator): string {
		const name = typeof raw === "string" ? raw.trim() : "";
		if (!name) validator.add("name", "REQUIRED", "name is required");
		return name;
	}

	private parseParentCode(
		tenant: string,
		ownCode: string,
		raw: unknown,
		validator: FieldValidator,
	): string | undefined {
		if (raw === undefined || raw === null || raw === "") return undefined;
		const parentCode = this.parseSlug(raw, "parentCode", validator);
		if (!parentCode || !SLUG_PATTERN.test(parentCode)) return undefined;
		if (parentCode === ownCode) {
			validator.add(
				"parentCode",
				"SELF_PARENT",
				"Category cannot be its own parent",
			);
			return undefined;
		}
		// Walk up the tree: the parent must exist and the chain must
		// not loop back to this category.
		let cursor: string | undefined = parentCode;
		const seen = new Set<string>();
		while (cursor) {
			if (cursor === ownCode) {
				validator.add(
					"parentCode",
					"CATEGORY_CYCLE",
					"The parent category creates a cycle in the category tree",
				);
				return undefined;
			}
			if (seen.has(cursor)) break;
			seen.add(cursor);
			const parent = this.store.getCategory(tenant, cursor);
			if (!parent) {
				validator.add(
					"parentCode",
					"PARENT_NOT_FOUND",
					`Parent category ${cursor} does not exist in this newsroom`,
				);
				return undefined;
			}
			cursor = parent.parentCode;
		}
		return parentCode;
	}

	private parseOrder(raw: unknown, validator: FieldValidator): number {
		if (raw === undefined) return 0;
		if (typeof raw !== "number" || !Number.isFinite(raw)) {
			validator.add("order", "INVALID_NUMBER", "order must be a number");
			return 0;
		}
		return raw;
	}

	private parseActive(raw: unknown, validator: FieldValidator): boolean {
		if (raw === undefined) return true;
		if (typeof raw !== "boolean") {
			validator.add(
				"active",
				"INVALID_BOOLEAN",
				"active must be a boolean",
			);
			return true;
		}
		return raw;
	}

	private parseArticleRef(raw: unknown, validator: FieldValidator): string {
		const ref = typeof raw === "string" ? raw.trim() : "";
		if (!ref) {
			validator.add(
				"articleRef",
				"REQUIRED",
				"articleRef (article slug) is required",
			);
		}
		return ref;
	}

	private parsePriority(raw: unknown, validator: FieldValidator): number {
		if (raw === undefined) return 3;
		if (
			typeof raw !== "number" ||
			!Number.isInteger(raw) ||
			raw < BREAKING_PRIORITY_MIN ||
			raw > BREAKING_PRIORITY_MAX
		) {
			validator.add(
				"priority",
				"OUT_OF_RANGE",
				`priority must be an integer ${BREAKING_PRIORITY_MIN}-${BREAKING_PRIORITY_MAX}`,
			);
			return 3;
		}
		return raw;
	}

	private parseExpiry(
		input: MarkBreakingInput,
		validator: FieldValidator,
	): number {
		const now = this.now();
		if (input?.expiresAt !== undefined && input?.ttlMinutes !== undefined) {
			validator.add(
				"expiresAt",
				"CONFLICTING_FIELDS",
				"Send only one of expiresAt or ttlMinutes",
			);
		}
		if (input?.ttlMinutes !== undefined) {
			const ttl = input.ttlMinutes;
			if (typeof ttl !== "number" || !Number.isFinite(ttl) || ttl <= 0) {
				validator.add(
					"ttlMinutes",
					"OUT_OF_RANGE",
					"ttlMinutes must be a positive number",
				);
				return now;
			}
			return now + Math.round(ttl * 60_000);
		}
		const expiresAt = this.parseTimestamp(
			input?.expiresAt,
			"expiresAt",
			validator,
		);
		if (expiresAt === undefined) {
			if (input?.expiresAt === undefined) {
				validator.add(
					"expiresAt",
					"REQUIRED",
					"expiresAt or ttlMinutes is required for breaking news",
				);
			}
			return now;
		}
		if (expiresAt <= now) {
			validator.add(
				"expiresAt",
				"NOT_IN_FUTURE",
				"expiresAt must be in the future",
			);
		}
		return expiresAt;
	}

	private parseSlot(raw: unknown, validator: FieldValidator): string {
		const slot = typeof raw === "string" ? raw.trim() : "";
		if (!HOMEPAGE_SLOT_PATTERN.test(slot)) {
			validator.add(
				"slot",
				"INVALID_SLOT",
				"slot must be hero, top-stories, latest or category:<category-code>",
			);
		}
		return slot;
	}

	private parseItems(raw: unknown, validator: FieldValidator): string[] {
		if (!Array.isArray(raw)) {
			validator.add(
				"items",
				"INVALID_ARRAY",
				"items must be an array articleRef",
			);
			return [];
		}
		const items: string[] = [];
		const seen = new Set<string>();
		raw.forEach((item, index) => {
			const ref = typeof item === "string" ? item.trim() : "";
			if (!ref) {
				validator.add(
					`items[${index}]`,
					"REQUIRED",
					"articleRef in items must not be empty",
				);
				return;
			}
			if (seen.has(ref)) {
				validator.add(
					`items[${index}]`,
					"DUPLICATE_ITEM",
					`Entry ${ref} is duplicated in the same homepage slot`,
				);
				return;
			}
			seen.add(ref);
			items.push(ref);
		});
		return items;
	}

	private parseRequiredString(
		raw: unknown,
		field: string,
		validator: FieldValidator,
	): string {
		const value = typeof raw === "string" ? raw.trim() : "";
		if (!value) validator.add(field, "REQUIRED", `${field} is required`);
		return value;
	}

	/** Epoch ms number or ISO datetime string; undefined when absent. */
	private parseTimestamp(
		raw: unknown,
		field: string,
		validator: FieldValidator,
	): number | undefined {
		if (raw === undefined || raw === null) return undefined;
		if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
			return Math.round(raw);
		}
		if (typeof raw === "string" && raw.trim()) {
			const parsed = Date.parse(raw.trim());
			if (!Number.isNaN(parsed)) return parsed;
		}
		validator.add(
			field,
			"INVALID_TIMESTAMP",
			`${field} must be epoch ms or a valid ISO time string`,
		);
		return undefined;
	}

	private snapshot(entity: object): Record<string, unknown> {
		const {
			tenantId: _t,
			createdAt: _c,
			updatedAt: _u,
			...rest
		} = entity as Record<string, unknown>;
		return rest;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType: "media-publishing",
			objectId,
			module: "media-publishing",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
