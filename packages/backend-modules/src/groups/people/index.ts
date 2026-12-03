/**
 * People group barrel (Notion group B — people & payroll).
 *
 * Modules in this group run the workforce: HRM master data, attendance,
 * leave and the monthly payroll, plus the performance cycles that score
 * employees against their goals. See
 * packages/backend-modules/README.md for the group taxonomy.
 */
export { HrmPayrollModule } from './modules/hrm-payroll/hrm-payroll.module';
export { HRM_PAYROLL_PERMISSION } from './modules/hrm-payroll/presentation/http/permission';
export { HrmPayrollService } from './modules/hrm-payroll/application/hrm-payroll.service';
export { InMemoryHrmPayrollStore } from './modules/hrm-payroll/application/hrm-payroll-store';
export { PerformanceModule } from './modules/performance/performance.module';
export { PERFORMANCE_PERMISSION } from './modules/performance/presentation/http/permission';
export { PerformanceService } from './modules/performance/application/performance.service';
export { InMemoryPerformanceStore } from './modules/performance/application/performance-store';
