/**
 * Domain event backbone (batch-1): registry + outbox used by modules to
 * work together without direct coupling. NOTE: this barrel is not yet
 * re-exported from packages/backend-platform/src/index.ts — see the
 * batch-1 registration checklist. Consumers import the files in this
 * folder through direct paths until that wiring lands.
 */
export * from "./event-registry";
export * from "./outbox";
