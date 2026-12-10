// Shared per-module dashboard kit (Velzon patterns, real API data only).
export { default as ModuleDashboard, resolveSources } from "./ModuleDashboard";
export {
  ActionQueueCard,
  ActivityFeed,
  ChartCard,
  DashboardLoading,
  EmptyState,
  KpiStatCard,
  ModuleDashboardShell,
  ProgressList,
  type ChartKind,
  type KpiDelta,
} from "./kit";
export {
  MODULE_DASHBOARDS,
  type DashboardSourceRef,
  type ModuleDashboardConfig,
} from "./moduleDashboardConfig";
export {
  actionQueue,
  dailyTrend,
  moneySum,
  recentItems,
  rowStatus,
  rowTime,
  rowTitle,
  statusLabel,
  statusSlices,
  type ActionItem,
  type DashboardRow,
  type DashboardSource,
  type RecentItem,
  type SourceResult,
  type StatusSlice,
  type TrendPoint,
} from "./types";
