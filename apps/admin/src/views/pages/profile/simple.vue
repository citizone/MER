<script>
  import axios from "axios";
  import { MainLayout as Layout } from "@senci/ui-admin-main";
  import defaultAvatar from "@senci/ui-admin-main/assets/images/users/avatar-1.jpg";
  import { buildApiUrl, buildBackendUrl, getRequestHeaders } from "@/composables/useAdminDataApi.js";

  function readStoredUser() {
    try {
      const raw = localStorage.getItem("user") || localStorage.getItem("userdata");
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function readStoredUserId() {
    try {
      return localStorage.getItem("userid") || "";
    } catch {
      return "";
    }
  }

  function normalizeRoleLabel(roleValue, isSuperUser = false) {
    if (isSuperUser) {
      return "Quản trị cấp cao";
    }

    const normalized = String(roleValue || "").trim();
    if (!normalized) {
      return "Quản trị viên";
    }

    const normalizedKey = normalized.toLowerCase().replace(/\s+/g, "_");
    if (["super_admin", "superadmin", "super-user", "super_user"].includes(normalizedKey)) {
      return "Quản trị cấp cao";
    }
    if (["admin", "administrator"].includes(normalizedKey)) {
      return "Quản trị viên";
    }
    if (["customer", "user"].includes(normalizedKey)) {
      return normalizedKey === "customer" ? "Khách hàng" : "Người dùng";
    }

    return normalized.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function normalizeDigits(value) {
    return String(value || "").replace(/\D+/g, "");
  }

  function normalizeLower(value) {
    return String(value || "").trim().toLowerCase();
  }

  function normalizePath(pathValue = "") {
    return String(pathValue || "").replace(/^\/+|\/+$/g, "");
  }

  function resolveAvatarUrl(value = "") {
    const avatarValue = String(value || "").trim();

    if (!avatarValue) {
      return "";
    }

    if (/^https?:\/\//i.test(avatarValue) || avatarValue.startsWith("data:")) {
      return avatarValue;
    }

    return buildBackendUrl(`/${avatarValue.replace(/^\/+/, "")}`);
  }

  function pickAvatarSourceValue(source = {}) {
    const directCandidates = [
      source.avatar_url,
      source.avatarUrl,
      source.profile_image,
      source.avatar_path,
      source.avatarPath,
    ];

    for (const candidate of directCandidates) {
      if (candidate !== null && candidate !== undefined && String(candidate).trim() !== "") {
        return String(candidate);
      }
    }

    const avatarObject = source.avatar;
    if (avatarObject && typeof avatarObject === "object") {
      const nestedCandidates = [
        avatarObject.url,
        avatarObject.path,
        avatarObject.full_url,
        avatarObject.fullUrl,
      ];

      for (const candidate of nestedCandidates) {
        if (candidate !== null && candidate !== undefined && String(candidate).trim() !== "") {
          return String(candidate);
        }
      }
    }

    if (avatarObject && typeof avatarObject !== "object") {
      return String(avatarObject);
    }

    return "";
  }

  function toNumber(value, fallbackValue = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallbackValue;
  }

  function pickByPaths(source, paths = []) {
    for (const path of paths) {
      const rawPath = String(path || "").trim();
      if (!rawPath) {
        continue;
      }

      const options = rawPath.split("|").map((item) => item.trim()).filter(Boolean);

      for (const option of options) {
        const segments = option.split(".").map((item) => item.trim()).filter(Boolean);
        let current = source;
        let found = true;

        for (const segment of segments) {
          if (current === null || current === undefined || !(segment in Object(current))) {
            found = false;
            break;
          }
          current = current[segment];
        }

        if (!found || current === null || current === undefined || current === "") {
          continue;
        }

        return current;
      }
    }

    return "";
  }

  export default {
    components: {
      Layout,
    },

    data() {
      return {
        defaultAvatar,
        profileLoading: false,
        profileError: "",
        profileData: null,

        relatedLoading: false,
        relatedLoaded: false,
        relatedError: "",

        identityContext: {
          userId: "",
          customerId: "",
          email: "",
          phone: "",
          authSource: "",
        },

        orders: [],
        payments: [],
        customerLogs: [],
        adminHubLogs: [],
        affiliateApplications: [],
        affiliateLinks: [],
        affiliateCommissions: [],
        affiliatePayouts: [],
        affiliateRates: [],
        affiliateSettings: null,
        customerAffiliateSettings: null,
        bankAccount: null,
      };
    },

    computed: {
      profile() {
        return this.profileData || this.normalizeProfile(readStoredUser());
      },

      profileName() {
        return this.profile.name || "Người dùng quản trị";
      },

      profileRole() {
        return this.profile.role || "Quản trị viên";
      },

      profileLocation() {
        return this.profile.location || "Chưa cập nhật";
      },

      profileCompany() {
        return this.profile.company || "Senci";
      },

      profilePhone() {
        return this.profile.phone || "Chưa cập nhật";
      },

      profileEmail() {
        return this.profile.email || "Chưa cập nhật";
      },

      profileJoinedDate() {
        return this.formatDate(this.profile.joinedAt);
      },

      profileAvatar() {
        return this.profile.avatarUrl || this.defaultAvatar;
      },

      profileAbout() {
        return this.profile.about || `Tài khoản quản trị của ${this.profileName}.`;
      },

      profileWebsite() {
        return this.profile.website || "Chưa cập nhật";
      },

      profileCompletion() {
        const fields = [
          this.profile.name,
          this.profile.email,
          this.profile.phone,
          this.profile.location,
          this.profile.avatarUrl,
        ];

        const filled = fields.filter((field) => String(field || "").trim() !== "").length;
        return Math.max(10, Math.round((filled / fields.length) * 100));
      },

      orderTotalAmount() {
        return this.orders.reduce((total, row) => total + toNumber(pickByPaths(row, ["total|grand_total|amount"]), 0), 0);
      },

      paymentTotalAmount() {
        return this.payments.reduce((total, row) => total + toNumber(pickByPaths(row, ["amount|total|value"]), 0), 0);
      },

      affiliateTotalAmount() {
        const commissionAmount = this.affiliateCommissions.reduce(
          (total, row) => total + toNumber(pickByPaths(row, ["commission_amount|amount"]), 0),
          0
        );
        const payoutAmount = this.affiliatePayouts.reduce(
          (total, row) => total + toNumber(pickByPaths(row, ["amount"]), 0),
          0
        );

        return commissionAmount + payoutAmount;
      },

      profileHighlights() {
        return [
          {
            label: "Đơn hàng",
            value: this.orders.length,
            icon: "ri-shopping-bag-3-line",
            variant: "primary",
          },
          {
            label: "Giao dịch",
            value: this.payments.length,
            icon: "ri-bank-card-line",
            variant: "success",
          },
          {
            label: "Tiếp thị liên kết",
            value: this.affiliateLinks.length + this.affiliateCommissions.length + this.affiliatePayouts.length,
            icon: "ri-share-forward-line",
            variant: "warning",
          },
          {
            label: "Nhật ký khách hàng",
            value: this.customerLogs.length,
            icon: "ri-file-list-3-line",
            variant: "info",
          },
        ];
      },

      customerAffiliateSettingsRows() {
        return this.toKeyValueRows(this.customerAffiliateSettings);
      },

      affiliateSettingsRows() {
        return this.toKeyValueRows(this.affiliateSettings);
      },

      profileBankRows() {
        const bank = this.bankAccount || {};
        return [
          { key: "bankName", label: "Ngân hàng", value: bank.bankName || this.profile.bankName || "-" },
          {
            key: "bankAccountNumber",
            label: "Số tài khoản",
            value: bank.bankAccountNumber || this.profile.bankAccountNumber || "-",
          },
          {
            key: "bankAccountHolder",
            label: "Chủ tài khoản",
            value: bank.bankAccountHolder || this.profile.bankAccountHolder || "-",
          },
        ];
      },
    },

    async mounted() {
      this.profileData = this.normalizeProfile(readStoredUser());
      await this.loadProfileFromApi();
      await this.loadRelatedProfileData();
    },

    methods: {
      persistLocalUser(nextUser) {
        localStorage.setItem("user", JSON.stringify(nextUser));
        localStorage.setItem("userdata", JSON.stringify(nextUser));
      },

      pickByPaths(source, paths = []) {
        return pickByPaths(source, paths);
      },

      formatDate(value) {
        if (!value) {
          return "Chưa cập nhật";
        }

        const dateObject = new Date(value);
        if (Number.isNaN(dateObject.getTime())) {
          return String(value);
        }

        return new Intl.DateTimeFormat("vi-VN", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(dateObject);
      },

      formatDateTime(value) {
        if (!value) {
          return "-";
        }

        const dateObject = new Date(value);
        if (Number.isNaN(dateObject.getTime())) {
          return String(value);
        }

        return new Intl.DateTimeFormat("vi-VN", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }).format(dateObject);
      },

      formatCurrency(value) {
        const amount = toNumber(value, Number.NaN);
        if (!Number.isFinite(amount)) {
          return value || "-";
        }

        return new Intl.NumberFormat("vi-VN", {
          style: "currency",
          currency: "VND",
          maximumFractionDigits: 0,
        }).format(amount);
      },

      formatStatus(value) {
        const normalized = normalizeLower(value);
        if (!normalized) {
          return "-";
        }

        return normalized.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
      },

      statusBadgeClass(value) {
        const normalized = normalizeLower(value);
        if (["completed", "paid", "active", "approved", "success"].includes(normalized)) {
          return "bg-success-subtle text-success";
        }

        if (["pending", "processing", "inprogress", "in_progress"].includes(normalized)) {
          return "bg-warning-subtle text-warning";
        }

        if (["failed", "canceled", "cancelled", "rejected", "inactive", "error"].includes(normalized)) {
          return "bg-danger-subtle text-danger";
        }

        return "bg-info-subtle text-info";
      },

      limitRows(items = [], size = 8) {
        return Array.isArray(items) ? items.slice(0, size) : [];
      },

      toTextValue(value) {
        if (value === null || value === undefined || value === "") {
          return "-";
        }

        if (typeof value === "boolean") {
          return value ? "Có" : "Không";
        }

        if (typeof value === "number") {
          return String(value);
        }

        if (Array.isArray(value)) {
          return value.length ? JSON.stringify(value) : "[]";
        }

        if (typeof value === "object") {
          return JSON.stringify(value);
        }

        return String(value);
      },

      toKeyValueRows(input) {
        if (!input || typeof input !== "object" || Array.isArray(input)) {
          return [];
        }

        return Object.entries(input).map(([key, value]) => ({
          key,
          label: key
            .replace(/[_-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .replace(/\b\w/g, (char) => char.toUpperCase()),
          value: this.toTextValue(value),
        }));
      },

      normalizeProfile(rawProfile = {}) {
        const source = rawProfile && typeof rawProfile === "object" ? rawProfile : {};
        const firstName = source.first_name || source.firstName || "";
        const lastName = source.last_name || source.lastName || "";
        const name =
          source.name ||
          source.full_name ||
          [lastName, firstName].filter(Boolean).join(" ").trim() ||
          source.username ||
          source.email ||
          "";

        const location =
          (typeof source.location === "string" ? source.location : "") ||
          [source.city || source.address_city, source.country].filter(Boolean).join(", ");

        return {
          id: source.id || "",
          name,
          role: normalizeRoleLabel(
            source.role || source.role_name || source.user_role || source.roles?.[0]?.name,
            source.super_user === true || source.superUser === true
          ),
          email: source.email || "",
          phone: source.phone || source.phone_number || source.phoneNumber || "",
          location,
          company: source.company || source.organization || "Senci",
          website: source.website || source.site || "",
          joinedAt: source.joinedAt || source.joined_at || source.created_at || source.createdAt || "",
          avatarUrl: resolveAvatarUrl(pickAvatarSourceValue(source)),
          about: source.bio || source.about || "",
          referralCode: source.referral_code || source.referralCode || "",
          affiliateStatus:
            source.affiliate_status || source.affiliateStatus || source.affiliate_status_label || source.affiliateStatusLabel || "",
          bankName: source.bank_name || source.bankName || "",
          bankAccountNumber: source.bank_account_number || source.bankAccountNumber || "",
          bankAccountHolder: source.bank_account_holder || source.bankAccountHolder || "",
        };
      },

      extractListItems(responseData) {
        const payload = responseData?.data ?? responseData;
        const candidates = [
          payload?.items,
          payload?.records,
          payload?.data,
          responseData?.data?.items,
          responseData?.data?.records,
          responseData?.data?.data,
          responseData?.items,
          responseData?.records,
          responseData,
        ];

        for (const candidate of candidates) {
          if (Array.isArray(candidate)) {
            return candidate;
          }
        }

        return [];
      },

      extractDataObject(responseData) {
        const payload = responseData?.data ?? responseData;

        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
          return null;
        }

        if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
          return payload.data;
        }

        if (Array.isArray(payload.items) && payload.items.length > 0 && typeof payload.items[0] === "object") {
          return payload.items[0];
        }

        return payload;
      },

      compareId(left, right) {
        if (left === null || left === undefined || right === null || right === undefined) {
          return false;
        }

        const leftText = String(left).trim();
        const rightText = String(right).trim();

        if (!leftText || !rightText) {
          return false;
        }

        return leftText === rightText;
      },

      async requestList(path, params = {}, silent = true) {
        try {
          const response = await axios.get(buildApiUrl(path), {
            headers: getRequestHeaders(),
            params,
          });

          return this.extractListItems(response?.data);
        } catch (error) {
          if (!silent) {
            throw error;
          }

          return [];
        }
      },

      async requestObject(path, params = {}, silent = true) {
        try {
          const response = await axios.get(buildApiUrl(path), {
            headers: getRequestHeaders(),
            params,
          });

          return this.extractDataObject(response?.data);
        } catch (error) {
          if (!silent) {
            throw error;
          }

          return null;
        }
      },

      sortByCreatedAt(items = []) {
        return [...items].sort((left, right) => {
          const leftTime = new Date(
            pickByPaths(left, ["created_at|createdAt|updated_at|updatedAt|paid_at|reviewed_at"])
          ).getTime();
          const rightTime = new Date(
            pickByPaths(right, ["created_at|createdAt|updated_at|updatedAt|paid_at|reviewed_at"])
          ).getTime();

          const safeLeft = Number.isFinite(leftTime) ? leftTime : 0;
          const safeRight = Number.isFinite(rightTime) ? rightTime : 0;

          return safeRight - safeLeft;
        });
      },

      matchesIdentityByEmail(recordEmail, contextEmail) {
        const emailInRecord = normalizeLower(recordEmail);
        const emailInContext = normalizeLower(contextEmail);

        return Boolean(emailInRecord && emailInContext && emailInRecord === emailInContext);
      },

      matchesIdentityByPhone(recordPhone, contextPhone) {
        const phoneRecord = normalizeDigits(recordPhone);
        const phoneContext = normalizeDigits(contextPhone);

        return Boolean(phoneRecord && phoneContext && phoneRecord === phoneContext);
      },

      resolveStoredIdentity() {
        const storedUser = readStoredUser();

        return {
          userId: this.profile?.id || storedUser?.id || readStoredUserId(),
          email: this.profile?.email || storedUser?.email || "",
          phone: this.profile?.phone || storedUser?.phone || storedUser?.phone_number || "",
          authSource: storedUser?._authSource || "",
          profileName: this.profile?.name || storedUser?.name || "",
        };
      },

      async resolveCustomerContext(identity) {
        if (this.compareId(identity.authSource, "senci_customer") && identity.userId) {
          const direct = await this.requestObject(`/senci/customers/${encodeURIComponent(String(identity.userId))}`);
          if (direct) {
            return direct;
          }
        }

        if (identity.email) {
          const emailCandidates = await this.requestList("/senci/customers", {
            search: identity.email,
            page: 1,
            per_page: 50,
            limit: 50,
          });

          const matchedByEmail = emailCandidates.find((item) =>
            this.matchesIdentityByEmail(pickByPaths(item, ["email|customer.email"]), identity.email)
          );

          if (matchedByEmail) {
            return matchedByEmail;
          }
        }

        if (identity.phone) {
          const phoneCandidates = await this.requestList("/senci/customers", {
            search: identity.phone,
            page: 1,
            per_page: 50,
            limit: 50,
          });

          const matchedByPhone = phoneCandidates.find((item) =>
            this.matchesIdentityByPhone(pickByPaths(item, ["phone_number|phone|customer.phone"]), identity.phone)
          );

          if (matchedByPhone) {
            return matchedByPhone;
          }
        }

        return null;
      },

      rowBelongsToIdentity(row, context) {
        const customerIdCandidates = [
          pickByPaths(row, ["customer.id|customer_id|id|beneficiary.id|beneficiary_id|buyer.id|buyer_id"]),
        ].filter(Boolean);

        if (context.customerId && customerIdCandidates.some((candidate) => this.compareId(candidate, context.customerId))) {
          return true;
        }

        const emailCandidates = [
          pickByPaths(row, ["email|customer.email|beneficiary.email|buyer.email|payer_name"]),
        ].filter(Boolean);

        if (emailCandidates.some((candidate) => this.matchesIdentityByEmail(candidate, context.email))) {
          return true;
        }

        const phoneCandidates = [
          pickByPaths(row, ["phone|phone_number|customer.phone|customer_phone"]),
        ].filter(Boolean);

        if (phoneCandidates.some((candidate) => this.matchesIdentityByPhone(candidate, context.phone))) {
          return true;
        }

        return false;
      },

      async fetchOrdersByIdentity(context) {
        const rows = await this.requestList("/senci/orders", {
          page: 1,
          per_page: 200,
          limit: 200,
        });

        const filtered = rows.filter((row) => {
          if (context.customerId && this.compareId(pickByPaths(row, ["customer.id|customer_id"]), context.customerId)) {
            return true;
          }

          if (this.matchesIdentityByEmail(pickByPaths(row, ["customer.email|customer_email"]), context.email)) {
            return true;
          }

          if (this.matchesIdentityByPhone(pickByPaths(row, ["customer.phone|customer_phone"]), context.phone)) {
            return true;
          }

          return false;
        });

        return this.sortByCreatedAt(filtered);
      },

      async fetchPaymentsByOrderCodes(orderCodes = []) {
        const rows = await this.requestList("/senci/payment-transactions", {
          page: 1,
          per_page: 200,
          limit: 200,
        });

        const codeSet = new Set(
          orderCodes
            .map((item) => normalizePath(String(item || "").replace(/^#/, "")))
            .filter(Boolean)
        );

        const filtered = rows.filter((row) => {
          if (!codeSet.size) {
            return false;
          }

          const orderCode = normalizePath(pickByPaths(row, ["order_code"]));
          return codeSet.has(orderCode);
        });

        return this.sortByCreatedAt(filtered);
      },

      async fetchAffiliateApplicationsByIdentity(context) {
        const rows = await this.requestList("/senci/affiliate/applications", {
          page: 1,
          per_page: 200,
          limit: 200,
          ...(context.email ? { search: context.email } : {}),
        });

        return this.sortByCreatedAt(rows.filter((row) => this.rowBelongsToIdentity(row, context)));
      },

      async fetchAffiliateLinksByIdentity(context) {
        const rows = await this.requestList("/senci/affiliate/links", {
          page: 1,
          per_page: 200,
          limit: 200,
          ...(context.customerId ? { customer_id: context.customerId } : {}),
        });

        return this.sortByCreatedAt(rows.filter((row) => this.rowBelongsToIdentity(row, context)));
      },

      async fetchAffiliateCommissionsByIdentity(context) {
        const rows = await this.requestList("/senci/affiliate/commissions", {
          page: 1,
          per_page: 200,
          limit: 200,
          ...(context.customerId ? { beneficiary_id: context.customerId } : {}),
        });

        return this.sortByCreatedAt(rows.filter((row) => this.rowBelongsToIdentity(row, context)));
      },

      async fetchAffiliatePayoutsByIdentity(context) {
        const rows = await this.requestList("/senci/affiliate/payouts", {
          page: 1,
          per_page: 200,
          limit: 200,
          ...(context.customerId ? { customer_id: context.customerId } : {}),
        });

        return this.sortByCreatedAt(rows.filter((row) => this.rowBelongsToIdentity(row, context)));
      },

      async fetchAffiliateRates() {
        const rows = await this.requestList("/senci/affiliate/rates", {
          page: 1,
          per_page: 100,
          limit: 100,
        });

        return this.sortByCreatedAt(rows);
      },

      async fetchCustomerLogsByIdentity(context) {
        if (!context.customerId) {
          return [];
        }

        const rows = await this.requestList("/senci/logs", {
          page: 1,
          per_page: 100,
          limit: 100,
          customer_id: context.customerId,
        });

        return this.sortByCreatedAt(rows);
      },

      async fetchAdminHubLogsByIdentity(context) {
        const searchKeyword = context.customerId ? `#${context.customerId}` : context.email;

        if (!searchKeyword) {
          return [];
        }

        const rows = await this.requestList("/senci/admin-hub/logs", {
          page: 1,
          per_page: 100,
          limit: 100,
          type: "all",
          search: searchKeyword,
        });

        return this.sortByCreatedAt(rows);
      },

      async fetchCustomerAffiliateSettings() {
        return this.requestObject("/senci/customer/affiliate/settings");
      },

      async fetchAffiliateSettings() {
        return this.requestObject("/senci/affiliate/settings");
      },

      async fetchBankAccount() {
        return this.requestObject("/senci/customer/bank-account");
      },

      async loadRelatedProfileData() {
        this.relatedLoading = true;
        this.relatedError = "";

        try {
          const identity = this.resolveStoredIdentity();
          const customer = await this.resolveCustomerContext(identity);
          const context = {
            ...identity,
            customerId: customer?.id || (identity.authSource === "senci_customer" ? identity.userId : ""),
            email: customer?.email || identity.email,
            phone: customer?.phone_number || customer?.phone || identity.phone,
          };

          this.identityContext = {
            userId: String(context.userId || ""),
            customerId: String(context.customerId || ""),
            email: String(context.email || ""),
            phone: String(context.phone || ""),
            authSource: String(context.authSource || ""),
          };

          const [
            orders,
            affiliateApplications,
            affiliateLinks,
            affiliateCommissions,
            affiliatePayouts,
            affiliateRates,
            customerLogs,
            adminHubLogs,
            customerAffiliateSettings,
            affiliateSettings,
            bankAccount,
          ] = await Promise.all([
            this.fetchOrdersByIdentity(context),
            this.fetchAffiliateApplicationsByIdentity(context),
            this.fetchAffiliateLinksByIdentity(context),
            this.fetchAffiliateCommissionsByIdentity(context),
            this.fetchAffiliatePayoutsByIdentity(context),
            this.fetchAffiliateRates(),
            this.fetchCustomerLogsByIdentity(context),
            this.fetchAdminHubLogsByIdentity(context),
            this.fetchCustomerAffiliateSettings(),
            this.fetchAffiliateSettings(),
            this.fetchBankAccount(),
          ]);

          this.orders = orders;
          this.affiliateApplications = affiliateApplications;
          this.affiliateLinks = affiliateLinks;
          this.affiliateCommissions = affiliateCommissions;
          this.affiliatePayouts = affiliatePayouts;
          this.affiliateRates = affiliateRates;
          this.customerLogs = customerLogs;
          this.adminHubLogs = adminHubLogs;
          this.customerAffiliateSettings = customerAffiliateSettings;
          this.affiliateSettings = affiliateSettings;
          this.bankAccount = bankAccount;

          const orderCodes = orders.map((row) => pickByPaths(row, ["order_code|order.code"])).filter(Boolean);
          this.payments = await this.fetchPaymentsByOrderCodes(orderCodes);

          this.relatedLoaded = true;
        } catch (error) {
          this.relatedError =
            error?.response?.data?.message ||
            error?.message ||
            "Không thể tải dữ liệu liên quan cho profile.";
        } finally {
          this.relatedLoading = false;
        }
      },

      async loadProfileFromApi() {
        this.profileLoading = true;
        this.profileError = "";

        const storedUser = readStoredUser();
        const userId = storedUser?.id || readStoredUserId();
        const authSource = String(storedUser?._authSource || "").toLowerCase();
        const endpointCandidates =
          authSource === "senci_customer"
            ? [
              "/senci/customer/profile",
              userId ? `/senci/customers/${encodeURIComponent(String(userId))}` : "",
              "/management/users/profile",
              "/management/profile",
            ]
            : [
              "/senci/admin-hub/profile",
              userId ? `/senci/admin-hub/users/${encodeURIComponent(String(userId))}` : "",
              "/management/users/profile",
              "/management/profile",
            ];

        let lastError = null;

        for (const endpoint of endpointCandidates) {
          try {
            const response = await axios.get(buildApiUrl(endpoint), {
              headers: getRequestHeaders(),
            });

            const payload = this.extractDataObject(response?.data);
            if (payload) {
              const normalizedPayload = this.normalizeProfile(payload);
              const normalizedStored = this.normalizeProfile(storedUser);

              const isSameUserById =
                this.compareId(normalizedPayload.id, normalizedStored.id) ||
                this.compareId(normalizedPayload.id, userId);
              const isSameUserByEmail = this.matchesIdentityByEmail(normalizedPayload.email, normalizedStored.email);
              const hasIdentityHint = Boolean(normalizedPayload.id || normalizedPayload.email);
              const shouldSkipMismatchedPayload =
                hasIdentityHint &&
                !(isSameUserById || isSameUserByEmail) &&
                endpoint !== "/senci/customer/profile";

              if (shouldSkipMismatchedPayload) {
                continue;
              }

              this.profileData = this.normalizeProfile({
                ...storedUser,
                ...payload,
              });
              this.persistLocalUser({
                ...storedUser,
                ...payload,
                avatar_url: this.profileData.avatarUrl || storedUser?.avatar_url || "",
                avatarUrl: this.profileData.avatarUrl || storedUser?.avatarUrl || "",
              });
              this.profileLoading = false;
              return;
            }
          } catch (error) {
            lastError = error;
          }
        }

        this.profileError = lastError?.response?.data?.message || lastError?.message || "";
        this.profileLoading = false;
      },
    },
  };
</script>

<template>
  <Layout>
    <div class="profile-foreground position-relative mx-n4 mt-n4">
      <div class="profile-wid-bg">
        <img src="@senci/ui-admin-main/assets/images/profile-bg.jpg" alt="" class="profile-wid-img" />
      </div>
    </div>

    <div class="pt-4 mb-4 mb-lg-3 pb-lg-4 profile-wrapper">
      <BRow class="g-4">
        <BCol cols="auto">
          <div class="avatar-lg">
            <img :src="profileAvatar" alt="user-img" class="img-thumbnail rounded-circle" />
          </div>
        </BCol>

        <BCol>
          <div class="p-2">
            <h3 class="text-white mb-1">{{ profileName }}</h3>
            <p class="text-white text-opacity-75">{{ profileRole }}</p>
            <div class="hstack text-white-50 gap-3 flex-wrap">
              <div>
                <i class="ri-mail-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>{{ profileEmail }}
              </div>
              <div>
                <i class="ri-phone-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>{{ profilePhone }}
              </div>
              <div>
                <i class="ri-map-pin-user-line me-1 text-white text-opacity-75 fs-16 align-middle"></i>{{
                  profileLocation }}
              </div>
            </div>
          </div>
        </BCol>
      </BRow>
    </div>

    <BRow>
      <BCol lg="12">
        <div>
          <div class="d-flex profile-wrapper" style="position: absolute; right: 13px; top: 26px;">
            <div class="d-flex justify-content-end">
              <router-link to="/pages/profile-setting" class="btn btn-success">
                <i class="ri-edit-box-line align-bottom"></i> Chỉnh sửa hồ sơ
              </router-link>
            </div>
          </div>

          <BTabs nav-class="animation-nav profile-nav gap-2 gap-lg-3 pt-4 text-muted" pills>
            <BTab title="Tổng quan" class="nav-item pt-4">
              <template #title>
                <i class="ri-airplay-fill d-inline-block d-md-none"></i>
                <span class="d-none d-md-inline-block">Tổng quan</span>
              </template>

              <BRow class="g-4">
                <BCol xxl="12">
                  <BCard no-body>
                    <BCardBody>
                      <h5 class="card-title mb-4">Hoàn thiện hồ sơ</h5>
                      <BProgress class="animated-progress custom-progress progress-label">
                        <BProgressBar :value="profileCompletion" variant="danger">
                          <div class="label">{{ profileCompletion }}%</div>
                        </BProgressBar>
                      </BProgress>
                    </BCardBody>
                  </BCard>

                  <BCard no-body>
                    <BCardBody>
                      <h5 class="card-title mb-3">Thông tin</h5>
                      <div class="table-responsive">
                        <table class="table table-borderless mb-0">
                          <tbody>
                            <tr>
                              <th class="ps-0" scope="row">Họ và tên :</th>
                              <td class="text-muted">{{ profileName }}</td>
                            </tr>
                            <tr>
                              <th class="ps-0" scope="row">Số điện thoại :</th>
                              <td class="text-muted">{{ profilePhone }}</td>
                            </tr>
                            <tr>
                              <th class="ps-0" scope="row">Email :</th>
                              <td class="text-muted">{{ profileEmail }}</td>
                            </tr>
                            <tr>
                              <th class="ps-0" scope="row">Địa chỉ :</th>
                              <td class="text-muted">{{ profileLocation }}</td>
                            </tr>
                            <tr>
                              <th class="ps-0" scope="row">Ngày tham gia :</th>
                              <td class="text-muted">{{ profileJoinedDate }}</td>
                            </tr>
                            <tr>
                              <th class="ps-0" scope="row">Mã khách hàng :</th>
                              <td class="text-muted">{{ identityContext.customerId || '-' }}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </BCardBody>
                  </BCard>

                  <BCard no-body>
                    <BCardBody>
                      <h5 class="card-title mb-3">Giới thiệu</h5>
                      <p class="text-muted mb-3">{{ profileAbout }}</p>
                      <div class="d-flex flex-wrap gap-2">
                        <span class="badge bg-primary-subtle text-primary">{{ profileRole }}</span>
                        <span class="badge bg-info-subtle text-info">{{ profileCompany }}</span>
                      </div>
                    </BCardBody>
                  </BCard>
                </BCol>

              </BRow>
            </BTab>
          </BTabs>
        </div>
      </BCol>
    </BRow>
  </Layout>
</template>
