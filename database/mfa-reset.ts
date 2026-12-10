import { runMfaResetMain } from "../apps/api/src/operator/mfa-reset";

/**
 * Operator MFA recovery entry point: `pnpm mfa:reset`.
 * Disables MFA for MER_MFA_RESET_EMAIL (requires
 * MER_MFA_RESET_CONFIRM=reset-mfa). Implementation and safety
 * rules: apps/api/src/operator/mfa-reset.ts and
 * docs/runbooks/mfa-recovery.md.
 */
runMfaResetMain();
