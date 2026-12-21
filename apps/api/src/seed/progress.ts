/**
 * Seed progress logging shared by the seeders.
 *
 * A large-profile seed runs for minutes with no output, so an operator
 * on the VPS cannot tell a slow phase from a hung one. SeedProgress
 * prints one stdout line per phase/module as it completes:
 *
 *   [seed] extended start profile=large
 *   [seed] extended #1 catalog-inventory created=0 skipped=1 elapsed=0.0s (+0.0s)
 *   [seed] extended #2 pos-sales created=1 skipped=0 elapsed=0.1s (+0.1s)
 *   [seed] extended done sections=53 errors=0 elapsed=42.3s
 *
 * Counts come from the caller's own tallies (created/skipped/error
 * when present). Set MER_SEED_PROGRESS=0 to silence (tests, pipes).
 * Never log record contents, tokens or credentials here — module
 * names and counts only.
 */

export interface SeedProgressOptions {
	/** Phase namespace printed after "[seed]", e.g. "extended". */
	label?: string;
	/** Defaults to MER_SEED_PROGRESS !== "0". */
	enabled?: boolean;
	/** Defaults to console.log (stdout). Injectable for tests. */
	log?: (line: string) => void;
	/** Defaults to Date.now. Injectable for tests. */
	now?: () => number;
}

function formatSeconds(ms: number): string {
	return `${(ms / 1000).toFixed(1)}s`;
}

function formatCounts(counts?: Record<string, number>): string {
	if (!counts) return "";
	const parts: string[] = [];
	for (const key of ["created", "skipped", "error"] as const) {
		if (counts[key] !== undefined) parts.push(`${key}=${counts[key]}`);
	}
	return parts.length > 0 ? ` ${parts.join(" ")}` : "";
}

export class SeedProgress {
	private readonly label: string;
	private readonly enabled: boolean;
	private readonly log: (line: string) => void;
	private readonly now: () => number;
	private readonly startedAt: number;
	private lastPhaseAt: number;
	private phases = 0;

	constructor(options: SeedProgressOptions = {}) {
		this.label = options.label ?? "seed";
		this.enabled = options.enabled ?? process.env.MER_SEED_PROGRESS !== "0";
		this.log = options.log ?? ((line) => console.log(line));
		this.now = options.now ?? Date.now;
		this.startedAt = this.now();
		this.lastPhaseAt = this.startedAt;
	}

	/** Milliseconds since construction (for callers timing a phase). */
	elapsedMs(): number {
		return this.now() - this.startedAt;
	}

	start(detail?: string): void {
		if (!this.enabled) return;
		this.log(`[seed] ${this.label} start${detail ? ` ${detail}` : ""}`);
	}

	/** Log one completed module/phase with its counts and timings. */
	phase(name: string, counts?: Record<string, number>): void {
		this.phases += 1;
		const at = this.now();
		const phaseMs = at - this.lastPhaseAt;
		this.lastPhaseAt = at;
		if (!this.enabled) return;
		this.log(
			`[seed] ${this.label} #${this.phases} ${name}${formatCounts(counts)} ` +
				`elapsed=${formatSeconds(at - this.startedAt)} (+${formatSeconds(phaseMs)})`,
		);
	}

	done(detail?: string): void {
		if (!this.enabled) return;
		this.log(
			`[seed] ${this.label} done sections=${this.phases}` +
				`${detail ? ` ${detail}` : ""} elapsed=${formatSeconds(this.elapsedMs())}`,
		);
	}
}
