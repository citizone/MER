/**
 * Sales group barrel (Notion group D — sales & customers).
 *
 * Modules in this group sell and keep customers: the CRM master record
 * and the point of sale that orchestrates inventory, accounting and
 * loyalty for every transaction. See
 * packages/backend-modules/README.md for the group taxonomy.
 * NOTE: this barrel is not yet re-exported from
 * packages/backend-modules/src/public.ts — see the batch-1
 * registration checklist.
 */
export { CustomerCrmModule } from './modules/customer-crm/customer-crm.module';
export { CUSTOMER_CRM_PERMISSION } from './modules/customer-crm/presentation/http/permission';
export { CustomerCrmService } from './modules/customer-crm/application/customer-crm.service';
export { InMemoryCustomerStore } from './modules/customer-crm/application/customer-store';
export { PosSalesModule } from './modules/pos-sales/pos-sales.module';
export { POS_SALES_PERMISSION } from './modules/pos-sales/presentation/http/permission';
export { PosSalesService } from './modules/pos-sales/application/pos-sales.service';
export { PosCheckoutService } from './modules/pos-sales/application/pos-checkout.service';
export { InMemoryPosStore } from './modules/pos-sales/application/pos-store';
export { B2bSalesModule } from './modules/b2b-sales/b2b-sales.module';
export { B2B_SALES_PERMISSION } from './modules/b2b-sales/presentation/http/permission';
export { B2bSalesService } from './modules/b2b-sales/application/b2b-sales.service';
export { InMemoryB2bSalesStore } from './modules/b2b-sales/application/b2b-sales-store';
