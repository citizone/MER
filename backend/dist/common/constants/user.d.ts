export declare const UserRole: {
    readonly professional_user: "professional_user";
    readonly distributor_user: "distributor_user";
    readonly sales_rep_user: "sales_rep_user";
    readonly group_user: "group_user";
    readonly super_admin: "super_admin";
    readonly admin: "admin";
    readonly customer: "customer";
    readonly manager: "manager";
};
export declare const Gender: {
    readonly male: "male";
    readonly female: "female";
    readonly other: "other";
};
export type Gender = typeof Gender[keyof typeof Gender];
export declare const UserStatus: {
    readonly active: "active";
    readonly ACTIVE: "active";
    readonly INACTIVE: "inactive";
    readonly inactive: "inactive";
    readonly suspended: "suspended";
};
export type UserRole = typeof UserRole[keyof typeof UserRole];
export type UserStatus = typeof UserStatus[keyof typeof UserStatus];
