export const UserRole = {
  CUSTOMER: "CUSTOMER",
  PROFESSIONAL_USER: "PROFESSIONAL_USER",
  DISTRIBUTOR_USER: "DISTRIBUTOR_USER",
  SALES_REP_USER: "SALES_REP_USER",
  GROUP_USER: "GROUP_USER",
  ADMIN: "ADMIN",
  SUPER_ADMIN: "SUPER_ADMIN",
} as const;

export const Gender = {
  MALE: "male",
  FEMALE: "female",
} as const;

export const UserStatus = {
  ACTIVE: "active",
  INACTIVE: "inactive",
} as const;

export default {
  UserRole,
  Gender,
  UserStatus,
};
