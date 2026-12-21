import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { landingText } from "../../apps/web/components/landing/locales";
import {
	submissionErrorMessage,
	submitMerSubmission,
	type SubmissionFailure,
} from "../../apps/web/components/site/submissions";

/**
 * Public form failure surfacing: the submissions client must parse
 * the backend error envelope { error: { code, message, details } }
 * (retryAfterSeconds on 429) so ContactForm/Booking can show a
 * specific bilingual message instead of one generic failure. Also
 * pins the compose trust-proxy default: without it every visitor
 * shares the nginx IP and the per-IP form rate limit blocks real
 * customers collectively.
 */

function fakeFetch(
	status: number,
	body: unknown,
	headers: Record<string, string> = {},
): typeof fetch {
	return async () =>
		new Response(JSON.stringify(body), {
			status,
			headers: { "content-type": "application/json", ...headers },
		});
}

const input = { kind: "contact" as const, name: "Nguyen Van A", phone: "0901234567" };

test("429 envelope: code + retryAfterSeconds parsed from details", async () => {
	const result = await submitMerSubmission(input, {
		fetchImpl: fakeFetch(429, {
			error: {
				code: "RATE_LIMITED",
				message: "Too many submissions; please wait before sending again",
				requestId: "req-1",
				details: { retryAfterSeconds: 421 },
			},
		}),
	});
	assert.equal(result.ok, false);
	const failure = result as SubmissionFailure;
	assert.equal(failure.httpStatus, 429);
	assert.equal(failure.code, "RATE_LIMITED");
	assert.equal(failure.retryAfterSeconds, 421);
});

test("429 without details falls back to the Retry-After header", async () => {
	const result = await submitMerSubmission(input, {
		fetchImpl: fakeFetch(
			429,
			{ error: { code: "RATE_LIMITED", message: "slow down" } },
			{ "retry-after": "90" },
		),
	});
	assert.equal(result.ok, false);
	assert.equal((result as SubmissionFailure).retryAfterSeconds, 90);
});

test("400 validation envelope: code parsed, no retryAfter invented", async () => {
	const result = await submitMerSubmission(input, {
		fetchImpl: fakeFetch(400, {
			error: {
				code: "VALIDATION_FAILED",
				message: "phone is invalid",
				details: { fields: [{ field: "phone", code: "INVALID" }] },
			},
		}),
	});
	assert.equal(result.ok, false);
	const failure = result as SubmissionFailure;
	assert.equal(failure.code, "VALIDATION_FAILED");
	assert.equal(failure.retryAfterSeconds, undefined);
});

test("network failure stays network (no httpStatus/code)", async () => {
	const result = await submitMerSubmission(input, {
		fetchImpl: async () => {
			throw new TypeError("fetch failed");
		},
	});
	assert.equal(result.ok, false);
	const failure = result as SubmissionFailure;
	assert.equal(failure.error, "network");
	assert.equal(failure.httpStatus, undefined);
});

test("submissionErrorMessage maps each failure class to its locale key", () => {
	const seen: [string, Record<string, unknown> | undefined][] = [];
	const t = (key: string, values?: Record<string, unknown>) => {
		seen.push([key, values]);
		return key;
	};
	const base: SubmissionFailure = { ok: false, error: "http", message: "x" };
	// 429 with wait: minutes rounded up (421s -> 8 minutes).
	assert.equal(
		submissionErrorMessage(
			{ ...base, httpStatus: 429, code: "RATE_LIMITED", retryAfterSeconds: 421 },
			t,
			"fallback",
		),
		"mer.landing.submitErrorRateLimitedWait",
	);
	assert.deepEqual(seen.at(-1)?.[1], { v0: 8 });
	assert.equal(
		submissionErrorMessage({ ...base, httpStatus: 429 }, t, "fallback"),
		"mer.landing.submitErrorRateLimited",
	);
	assert.equal(
		submissionErrorMessage({ ...base, httpStatus: 400 }, t, "fallback"),
		"mer.landing.submitErrorInvalid",
	);
	assert.equal(
		submissionErrorMessage({ ...base, httpStatus: 503 }, t, "fallback"),
		"mer.landing.submitErrorServer",
	);
	assert.equal(
		submissionErrorMessage(
			{ ok: false, error: "network", message: "x" },
			t,
			"fallback",
		),
		"mer.landing.submitErrorNetwork",
	);
	assert.equal(
		submissionErrorMessage(
			{ ok: false, error: "timeout", message: "x" },
			t,
			"fallback",
		),
		"mer.landing.submitErrorTimeout",
	);
	// Unknown class keeps the form's generic copy.
	assert.equal(
		submissionErrorMessage({ ...base, httpStatus: 404 }, t, "fallback"),
		"fallback",
	);
});

test("submit error copy exists in both vi and en", () => {
	const keys = [
		"mer.landing.submitErrorRateLimited",
		"mer.landing.submitErrorRateLimitedWait",
		"mer.landing.submitErrorInvalid",
		"mer.landing.submitErrorNetwork",
		"mer.landing.submitErrorTimeout",
		"mer.landing.submitErrorServer",
	] as const;
	for (const key of keys) {
		assert.ok(landingText.vi[key]?.length > 0, `vi ${key}`);
		assert.ok(landingText.en[key]?.length > 0, `en ${key}`);
	}
	assert.ok(landingText.vi["mer.landing.submitErrorRateLimitedWait"].includes("{{v0}}"));
	assert.ok(landingText.en["mer.landing.submitErrorRateLimitedWait"].includes("{{v0}}"));
});

test("compose defaults API_TRUST_PROXY=true (base + prod overlay)", () => {
	for (const file of ["compose.yaml", "compose.prod.yaml"]) {
		const compose = readFileSync(file, "utf8");
		assert.ok(
			compose.includes("API_TRUST_PROXY: ${API_TRUST_PROXY:-true}"),
			`${file} must pass API_TRUST_PROXY with a true default`,
		);
	}
});
