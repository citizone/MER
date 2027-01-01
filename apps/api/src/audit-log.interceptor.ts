import {
	CallHandler,
	ExecutionContext,
	Inject,
	Injectable,
	NestInterceptor,
	Optional,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
	AuditStore,
	getAuditContext,
	isClientAuditSource,
	runWithAuditContext,
} from "@mer/backend-platform";
import type { AuditContext, AuditSource } from "@mer/backend-platform";
import { Observable, catchError, tap, throwError } from "rxjs";
import { clientIp, resolveHttpHardeningConfig } from "./http-hardening";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const REQUEST_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/;
const UUID_PATTERN =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Cap for the after-snapshot stored on a generic log entry. */
const MAX_AFTER_BYTES = 32_768;

interface AuditRequest {
	method?: string;
	url?: string;
	originalUrl?: string;
	params?: Record<string, string | undefined>;
	query?: Record<string, unknown>;
	body?: unknown;
	headers: Record<string, string | string[] | undefined>;
	ip?: string;
	socket?: { remoteAddress?: string };
}

interface AuditResponse {
	statusCode?: number;
	setHeader?: (name: string, value: string) => void;
}

function headerValue(request: AuditRequest, name: string): string | undefined {
	const value = request.headers[name];
	if (typeof value === "string" && value.length > 0) return value;
	if (Array.isArray(value) && typeof value[0] === "string") return value[0];
	return undefined;
}

function plainObject(value: unknown): Record<string, unknown> | undefined {
	return value !== null && typeof value === "object" && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

function stringField(
	record: Record<string, unknown> | undefined,
	keys: string[],
): string | undefined {
	if (!record) return undefined;
	for (const key of keys) {
		const value = record[key];
		if (typeof value === "string" && value.trim().length > 0)
			return value.trim();
		if (typeof value === "number" && Number.isFinite(value))
			return String(value);
	}
	return undefined;
}

/** Path segments with version prefix and tenant scope stripped. */
export function auditRouteSegments(path: string): string[] {
	const segments = path
		.split("?")[0]!
		.split("/")
		.map((segment) => {
			try {
				return decodeURIComponent(segment);
			} catch {
				return segment;
			}
		})
		.filter((segment) => segment.length > 0);
	// /v1/orgs/:orgId/<module>/... -> [<module>, ...]
	const orgsIndex = segments.indexOf("orgs");
	if (orgsIndex >= 0) return segments.slice(orgsIndex + 2);
	if (segments[0] === "v1" || segments[0] === "api") return segments.slice(1);
	return segments;
}

function isIdSegment(segment: string, paramValues?: Set<string>): boolean {
	return (
		UUID_PATTERN.test(segment) ||
		/^\d+$/.test(segment) ||
		/^[A-Za-z]{2,}-?\d+$/.test(segment) ||
		/-\d+$/.test(segment) ||
		(paramValues?.has(segment) ?? false)
	);
}

function sanitizeActionSegment(segment: string): string {
	return segment
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 64);
}

export interface DerivedAuditRoute {
	module: string;
	resource: string;
	verb: string;
	action: string;
	objectType: string;
	pathObjectId?: string;
}

/**
 * Derives module/resource/action from the route:
 * POST   /orgs/:id/catalog/products            -> catalog.products.create
 * PATCH  /orgs/:id/catalog/products/:id        -> catalog.products.update
 * DELETE /orgs/:id/catalog/products/:id        -> catalog.products.delete
 * POST   /orgs/:id/catalog/products/:id/approve-> catalog.products.approve
 */
export function deriveAuditRoute(
	path: string,
	method: string,
	params?: Record<string, string | undefined>,
): DerivedAuditRoute {
	const paramValues = new Set(
		Object.entries(params ?? {})
			.filter(
				([key, value]) => key !== "orgId" && typeof value === "string",
			)
			.map(([, value]) => value as string),
	);
	const segments = auditRouteSegments(path);
	const module =
		sanitizeActionSegment(segments[0] ?? "platform") || "platform";
	const rest = segments.slice(1);
	const resourceSegment = rest.find(
		(segment) => !isIdSegment(segment, paramValues),
	);
	const resource = resourceSegment
		? sanitizeActionSegment(resourceSegment)
		: module;
	const idSegments = rest.filter((segment) =>
		isIdSegment(segment, paramValues),
	);
	// Trailing non-id segment beyond the resource is the action verb
	// (approve, cancel, export.csv, ...), unless it IS the resource.
	let verb: string | undefined;
	const last = segments[segments.length - 1];
	if (
		last &&
		last !== segments[0] &&
		!isIdSegment(last, paramValues) &&
		sanitizeActionSegment(last) !== resource &&
		segments.length > 2
	) {
		verb = sanitizeActionSegment(last.replace(/\.(csv|xlsx|json)$/i, ""));
	}
	if (!verb) {
		verb =
			method === "POST"
				? "create"
				: method === "DELETE"
					? "delete"
					: "update";
	}
	const action =
		resource === module
			? `${module}.${verb}`
			: `${module}.${resource}.${verb}`;
	return {
		module,
		resource,
		verb,
		action,
		objectType: resource,
		pathObjectId: idSegments[idSegments.length - 1],
	};
}

function inferSource(
	request: AuditRequest,
	path: string,
	permissions: string[],
): AuditSource {
	// Only client-declarable sources are honoured from the header:
	// system/seed/job are reserved for in-process callers, so a
	// request claiming them falls through to route inference.
	const declared = headerValue(request, "x-mer-source")?.toLowerCase();
	if (isClientAuditSource(declared)) return declared;
	const segments = auditRouteSegments(path);
	if (
		segments.some(
			(segment) => segment === "pos" || segment.startsWith("pos-"),
		)
	)
		return "pos";
	if (
		segments.some((segment) =>
			["storefront", "public", "shop"].includes(segment),
		)
	)
		return "storefront";
	// Authenticated session with stamped permissions = admin surface;
	// anything else (guest/public/legacy API session) is plain api.
	return permissions.length > 0 ? "admin" : "api";
}

/**
 * Client IP for the audit context, resolved exactly like the rate
 * limiter: only when API_TRUST_PROXY is on is X-Forwarded-For read
 * (last entry — the client our nginx appended, never the leftmost
 * client-claimed one); otherwise req.ip / socket address. Reading
 * socket.remoteAddress first recorded the nginx proxy IP in
 * production, and the raw XFF fallback was spoofable.
 */
export function auditClientIp(request: AuditRequest): string | undefined {
	const ip = clientIp(request, resolveHttpHardeningConfig());
	return ip === "unknown" ? undefined : ip.slice(0, 64);
}

const BRANCH_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/**
 * Resolves the branch an audit event is scoped to. The declared
 * branch (x-branch-id header / body field) is client input, so when
 * the actor has an assigned branch scope it is honoured only inside
 * that scope; with no declaration, a single assigned branch is the
 * actor's branch. Unscoped actors keep the declared branch after a
 * shape check. Anything else records no branch rather than a forged
 * or malformed one.
 */
export function resolveAuditBranch(
	declared: string | undefined,
	assignedBranchIds: readonly string[] | undefined,
): string | undefined {
	const candidate = declared?.trim();
	const assigned = (assignedBranchIds ?? []).filter((branchId) =>
		BRANCH_ID_PATTERN.test(branchId),
	);
	if (assigned.length > 0) {
		if (candidate && assigned.includes(candidate)) return candidate;
		return assigned.length === 1 ? assigned[0] : undefined;
	}
	return candidate && BRANCH_ID_PATTERN.test(candidate)
		? candidate
		: undefined;
}

function splitHeaderList(value: string | undefined): string[] {
	return (value ?? "")
		.split(",")
		.map((entry) => entry.trim())
		.filter((entry) => entry.length > 0);
}

/** Guard stamps the display name URI-encoded (diacritics-safe). */
function decodeActorName(value: string | undefined): string | undefined {
	if (!value) return undefined;
	try {
		const decoded = decodeURIComponent(value).trim().slice(0, 200);
		return decoded.length > 0 ? decoded : undefined;
	} catch {
		return undefined;
	}
}

function boundedAfter(
	value: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
	if (!value) return undefined;
	try {
		const serialized = JSON.stringify(value);
		if (serialized.length <= MAX_AFTER_BYTES) return value;
		return {
			truncated: true,
			keys: Object.keys(value).slice(0, 100),
			bytes: serialized.length,
		};
	} catch {
		return { truncated: true, keys: Object.keys(value).slice(0, 100) };
	}
}

function errorStatus(error: unknown): number {
	const candidate = error as {
		status?: unknown;
		getStatus?: () => unknown;
		response?: { statusCode?: unknown };
	};
	if (typeof candidate?.status === "number") return candidate.status;
	if (typeof candidate?.getStatus === "function") {
		const status = candidate.getStatus();
		if (typeof status === "number") return status;
	}
	if (typeof candidate?.response?.statusCode === "number")
		return candidate.response.statusCode;
	return 500;
}

function errorCode(error: unknown): string | undefined {
	const candidate = error as {
		code?: unknown;
		response?: { code?: unknown; error?: unknown };
	};
	if (typeof candidate?.code === "string")
		return candidate.code.slice(0, 128);
	if (typeof candidate?.response?.code === "string")
		return candidate.response.code.slice(0, 128);
	return undefined;
}

/**
 * Global audit interceptor.
 *
 * Every request runs inside an ambient audit context (actor from the
 * session-guard-stamped x-actor-id, permissions, proxy-aware client
 * IP, truncated user-agent, client-declarable x-mer-source, request
 * id, branch), so service level AuditStore.append calls inherit that
 * context automatically.
 *
 * Mutations (POST/PUT/PATCH/DELETE) that the service did not already
 * log get one generic entry derived from the route + response; failed
 * mutations get a denied/error entry without body values. Reads of the
 * audit trail itself (list / detail / record history / alerts /
 * anomalies / options / retention / timeline / export) get one
 * audit.view / audit.export entry per request.
 *
 * Generic-append failures are swallowed: auditing must never fail or
 * materially slow the business request.
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
	constructor(
		@Optional()
		@Inject(AuditStore)
		private readonly store?: AuditStore,
	) {}

	intercept(
		context: ExecutionContext,
		next: CallHandler,
	): Observable<unknown> {
		const http = context.switchToHttp();
		const request = http.getRequest<AuditRequest>();
		const response = http.getResponse<AuditResponse>();
		const method = (request.method ?? "GET").toUpperCase();
		const path = (request.originalUrl ?? request.url ?? "/").split("?")[0]!;
		const body = plainObject(request.body);
		const permissions = splitHeaderList(
			headerValue(request, "x-actor-permissions"),
		);
		const actorRoles = splitHeaderList(
			headerValue(request, "x-actor-roles"),
		);
		const declaredRequestId = headerValue(request, "x-request-id");
		const requestId =
			declaredRequestId && REQUEST_ID_PATTERN.test(declaredRequestId)
				? declaredRequestId
				: randomUUID();
		try {
			response.setHeader?.("x-request-id", requestId);
		} catch {
			// Headers may already be sent; correlation is best-effort.
		}
		const tenantId = this.tenantIdOf(request, body);
		const auditContext: AuditContext = {
			tenantId,
			actorId: headerValue(request, "x-actor-id") ?? "unknown",
			// Guard-stamped from the actor identity registry; the
			// guard strips any client-supplied copies first.
			actorName: decodeActorName(headerValue(request, "x-actor-name")),
			actorRoles: actorRoles.length > 0 ? actorRoles : undefined,
			actorPermissions: permissions.length > 0 ? permissions : undefined,
			branchId: resolveAuditBranch(
				headerValue(request, "x-branch-id") ??
					stringField(body, ["branchId", "branch_id"]),
				splitHeaderList(headerValue(request, "x-actor-branch-ids")),
			),
			source: inferSource(request, path, permissions),
			ip: auditClientIp(request),
			userAgent: headerValue(request, "user-agent")?.slice(0, 256),
			requestId,
			appendedCount: 0,
		};
		const isMutation = MUTATION_METHODS.has(method);
		const auditRead =
			method === "GET" ? this.auditReadKind(path) : undefined;
		const startedAt = Date.now();

		const buildPipeline = () =>
			next.handle().pipe(
				tap((result: unknown) => {
					try {
						if (!this.store) return;
						if (isMutation) {
							if (this.appendedInRequest(auditContext) > 0)
								return;
							this.appendGenericSuccess({
								request,
								response,
								method,
								path,
								body,
								tenantId,
								auditContext,
								result,
								durationMs: Date.now() - startedAt,
							});
						} else if (auditRead) {
							if (this.appendedInRequest(auditContext) > 0)
								return;
							this.appendAuditRead({
								request,
								path,
								tenantId,
								auditContext,
								kind: auditRead,
							});
						}
					} catch {
						// Generic audit append must never fail the request.
					}
				}),
				catchError((error: unknown) => {
					try {
						if (
							this.store &&
							isMutation &&
							this.appendedInRequest(auditContext) === 0
						) {
							this.appendGenericError({
								request,
								method,
								path,
								body,
								tenantId,
								auditContext,
								error,
								durationMs: Date.now() - startedAt,
							});
						}
					} catch {
						// Swallowed for the same reason as above.
					}
					return throwError(() => error);
				}),
			);
		// Build + subscribe inside the ambient context so the
		// handler's async chain (and its AuditStore.append calls)
		// inherits it, whether Nest invokes the handler eagerly or
		// on subscription.
		return new Observable((subscriber) =>
			runWithAuditContext(auditContext, () =>
				buildPipeline().subscribe(subscriber),
			),
		);
	}

	private appendedInRequest(auditContext: AuditContext): number {
		return Math.max(
			auditContext.appendedCount,
			getAuditContext()?.appendedCount ?? 0,
		);
	}

	private tenantIdOf(
		request: AuditRequest,
		body: Record<string, unknown> | undefined,
	): string {
		const fromParams = request.params?.orgId;
		if (typeof fromParams === "string" && fromParams.length > 0)
			return fromParams.toLowerCase();
		const fromBody = stringField(body, [
			"orgId",
			"organizationId",
			"tenantId",
		]);
		if (fromBody && fromBody.length <= 128) return fromBody.toLowerCase();
		return "platform";
	}

	/** audit.view / audit.export classification for trail reads. */
	private auditReadKind(path: string): "view" | "export" | undefined {
		const segments = auditRouteSegments(path);
		const auditIndex = segments.indexOf("audit-logs");
		if (auditIndex < 0) return undefined;
		const rest = segments.slice(auditIndex + 1);
		if (rest.length === 0) return "view"; // list
		if (rest[0] === "export.csv" || rest[0] === "export.xlsx")
			return "export";
		if (rest.length === 1 && UUID_PATTERN.test(rest[0]!)) return "view";
		if (rest[0] === "records" && rest[rest.length - 1] === "history")
			return "view";
		// Sensitive aggregate reads of the trail itself: alerts and
		// their feed, detected anomalies, filter options (actor list),
		// retention stats and one user's behaviour timeline.
		if (
			rest[0] === "alerts" ||
			rest[0] === "anomalies" ||
			rest[0] === "options" ||
			rest[0] === "retention" ||
			rest[0] === "timeline"
		)
			return "view";
		return undefined;
	}

	private appendGenericSuccess(input: {
		request: AuditRequest;
		response: AuditResponse;
		method: string;
		path: string;
		body?: Record<string, unknown>;
		tenantId: string;
		auditContext: AuditContext;
		result: unknown;
		durationMs: number;
	}): void {
		const route = deriveAuditRoute(
			input.path,
			input.method,
			input.request.params,
		);
		const data =
			plainObject(plainObject(input.result)?.data) ??
			plainObject(input.result);
		const objectId =
			stringField(data, ["id", "idd4", "uuid", "code", "slug"]) ??
			route.pathObjectId ??
			stringField(input.body, ["id", "idd4"]) ??
			"unknown";
		this.store!.append({
			tenantId: input.tenantId,
			actorId: input.auditContext.actorId ?? "unknown",
			action: route.action,
			module: route.module,
			objectType: route.objectType,
			objectId,
			objectName:
				stringField(data, ["name", "title", "label"]) ??
				stringField(input.body, ["name", "title", "label"]),
			result: "allowed",
			after: boundedAfter(data ?? input.body),
			metadata: {
				generic: true,
				method: input.method,
				path: input.path,
				status:
					input.response.statusCode ??
					(input.method === "POST" ? 201 : 200),
				durationMs: input.durationMs,
				intendedFields: input.body
					? Object.keys(input.body).slice(0, 100)
					: [],
			},
		});
	}

	private appendGenericError(input: {
		request: AuditRequest;
		method: string;
		path: string;
		body?: Record<string, unknown>;
		tenantId: string;
		auditContext: AuditContext;
		error: unknown;
		durationMs: number;
	}): void {
		const route = deriveAuditRoute(
			input.path,
			input.method,
			input.request.params,
		);
		const status = errorStatus(input.error);
		this.store!.append({
			tenantId: input.tenantId,
			actorId: input.auditContext.actorId ?? "unknown",
			action: route.action,
			module: route.module,
			objectType: route.objectType,
			objectId: route.pathObjectId ?? "unknown",
			// 403 is a refusal; other failures are errors, not denials.
			result: status === 403 ? "denied" : undefined,
			metadata: {
				generic: true,
				outcome: status === 403 ? "denied" : "error",
				method: input.method,
				path: input.path,
				status,
				errorCode: errorCode(input.error),
				durationMs: input.durationMs,
				// Field names only — never body values on a failure.
				intendedFields: input.body
					? Object.keys(input.body).slice(0, 100)
					: [],
			},
		});
	}

	private appendAuditRead(input: {
		request: AuditRequest;
		path: string;
		tenantId: string;
		auditContext: AuditContext;
		kind: "view" | "export";
	}): void {
		const segments = auditRouteSegments(input.path);
		const rest = segments.slice(segments.indexOf("audit-logs") + 1);
		const query = input.request.query ?? {};
		const filterSummary: Record<string, unknown> = {};
		for (const key of [
			"actorId",
			"action",
			"module",
			"source",
			"result",
			"objectType",
			"objectId",
			"from",
			"to",
			"page",
			"pageSize",
		]) {
			const value = query[key];
			if (typeof value === "string" && value.length > 0)
				filterSummary[key] = value.slice(0, 128);
		}
		if (typeof query.q === "string" && query.q.length > 0)
			filterSummary.q = query.q.slice(0, 128);
		const isRecordHistory = rest[0] === "records";
		this.store!.append({
			tenantId: input.tenantId,
			actorId: input.auditContext.actorId ?? "unknown",
			action: input.kind === "export" ? "audit.export" : "audit.view",
			module: "audit-activity",
			objectType: isRecordHistory
				? (rest[1] ?? "audit-log")
				: "audit-log",
			objectId: isRecordHistory
				? (rest[2] ?? "history")
				: rest.length === 1 && UUID_PATTERN.test(rest[0]!)
					? rest[0]!
					: rest[0] === "timeline"
						? (rest[1] ?? "timeline")
						: rest.length > 0 && input.kind === "view"
							? rest.join("-").slice(0, 128)
							: input.kind,
			result: "allowed",
			metadata: {
				generic: true,
				method: "GET",
				path: input.path,
				view: rest[0] ?? "list",
				filter: filterSummary,
			},
		});
	}
}
