import { runSeedMain } from "../apps/api/src/seed/seed-demo-data";

/**
 * Demo-data seeder entry point: `pnpm db:seed` (local:
 * `pnpm db:seed:local`). Seeds seed-data/*.json into a demo org in
 * Postgres through the real domain services. Implementation and
 * safety rules: apps/api/src/seed/seed-demo-data.ts and
 * docs/runbooks/database-seed.md.
 */
runSeedMain();
