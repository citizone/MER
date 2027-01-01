import {
	ApiError,
	DevConsoleDatabase,
	clearRequestTraces,
	listRequestTraces,
	normalizeSearchText,
	requestTraceInsights,
	requestTraceTotalSeen,
	routeRegistry,
} from "@mer/backend-platform";
import type { RegisteredRoute } from "@mer/backend-platform";

/**
 * Dev Console (platform operator surface): one server screen for the
 * backend developer — server status, the full REST route inventory
 * to test against, and the live request tail showing traffic passing
 * through the API. Read-mostly; the only write is clearing the
 * in-process trace buffer. Durable history stays in audit-activity.
 */

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const STATUS_CLASSES = ["2xx", "3xx", "4xx", "5xx"] as const;

let cachedRoutes: RegisteredRoute[] | null = null;

function routes(): RegisteredRoute[] {
	if (!cachedRoutes) cachedRoutes = routeRegistry(process.cwd());
	return cachedRoutes;
}

export class DevConsoleService {
	constructor(private readonly database: DevConsoleDatabase = new DevConsoleDatabase()) {}

	async getStatus() {
		const all = routes();
		const memory = process.memoryUsage();
		return {
			status: "ok",
			environment: process.env.NODE_ENV ?? "development",
			nodeVersion: process.version,
			uptimeSeconds: Math.round(process.uptime()),
			startedAt: Date.now() - Math.round(process.uptime() * 1000),
			memoryMb: {
				rss: Math.round(memory.rss / 1_048_576),
				heapUsed: Math.round(memory.heapUsed / 1_048_576),
				heapTotal: Math.round(memory.heapTotal / 1_048_576),
			},
			routeCount: all.length,
			moduleCount: new Set(all.map((route) => route.module)).size,
			requestsSeen: requestTraceTotalSeen(),
			openApiPath: "/api/v1/platform/dev-console/routes",
			healthPath: "/api/v1/health",
			streamPath: "/api/v1/platform/dev-console/stream",
			database: await this.database.status(),
		};
	}

	listModules() {
		const counts = new Map<string, number>();
		for (const route of routes()) {
			counts.set(route.module, (counts.get(route.module) ?? 0) + 1);
		}
		return [...counts.entries()]
			.map(([module, routeCount]) => ({ module, routeCount }))
			.sort((a, b) => a.module.localeCompare(b.module));
	}

	listRoutes(input: {
		search?: string;
		method?: string;
		module?: string;
		page?: string;
		pageSize?: string;
	} = {}) {
		const method = assertMethod(input.method);
		const page = assertPositiveInt(input.page, "page", 1, 10_000);
		const pageSize = assertPositiveInt(input.pageSize, "pageSize", 50, 500);
		const search = input.search
			? normalizeSearchText(input.search)
			: undefined;
		const matched = routes().filter((route) => {
			if (method && route.method !== method) return false;
			if (input.module && route.module !== input.module) return false;
			if (
				search &&
				!normalizeSearchText(
					`${route.method} ${route.path} ${route.module} ${route.permission ?? ""}`,
				).includes(search)
			)
				return false;
			return true;
		});
		const start = (page - 1) * pageSize;
		return {
			items: matched.slice(start, start + pageSize).map((route) => ({
				module: route.module,
				method: route.method,
				path: `/api/v1/${route.path}`,
				permission: route.permission,
				publicRoute: route.publicRoute,
				pathParams: route.declaredPathParams,
				queryParams: route.queryParams,
				hasBody: route.hasBody,
				file: route.file,
			})),
			total: matched.length,
			page,
			pageSize,
			totalPages: Math.max(1, Math.ceil(matched.length / pageSize)),
		};
	}

	listRequests(input: {
		limit?: string;
		method?: string;
		statusClass?: string;
		search?: string;
	} = {}) {
		const method = assertMethod(input.method);
		if (
			input.statusClass &&
			!(STATUS_CLASSES as readonly string[]).includes(input.statusClass)
		) {
			throw new ApiError(
				"INVALID_STATUS_CLASS",
				`statusClass must be one of ${STATUS_CLASSES.join("|")}`,
				400,
			);
		}
		const limit = assertPositiveInt(input.limit, "limit", 100, 500);
		return listRequestTraces({
			limit,
			method,
			statusClass: input.statusClass,
			search: input.search,
		});
	}

	getInsights() {
		return requestTraceInsights();
	}

	exportRequests(format: string) {
		if (format !== "csv" && format !== "json") {
			throw new ApiError("invalid_format", "format must be csv or json", 400);
		}
		const { items } = listRequestTraces({ limit: 500 });
		if (format === "json") return { format, content: JSON.stringify(items) };
		const header = "at,requestId,method,path,module,status,durationMs";
		const rows = items.map((item) =>
			[
				new Date(item.at).toISOString(),
				item.requestId,
				item.method,
				item.path,
				item.module ?? "",
				item.status,
				item.durationMs,
			].join(","),
		);
		return { format, content: [header, ...rows].join("\n") };
	}

	clearRequests() {
		return { cleared: clearRequestTraces() };
	}
}

function assertMethod(value: string | undefined): string | undefined {
	if (value === undefined || value === "") return undefined;
	const method = value.toUpperCase();
	if (!(METHODS as readonly string[]).includes(method)) {
		throw new ApiError(
			"INVALID_METHOD",
			`method must be one of ${METHODS.join("|")}`,
			400,
		);
	}
	return method;
}

function assertPositiveInt(
	value: string | undefined,
	field: string,
	fallback: number,
	max: number,
): number {
	if (value === undefined || value === "") return fallback;
	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
		throw new ApiError(
			"INVALID_PAGINATION",
			`${field} must be an integer 1..${max}`,
			400,
		);
	}
	return parsed;
}
