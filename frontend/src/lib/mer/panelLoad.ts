// Panel-isolated loading for admin detail/edit pages.
//
// A detail page has one primary record and several related panels
// (taxonomy, inventory, orders, reviews, audit...). Loading them with
// Promise.all means one related module returning 5xx/timeout rejects
// the whole page and renders a global "server error" banner even
// though the record itself loaded and can be edited/saved. Every
// related load therefore settles independently: successes apply,
// failures are recorded against their own panel key only.

export interface PanelLoadJob {
  key: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  load: () => Promise<any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  apply: (value: any) => void;
}

export interface PanelLoadResult {
  /** Panel key -> raw error, only for panels that failed. */
  errors: Record<string, unknown>;
  succeeded: string[];
  failed: string[];
}

/**
 * Run related-panel loads concurrently, isolating failures per panel.
 * Never rejects: the caller decides which failures are primary.
 */
export async function settlePanelLoads(
  jobs: readonly PanelLoadJob[]
): Promise<PanelLoadResult> {
  const errors: Record<string, unknown> = {};
  const succeeded: string[] = [];
  const failed: string[] = [];
  await Promise.all(
    jobs.map(async job => {
      try {
        job.apply(await job.load());
        succeeded.push(job.key);
      } catch (error) {
        errors[job.key] = error;
        failed.push(job.key);
      }
    })
  );
  return { errors, succeeded, failed };
}

/** Map raw panel errors to user-facing text, keyed by panel. */
export function panelErrorTexts(
  errors: Record<string, unknown>,
  toText: (error: unknown) => string
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(errors).map(([key, error]) => [key, toText(error)])
  );
}

/**
 * Merge one settle round into the panel-error map: panels attempted
 * in this round that succeeded have their stale error cleared (a
 * successful retry must not leave the old warning on screen), panels
 * that failed get their fresh error text, and panels not attempted
 * keep whatever they had.
 */
export function mergePanelErrorTexts(
  previous: Record<string, string>,
  attemptedKeys: readonly string[],
  result: PanelLoadResult,
  toText: (error: unknown) => string
): Record<string, string> {
  const next = { ...previous };
  for (const key of attemptedKeys) {
    if (key in result.errors) {
      next[key] = toText(result.errors[key]);
    } else {
      delete next[key];
    }
  }
  return next;
}

/** Set (or clear, with null) one panel's error text immutably. */
export function withPanelError(
  previous: Record<string, string>,
  key: string,
  message: string | null
): Record<string, string> {
  if (message === null) {
    if (!(key in previous)) return previous;
    const next = { ...previous };
    delete next[key];
    return next;
  }
  if (previous[key] === message) return previous;
  return { ...previous, [key]: message };
}
