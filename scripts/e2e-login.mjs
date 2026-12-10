#!/usr/bin/env node
/**
 * MER login E2E evidence (PADM-NC02) — proves the real sign-in chain
 * against a running API: health → verify-credentials → (MFA
 * challenge when enabled) → session creation → an authenticated
 * read → session revocation.
 *
 * Usage (credentials only via environment, never as arguments):
 *   MER_ORG_ID=<uuid> MER_E2E_EMAIL=<email> MER_E2E_PASSWORD=<password> \
 *     node scripts/e2e-login.mjs
 *   API_URL=https://api.mercms.shop/api/v1   (default)
 *   MER_E2E_MFA_CODE=<totp>                  (only when MFA is enabled)
 *
 * Prints one PASS/FAIL line per step and exits non-zero on failure.
 * The password, MFA code and session token are never printed, so the
 * output can be attached to the Notion card as evidence. Run it
 * against production with a dedicated E2E account to close
 * PADM-NC02; against a local API it proves the same chain in CI.
 */
const API_URL = (process.env.API_URL || "https://api.mercms.shop/api/v1").replace(/\/$/, "");
const ORG_ID = process.env.MER_ORG_ID || "";
const EMAIL = process.env.MER_E2E_EMAIL || "";
const PASSWORD = process.env.MER_E2E_PASSWORD || "";
const MFA_CODE = process.env.MER_E2E_MFA_CODE || "";

let failures = 0;
const pass = (label) => console.log(`PASS  ${label}`);
const fail = (label) => {
	failures += 1;
	console.log(`FAIL  ${label}`);
};

async function call(method, path, { body, token } = {}) {
	const response = await fetch(`${API_URL}${path}`, {
		method,
		headers: {
			"content-type": "application/json",
			...(token ? { authorization: `Bearer ${token}` } : {}),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	let data = null;
	try {
		data = await response.json();
	} catch {
		// Non-JSON body: status alone decides the step.
	}
	return { status: response.status, data: data?.data ?? data };
}

async function main() {
	console.log(`MER login E2E against ${API_URL} (org ${ORG_ID || "unset"})`);
	if (!ORG_ID || !EMAIL || !PASSWORD) {
		fail("MER_ORG_ID, MER_E2E_EMAIL and MER_E2E_PASSWORD must be set");
		process.exit(1);
	}

	const health = await call("GET", "/health");
	health.status === 200 && health.data?.status === "ok"
		? pass("api health (200 ok)")
		: fail(`api health (${health.status})`);

	const accounts = `/orgs/${ORG_ID}/user-accounts`;
	const verification = await call("POST", `${accounts}/auth/verify-credentials`, {
		body: { email: EMAIL, password: PASSWORD },
	});
	const account = verification.data?.account;
	if (verification.status !== 200 || !account?.id) {
		fail(`verify-credentials (${verification.status})`);
		process.exit(1);
	}
	pass("verify-credentials (200, account resolved)");

	if (verification.data.mfaRequired) {
		fail("MFA enrolment still pending for this account — enrol first, then re-run");
		process.exit(1);
	}
	if (verification.data.mfaEnabled) {
		if (!MFA_CODE) {
			fail("MFA is enabled but MER_E2E_MFA_CODE is not set");
			process.exit(1);
		}
		const challenge = await call("POST", `${accounts}/${account.id}/mfa/challenge`, {
			body: { code: MFA_CODE },
		});
		const verified =
			challenge.data === true || challenge.data?.verified === true;
		verified
			? pass("mfa challenge (verified)")
			: fail(`mfa challenge (${challenge.status})`);
		if (!verified) process.exit(1);
	}

	const created = await call("POST", `${accounts}/${account.id}/sessions`, {
		body: { deviceLabel: "MER E2E login evidence", trustedDevice: false },
	});
	const token = created.data?.apiToken;
	const sessionId = created.data?.id;
	if (created.status >= 300 || !token || !sessionId) {
		fail(`session creation (${created.status})`);
		process.exit(1);
	}
	pass("session creation (bridged API token issued)");

	const progress = await call("GET", `/orgs/${ORG_ID}/onboarding/progress`, {
		token,
	});
	progress.status === 200
		? pass("authenticated read with session token (onboarding progress 200)")
		: fail(`authenticated read (${progress.status})`);

	const revoked = await call(
		"DELETE",
		`${accounts}/${account.id}/sessions/${sessionId}`,
		{ token },
	);
	revoked.status < 300
		? pass("session revocation (cleanup)")
		: fail(`session revocation (${revoked.status})`);

	if (failures > 0) {
		console.log(`LOGIN E2E FAILED: ${failures} check(s) failed.`);
		process.exit(1);
	}
	console.log("LOGIN E2E PASSED.");
}

main().catch((error) => {
	fail(`unexpected error: ${error instanceof Error ? error.message : String(error)}`);
	process.exit(1);
});
