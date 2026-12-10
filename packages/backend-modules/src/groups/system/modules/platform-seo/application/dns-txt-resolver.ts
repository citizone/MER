import { resolveTxt } from "node:dns/promises";

/**
 * DNS TXT lookup seam for domain-ownership verification.
 *
 * Production resolves real TXT records through the system resolver
 * (`node:dns/promises`). Tests inject a fake resolver so verification
 * is exercised without network access. The shape mirrors
 * `dns.resolveTxt`: one entry per TXT record, each entry holding the
 * record's character-string chunks (long values are split by DNS).
 */
export type DnsTxtResolver = (hostname: string) => Promise<string[][]>;

/** Default resolver: real DNS TXT lookup via the OS resolver. */
export const defaultDnsTxtResolver: DnsTxtResolver = async (hostname) =>
	resolveTxt(hostname);
