import type {
    Customer,
    CustomerSegment,
    PurchaseRecord,
} from "../domain/customer";

/**
 * Storage contract for the CRM module. The same interface is what a
 * persistent (PostgreSQL) implementation must honour — rows are only
 * ever visible to their own tenant.
 */
export interface CustomerStore {
    insertCustomer(customer: Customer): void;
    updateCustomer(customer: Customer): void;
    listCustomers(tenantId: string): Customer[];
    findCustomer(tenantId: string, customerId: string): Customer | undefined;
    insertSegment(segment: CustomerSegment): void;
    listSegments(tenantId: string): CustomerSegment[];
    findSegment(
        tenantId: string,
        segmentId: string,
    ): CustomerSegment | undefined;
    appendPurchase(record: PurchaseRecord): void;
    listPurchases(tenantId: string): PurchaseRecord[];
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory CustomerStore keyed by tenant. */
export class InMemoryCustomerStore implements CustomerStore {
    private readonly customers = new Map<string, Customer[]>();
    private readonly segments = new Map<string, CustomerSegment[]>();
    private readonly purchases = new Map<string, PurchaseRecord[]>();

    insertCustomer(customer: Customer): void {
        const key = tenantKey(customer.tenantId);
        const list = this.customers.get(key) ?? [];
        list.push(customer);
        this.customers.set(key, list);
    }

    updateCustomer(customer: Customer): void {
        const list = this.customers.get(tenantKey(customer.tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === customer.id);
        if (index >= 0) list[index] = customer;
    }

    listCustomers(tenantId: string): Customer[] {
        return [...(this.customers.get(tenantKey(tenantId)) ?? [])];
    }

    findCustomer(tenantId: string, customerId: string): Customer | undefined {
        return this.listCustomers(tenantId).find(
            (customer) => customer.id === customerId,
        );
    }

    insertSegment(segment: CustomerSegment): void {
        const key = tenantKey(segment.tenantId);
        const list = this.segments.get(key) ?? [];
        list.push(segment);
        this.segments.set(key, list);
    }

    listSegments(tenantId: string): CustomerSegment[] {
        return [...(this.segments.get(tenantKey(tenantId)) ?? [])];
    }

    findSegment(
        tenantId: string,
        segmentId: string,
    ): CustomerSegment | undefined {
        return this.listSegments(tenantId).find(
            (segment) => segment.id === segmentId,
        );
    }

    appendPurchase(record: PurchaseRecord): void {
        const key = tenantKey(record.tenantId);
        const list = this.purchases.get(key) ?? [];
        list.push(record);
        this.purchases.set(key, list);
    }

    listPurchases(tenantId: string): PurchaseRecord[] {
        return [...(this.purchases.get(tenantKey(tenantId)) ?? [])];
    }
}
