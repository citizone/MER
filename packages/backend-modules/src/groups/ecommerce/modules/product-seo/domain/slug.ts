/**
 * Vietnamese-aware slug engine (SEO-04) plus the 301 redirect registry.
 *
 * slugify strips Vietnamese diacritics (ă/â/đ/ê/ô/ơ/ư and all tone marks)
 * via NFD decomposition — `đ` is mapped by hand because it does not
 * decompose — then lowercases, maps every run of non [a-z0-9] characters
 * to a single dash and trims edge dashes.
 */
export function slugifyVietnamese(input: string): string {
    const slug = input
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .replace(/-{2,}/g, "-");
    return slug;
}

/**
 * Returns `base` when free, otherwise `base-2`, `base-3`, ... The caller
 * supplies the existence check so uniqueness is scoped (per tenant and
 * per entity type) by the store behind it.
 */
export function ensureUniqueSlug(
    base: string,
    exists: (slug: string) => boolean,
): string {
    const root = base || "item";
    if (!exists(root)) return root;
    for (let suffix = 2; ; suffix += 1) {
        const candidate = `${root}-${suffix}`;
        if (!exists(candidate)) return candidate;
    }
}

export interface RedirectEntry {
    from: string;
    to: string;
}

/**
 * 301 redirect registry (SEO-04). Invariants:
 * - A redirect always points straight at the final destination:
 *   registering `new -> newest` rewrites every older `old -> new` entry
 *   to `old -> newest`, so resolution never needs more than one hop.
 * - Loops are rejected at registration time.
 */
export class RedirectRegistry {
    private readonly byTenant = new Map<string, Map<string, string>>();

    private tenantMap(tenantId: string): Map<string, string> {
        let map = this.byTenant.get(tenantId);
        if (!map) {
            map = new Map<string, string>();
            this.byTenant.set(tenantId, map);
        }
        return map;
    }

    register(tenantId: string, from: string, to: string): RedirectEntry {
        if (from === to)
            throw new RangeError(`Redirect loop: ${from} -> ${to}`);
        const map = this.tenantMap(tenantId);
        const finalTo = this.resolveFinal(tenantId, to);
        if (finalTo === from)
            throw new RangeError(`Redirect loop: ${from} -> ${to}`);
        map.set(from, finalTo);
        // Flatten: anything that pointed at `from` now points at the final
        // destination, keeping resolution at exactly one hop.
        for (const [source, target] of map) {
            if (target === from && source !== from) {
                if (source === finalTo) map.delete(source);
                else map.set(source, finalTo);
            }
        }
        return { from, to: finalTo };
    }

    /** Single-hop resolution: the stored target is always the final one. */
    resolve(tenantId: string, from: string): string | undefined {
        return this.byTenant.get(tenantId)?.get(from);
    }

    /** Follows a chain defensively (used when registering and in audits). */
    resolveFinal(tenantId: string, from: string): string {
        const map = this.byTenant.get(tenantId);
        if (!map) return from;
        const visited = new Set<string>();
        let current = from;
        while (map.has(current)) {
            if (visited.has(current))
                throw new RangeError(`Redirect loop detected at ${current}`);
            visited.add(current);
            current = map.get(current) as string;
        }
        return current;
    }

    entries(tenantId: string): RedirectEntry[] {
        const map = this.byTenant.get(tenantId);
        if (!map) return [];
        return [...map.entries()].map(([from, to]) => ({ from, to }));
    }
}
