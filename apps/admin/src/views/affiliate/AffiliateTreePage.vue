<script setup>
  import { computed, onMounted, reactive, ref } from "vue";
  import axios from "axios";
  import { MainLayout as Layout } from "@senci/ui-admin-main";
  import { PageHeader } from "@senci/ui-admin-main";
  import AffiliateOrderDetailModal from "@/views/affiliate/components/AffiliateOrderDetailModal.vue";
  import {
    AFFILIATE_TREE_BREADCRUMBS,
    AFFILIATE_TREE_DEPTH_OPTIONS,
    AFFILIATE_TREE_NODE_TYPE_OPTIONS,
    AFFILIATE_TREE_RELATION_OPTIONS,
    AFFILIATE_TREE_ROLE_OPTIONS,
    AFFILIATE_TREE_STATUS_OPTIONS,
    AFFILIATE_TREE_TITLE,
  } from "@/views/affiliate/composables/useAffiliateTreeOptions.js";
  import {
    buildApiUrl,
    formatCurrencyValue,
    formatDateTimeValue,
    formatNumberValue,
    getErrorMessage,
    getRequestHeaders,
  } from "@/composables/useAdminDataApi.js";

  const title = AFFILIATE_TREE_TITLE;
  const items = AFFILIATE_TREE_BREADCRUMBS;
  const depthOptions = AFFILIATE_TREE_DEPTH_OPTIONS;
  const statusFilterOptions = AFFILIATE_TREE_STATUS_OPTIONS;
  const roleFilterOptions = AFFILIATE_TREE_ROLE_OPTIONS;
  const nodeTypeFilterOptions = AFFILIATE_TREE_NODE_TYPE_OPTIONS;
  const relationFilterOptions = AFFILIATE_TREE_RELATION_OPTIONS;

  const filters = reactive({
    rootCustomerId: "",
    allRoots: true,
    depth: 5,
    search: "",
    status: "all",
    role: "all",
    nodeType: "all",
    relation: "all",
    joinedFromDate: "",
    joinedToDate: "",
  });

  const networkLoading = ref(false);
  const detailLoading = ref(false);
  const networkError = ref("");
  const detailError = ref("");

  const networkData = ref({
    root: null,
    summary: {},
    nodes: [],
    lineage: [],
  });

  const selectedNodeId = ref(null);
  const selectedTrace = ref(null);
  const expandedIds = ref(new Set());
  const treeViewMode = ref("list");
  const focusRelatedOnly = ref(false);
  const orderDetailModalVisible = ref(false);
  const orderDetailLoading = ref(false);
  const orderDetailError = ref("");
  const selectedOrder = ref(null);
  const selectedOrderTrace = ref(null);
  const selectedOrderFullDetail = ref(null);

  function toInteger(value, fallbackValue = 0) {
    const parsed = Number.parseInt(String(value ?? ""), 10);
    return Number.isFinite(parsed) ? parsed : fallbackValue;
  }

  function toNumber(value, fallbackValue = 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallbackValue;
  }

  function hasMeaningfulValue(value) {
    if (value === null || value === undefined) {
      return false;
    }

    if (typeof value === "string") {
      return value.trim() !== "";
    }

    if (Array.isArray(value)) {
      return value.length > 0;
    }

    if (typeof value === "number") {
      return Number.isFinite(value);
    }

    if (typeof value === "object") {
      return Object.keys(value).length > 0;
    }

    return true;
  }

  function pickFirstNonEmpty(...values) {
    for (const value of values) {
      if (hasMeaningfulValue(value)) {
        return value;
      }
    }

    return null;
  }

  function normalizeLookupKey(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[\s\-\/]+/g, "_");
  }

  function containsVietnameseText(value) {
    return /[àáạảãăắằặẳẵâấầậẩẫèéẹẻẽêếềệểễìíịỉĩòóọỏõôốồộổỗơớờợởỡùúụủũưứừựửữỳýỵỷỹđ]/i.test(
      String(value || "")
    );
  }

  function formatTextValue(value, fallback = "--") {
    if (typeof value === "string") {
      const normalized = value.trim();
      return normalized || fallback;
    }

    if (!hasMeaningfulValue(value)) {
      return fallback;
    }

    if (typeof value === "boolean") {
      return value ? "Có" : "Không";
    }

    return String(value);
  }

  function extractApiPayload(rawPayload) {
    if (rawPayload && typeof rawPayload === "object" && !Array.isArray(rawPayload)) {
      if (rawPayload.data && typeof rawPayload.data === "object" && !Array.isArray(rawPayload.data)) {
        return rawPayload.data;
      }

      if (rawPayload.result && typeof rawPayload.result === "object" && !Array.isArray(rawPayload.result)) {
        return rawPayload.result;
      }
    }

    return rawPayload || {};
  }

  function normalizeNode(node, fallbackLevel = 0) {
    const id = toInteger(node?.id, 0);

    if (id <= 0) {
      return null;
    }

    const firstName = String(node?.first_name || "").trim();
    const lastName = String(node?.last_name || "").trim();
    const fullName =
      String(node?.full_name || "").trim() ||
      [firstName, lastName].filter(Boolean).join(" ").trim() ||
      `Người dùng #${id}`;

    const parentId = toInteger(node?.parent_id, 0);

    return {
      id,
      parent_id: parentId > 0 ? parentId : null,
      full_name: fullName,
      email: String(node?.email || "").trim(),
      referral_code: String(node?.referral_code || "").trim(),
      affiliate_status: String(node?.affiliate_status || "").trim(),
      role: String(node?.role || "").trim(),
      level_distance: Math.max(0, toInteger(node?.level_distance, fallbackLevel)),
      joined_at: node?.joined_at || node?.affiliate_requested_at || node?.created_at || null,
      children: [],
      is_root: false,
    };
  }

  const treeContext = computed(() => {
    const rootNode = normalizeNode(networkData.value?.root, 0);

    if (!rootNode) {
      return null;
    }

    const nodeMap = new Map();
    nodeMap.set(rootNode.id, {
      ...rootNode,
      level_distance: 0,
      is_root: true,
      children: [],
    });

    const nodes = Array.isArray(networkData.value?.nodes) ? networkData.value.nodes : [];

    for (const item of nodes) {
      const normalized = normalizeNode(item, 1);

      if (!normalized || normalized.id === rootNode.id || nodeMap.has(normalized.id)) {
        continue;
      }

      nodeMap.set(normalized.id, normalized);
    }

    for (const [nodeId, node] of nodeMap.entries()) {
      if (nodeId === rootNode.id) {
        continue;
      }

      const parentId = node.parent_id && nodeMap.has(node.parent_id) ? node.parent_id : rootNode.id;
      const parent = nodeMap.get(parentId);

      if (parent) {
        parent.children.push(nodeId);
      }
    }

    const compareNodes = (leftId, rightId) => {
      const leftNode = nodeMap.get(leftId);
      const rightNode = nodeMap.get(rightId);

      if (!leftNode || !rightNode) {
        return 0;
      }

      const nameCompare = String(leftNode.full_name || "").localeCompare(String(rightNode.full_name || ""), "vi", {
        sensitivity: "base",
      });

      if (nameCompare !== 0) {
        return nameCompare;
      }

      return leftNode.id - rightNode.id;
    };

    for (const node of nodeMap.values()) {
      node.children.sort(compareNodes);
    }

    return {
      rootId: rootNode.id,
      nodeMap,
    };
  });

  const visibleRows = computed(() => {
    if (!treeContext.value) {
      return [];
    }

    const rows = [];
    const { rootId, nodeMap } = treeContext.value;

    const walk = (nodeId, depth) => {
      const node = nodeMap.get(nodeId);

      if (!node) {
        return;
      }

      const isExpanded = expandedIds.value.has(nodeId);
      const includeByRelatedScope = !focusRelatedOnly.value || relatedNodeIdSet.value.has(nodeId);
      const includeCurrentNode = includeByRelatedScope && matchesNodeFilters(node);

      if (includeCurrentNode) {
        rows.push({
          ...node,
          depth,
          hasChildren: node.children.length > 0,
          isExpanded,
          isSelected: nodeId === selectedNodeId.value,
        });
      }

      const shouldTraverseChildren = focusRelatedOnly.value || hasActiveLocalFilters() ? true : isExpanded;

      if (!shouldTraverseChildren || node.children.length === 0) {
        return;
      }

      for (const childId of node.children) {
        walk(childId, depth + 1);
      }
    };

    walk(rootId, 0);

    return rows;
  });

  const btreeLevels = computed(() => {
    if (!treeContext.value) {
      return [];
    }

    const levelsMap = new Map();
    const { nodeMap } = treeContext.value;

    const sortedNodes = Array.from(nodeMap.values()).sort((left, right) => {
      if (left.level_distance !== right.level_distance) {
        return left.level_distance - right.level_distance;
      }

      const nameCompare = String(left.full_name || "").localeCompare(String(right.full_name || ""), "vi", {
        sensitivity: "base",
      });

      if (nameCompare !== 0) {
        return nameCompare;
      }

      return left.id - right.id;
    });

    for (const node of sortedNodes) {
      if (focusRelatedOnly.value && !relatedNodeIdSet.value.has(node.id)) {
        continue;
      }

      if (!matchesNodeFilters(node)) {
        continue;
      }

      const level = Math.max(0, toInteger(node.level_distance, 0));

      if (!levelsMap.has(level)) {
        levelsMap.set(level, []);
      }

      const parentNode = node.parent_id ? nodeMap.get(node.parent_id) : null;

      levelsMap.get(level).push({
        ...node,
        childCount: Array.isArray(node.children) ? node.children.length : 0,
        parentName: parentNode?.full_name || "",
        isSelected: node.id === selectedNodeId.value,
        isLineage: isLineageRow(node.id),
      });
    }

    return Array.from(levelsMap.entries())
      .sort((left, right) => left[0] - right[0])
      .map(([level, nodes]) => ({
        level,
        nodes,
      }));
  });

  const selectedNode = computed(() => {
    if (!treeContext.value || !selectedNodeId.value) {
      return null;
    }

    return treeContext.value.nodeMap.get(selectedNodeId.value) || null;
  });

  const detailCustomer = computed(() => {
    const source = selectedTrace.value?.customer || selectedNode.value;

    if (!source) {
      return null;
    }

    return {
      id: toInteger(source.id, 0),
      full_name: String(source.full_name || source.name || "").trim(),
      email: String(source.email || "").trim(),
      referral_code: String(source.referral_code || "").trim(),
      role: String(source.role || "").trim(),
      affiliate_status: String(source.affiliate_status || "").trim(),
      parent_id: toInteger(source.parent_id, 0) || null,
      commission_balance: toNumber(source.commission_balance, 0),
      commission_pending_balance: toNumber(source.commission_pending_balance, 0),
      lifetime_commission_earned: toNumber(source.lifetime_commission_earned, 0),
      affiliate_requested_at: source.affiliate_requested_at || source.joined_at || null,
    };
  });

  const detailLineage = computed(() => {
    return Array.isArray(selectedTrace.value?.lineage) ? selectedTrace.value.lineage : [];
  });

  const selectedLineageSet = computed(() => {
    const set = new Set();

    for (const item of detailLineage.value) {
      const id = toInteger(item?.id, 0);
      if (id > 0) {
        set.add(id);
      }
    }

    return set;
  });

  const detailDownline = computed(() => {
    const downline = selectedTrace.value?.downline;
    return downline && typeof downline === "object" ? downline : {};
  });

  const selectedDownlineSet = computed(() => {
    const set = new Set();
    const downlineNodes = Array.isArray(detailDownline.value?.nodes) ? detailDownline.value.nodes : [];

    for (const item of downlineNodes) {
      const id = toInteger(item?.id, 0);
      if (id > 0) {
        set.add(id);
      }
    }

    return set;
  });

  const relatedNodeIdSet = computed(() => {
    const set = new Set();
    const selectedId = toInteger(selectedNodeId.value, 0);

    if (selectedId > 0) {
      set.add(selectedId);
    }

    for (const item of detailLineage.value) {
      const id = toInteger(item?.id, 0);
      if (id > 0) {
        set.add(id);
      }
    }

    const downlineNodes = Array.isArray(detailDownline.value?.nodes) ? detailDownline.value.nodes : [];
    for (const item of downlineNodes) {
      const id = toInteger(item?.id, 0);
      if (id > 0) {
        set.add(id);
      }
    }

    return set;
  });

  const detailDownlinePreview = computed(() => {
    const nodes = Array.isArray(detailDownline.value?.nodes) ? detailDownline.value.nodes : [];
    return nodes.slice(0, 15);
  });

  const detailCommissions = computed(() => {
    const commissions = selectedTrace.value?.commissions;
    return commissions && typeof commissions === "object" ? commissions : {};
  });

  const detailOrders = computed(() => {
    const orders = selectedTrace.value?.orders;
    return orders && typeof orders === "object" ? orders : {};
  });

  const purchasedOrders = computed(() => {
    const records = Array.isArray(detailOrders.value?.purchased) ? detailOrders.value.purchased : [];
    return records.slice(0, 6);
  });

  const referredOrders = computed(() => {
    const records = Array.isArray(detailOrders.value?.referred) ? detailOrders.value.referred : [];
    return records.slice(0, 6);
  });

  const selectedOrderDetail = computed(() => {
    const base = selectedOrder.value && typeof selectedOrder.value === "object" ? selectedOrder.value : {};
    const full = selectedOrderFullDetail.value && typeof selectedOrderFullDetail.value === "object" ? selectedOrderFullDetail.value : {};
    const traceOrder =
      selectedOrderTrace.value?.order && typeof selectedOrderTrace.value.order === "object" ? selectedOrderTrace.value.order : {};

    const customer = {
      ...(base.customer && typeof base.customer === "object" ? base.customer : {}),
      ...(traceOrder.customer && typeof traceOrder.customer === "object" ? traceOrder.customer : {}),
    };

    customer.id = customer.id || full.customer_id || null;
    customer.name = customer.name || full.customer_name || "";
    customer.email = customer.email || full.customer_email || "";
    customer.phone = customer.phone || full.customer_phone || "";

    const affiliate = {
      ...(base.affiliate && typeof base.affiliate === "object" ? base.affiliate : {}),
      ...(full.affiliate && typeof full.affiliate === "object" ? full.affiliate : {}),
    };

    return {
      ...base,
      ...full,
      ...traceOrder,
      customer,
      affiliate,
      summary: full.summary && typeof full.summary === "object" ? full.summary : {},
      items: Array.isArray(full.items) ? full.items : [],
      shipping_address: full.shipping_address && typeof full.shipping_address === "object" ? full.shipping_address : {},
    };
  });

  const selectedOrderTraceFlow = computed(() => {
    return Array.isArray(selectedOrderTrace.value?.flow) ? selectedOrderTrace.value.flow : [];
  });

  const selectedOrderTraceTotals = computed(() => {
    const totals = selectedOrderTrace.value?.totals;
    return totals && typeof totals === "object" ? totals : {};
  });

  const selectedOrderTraceEligibility = computed(() => {
    const eligibility = selectedOrderTrace.value?.eligibility;
    return eligibility && typeof eligibility === "object" ? eligibility : {};
  });

  const selectedOrderItems = computed(() => {
    const source = selectedOrderDetail.value || {};
    const collections = [
      source.items,
      source.order_items,
      source.products,
      source.lines,
      source.line_items,
    ];

    let records = [];

    for (const collection of collections) {
      if (Array.isArray(collection) && collection.length) {
        records = collection;
        break;
      }
    }

    return records
      .map((item, index) => {
        if (!item || typeof item !== "object") {
          return null;
        }

        const quantity = toNumber(pickFirstNonEmpty(item.qty, item.quantity, item.count), 0);
        const unitPrice = toNumber(pickFirstNonEmpty(item.price, item.unit_price, item.unitPrice), 0);
        const lineTotal = toNumber(
          pickFirstNonEmpty(item.sub_total, item.subtotal, item.total_price, item.line_total, item.amount),
          quantity * unitPrice
        );

        return {
          ...item,
          _key: String(pickFirstNonEmpty(item.id, item.item_id, item.product_id, `line-${index}`)),
          product_name: formatTextValue(
            pickFirstNonEmpty(item.product_name, item.name, item.title, item.product?.name),
            "--"
          ),
          product_sku: formatTextValue(
            pickFirstNonEmpty(item.product_sku, item.sku, item.product?.sku, item.product_code),
            "--"
          ),
          variant: formatTextValue(
            pickFirstNonEmpty(item.variant_name, item.variant, item.option_name, item.options_text),
            ""
          ),
          qty: quantity,
          price: unitPrice,
          sub_total: lineTotal,
        };
      })
      .filter(Boolean);
  });

  const selectedOrderSummary = computed(() => {
    const source = selectedOrderDetail.value || {};
    const summary = source.summary && typeof source.summary === "object" ? source.summary : {};

    return {
      sub_total: toNumber(summary.sub_total ?? source.sub_total, 0),
      shipping_fee: toNumber(summary.shipping_fee ?? source.shipping_fee, 0),
      discount: toNumber(summary.discount ?? source.discount, 0),
      tax_amount: toNumber(summary.tax_amount ?? summary.tax ?? source.tax_amount ?? source.tax, 0),
      service_fee: toNumber(summary.service_fee ?? source.service_fee, 0),
      paid_amount: toNumber(summary.paid_amount ?? source.paid_amount, 0),
      refunded_amount: toNumber(summary.refunded_amount ?? source.refunded_amount ?? source.refund_amount, 0),
      due_amount: toNumber(summary.due_amount ?? source.due_amount ?? source.remaining_amount, 0),
      total: toNumber(summary.total ?? source.total, 0),
    };
  });

  const selectedOrderRecipient = computed(() => {
    const source = selectedOrderDetail.value || {};
    const shippingAddress =
      source.shipping_address && typeof source.shipping_address === "object" ? source.shipping_address : {};
    const customer = source.customer && typeof source.customer === "object" ? source.customer : {};

    return {
      name: pickFirstNonEmpty(shippingAddress.receiver_name, shippingAddress.full_name, shippingAddress.name, source.receiver_name, customer.name),
      phone: pickFirstNonEmpty(shippingAddress.phone, shippingAddress.receiver_phone, source.receiver_phone, customer.phone),
      email: pickFirstNonEmpty(shippingAddress.email, source.receiver_email, customer.email),
      province: pickFirstNonEmpty(shippingAddress.province_name, shippingAddress.province),
      district: pickFirstNonEmpty(shippingAddress.district_name, shippingAddress.district),
      ward: pickFirstNonEmpty(shippingAddress.ward_name, shippingAddress.ward),
      addressLine: pickFirstNonEmpty(
        shippingAddress.full_address,
        shippingAddress.address_line,
        shippingAddress.address,
        source.shipping_address_text
      ),
    };
  });

  const selectedOrderPaymentDetail = computed(() => {
    const source = selectedOrderDetail.value || {};
    const payment = source.payment && typeof source.payment === "object" ? source.payment : {};

    return {
      method: pickFirstNonEmpty(source.payment_method, payment.method),
      gateway: pickFirstNonEmpty(
        source.payment_gateway,
        source.gateway,
        payment.gateway_name,
        payment.gateway,
        source.payment_provider
      ),
      transactionCode: pickFirstNonEmpty(
        source.transaction_code,
        source.transaction_id,
        source.payment_transaction_id,
        payment.transaction_id
      ),
      referenceCode: pickFirstNonEmpty(
        source.payment_reference,
        source.reference_code,
        source.payment_code,
        payment.reference_code
      ),
      paidAt: pickFirstNonEmpty(source.paid_at, source.payment_completed_at, payment.paid_at),
      paidAmount: toNumber(pickFirstNonEmpty(source.paid_amount, payment.amount_paid, source.summary?.paid_amount), 0),
    };
  });

  const selectedOrderMetadataRows = computed(() => {
    const source = selectedOrderDetail.value || {};
    const shippingAddress =
      source.shipping_address && typeof source.shipping_address === "object" ? source.shipping_address : {};

    const rows = [
      {
        label: "Mã vận đơn",
        value: pickFirstNonEmpty(
          source.shipping_tracking_code,
          source.tracking_code,
          source.tracking_number,
          source.shipping_code
        ),
        type: "text",
      },
      {
        label: "Đơn vị vận chuyển",
        value: pickFirstNonEmpty(source.shipping_carrier, source.shipping_provider, shippingAddress.carrier_name),
        type: "text",
      },
      {
        label: "Mã khuyến mãi",
        value: pickFirstNonEmpty(source.coupon_code, source.voucher_code, source.promotion_code),
        type: "text",
      },
      {
        label: "Kênh bán",
        value: pickFirstNonEmpty(source.sales_channel, source.channel, source.order_channel, source.source),
        type: "text",
      },
      {
        label: "Kho xử lý",
        value: pickFirstNonEmpty(source.warehouse_name, source.fulfillment_center, source.store_name),
        type: "text",
      },
      {
        label: "Người xử lý",
        value: pickFirstNonEmpty(source.processed_by_name, source.updated_by_name, source.staff_name),
        type: "text",
      },
      {
        label: "Lý do hủy",
        value: pickFirstNonEmpty(source.cancel_reason, source.canceled_reason),
        type: "text",
      },
      {
        label: "Ngày cập nhật",
        value: pickFirstNonEmpty(source.updated_at, source.last_updated_at),
        type: "datetime",
      },
    ];

    return rows
      .filter((row) => hasMeaningfulValue(row.value))
      .map((row) => {
        if (row.type === "datetime") {
          return {
            ...row,
            display: formatDateTimeValue(row.value),
          };
        }

        return {
          ...row,
          display: formatTextValue(row.value),
        };
      });
  });

  const selectedOrderTimeline = computed(() => {
    const source = selectedOrderDetail.value || {};
    const records = [];

    const timelineCandidates = [
      source.timeline,
      source.status_history,
      source.history,
      source.logs,
      source.events,
      source.activities,
      source.tracking_history,
      source.tracking_histories,
    ];

    for (const candidate of timelineCandidates) {
      if (!Array.isArray(candidate) || !candidate.length) {
        continue;
      }

      for (const item of candidate) {
        if (!item || typeof item !== "object") {
          continue;
        }

        const at = pickFirstNonEmpty(item.changed_at, item.created_at, item.updated_at, item.at, item.time, item.timestamp);
        const action = pickFirstNonEmpty(
          item.status_label,
          item.status,
          item.action_label,
          item.action,
          item.event,
          item.event_name,
          item.type
        );
        const note = pickFirstNonEmpty(item.note, item.description, item.message, item.reason, item.detail);
        const actor = pickFirstNonEmpty(item.actor_name, item.user_name, item.operator_name, item.created_by_name, item.by);

        if (!hasMeaningfulValue(at) && !hasMeaningfulValue(action) && !hasMeaningfulValue(note) && !hasMeaningfulValue(actor)) {
          continue;
        }

        records.push({
          at,
          action,
          note,
          actor,
        });
      }
    }

    return records.slice(0, 20);
  });

  const networkSummary = computed(() => {
    const summary = networkData.value?.summary || {};
    return {
      depth: toInteger(summary.depth, toInteger(filters.depth, 5)),
      totalNodes: toInteger(summary.total_nodes, Array.isArray(networkData.value?.nodes) ? networkData.value.nodes.length : 0),
      allRoots: Boolean(summary.all_roots),
      rootNodes: toInteger(summary.root_nodes, 0),
    };
  });

  function isLineageRow(nodeId) {
    return selectedLineageSet.value.has(toInteger(nodeId, 0));
  }

  function parseDateInput(value, mode = "exact") {
    const raw = String(value || "").trim();

    if (!raw) {
      return null;
    }

    const parsed = new Date(raw);

    if (Number.isNaN(parsed.getTime())) {
      return null;
    }

    if (mode === "start") {
      parsed.setHours(0, 0, 0, 0);
    } else if (mode === "end") {
      parsed.setHours(23, 59, 59, 999);
    }

    return parsed;
  }

  function normalizeOrderRecord(order, sourceType = "") {
    if (!order || typeof order !== "object") {
      return null;
    }

    const id = toInteger(order.id, 0);
    const orderCode = String(order.order_code || "").trim();

    return {
      ...order,
      id: id > 0 ? id : null,
      order_code: orderCode,
      source_type: sourceType,
      total: toNumber(order.total, 0),
      status: String(order.status || "").trim(),
      payment_status: String(order.payment_status || "").trim(),
      commission_status: String(order.commission_status || "").trim(),
      created_at: order.created_at || null,
      customer: order.customer && typeof order.customer === "object" ? order.customer : {},
      affiliate: order.affiliate && typeof order.affiliate === "object" ? order.affiliate : {},
    };
  }

  async function openOrderDetail(order, sourceType = "") {
    const normalized = normalizeOrderRecord(order, sourceType);

    if (!normalized) {
      return;
    }

    selectedOrder.value = normalized;
    selectedOrderTrace.value = null;
    selectedOrderFullDetail.value = null;
    orderDetailError.value = "";
    orderDetailModalVisible.value = true;

    const identifier = normalized.id ? String(normalized.id) : normalized.order_code;

    if (!identifier) {
      return;
    }

    orderDetailLoading.value = true;

    const headers = getRequestHeaders();

    const [orderDetailResponse, orderTraceResponse] = await Promise.allSettled([
      axios.get(buildApiUrl(`/senci/orders/${encodeURIComponent(identifier)}`), { headers }),
      axios.get(buildApiUrl(`/senci/affiliate/orders/${encodeURIComponent(identifier)}/trace`), { headers }),
    ]);

    if (orderDetailResponse.status === "fulfilled") {
      selectedOrderFullDetail.value = extractApiPayload(orderDetailResponse.value.data);
    }

    if (orderTraceResponse.status === "fulfilled") {
      selectedOrderTrace.value = extractApiPayload(orderTraceResponse.value.data);
    }

    if (orderDetailResponse.status === "rejected" && orderTraceResponse.status === "rejected") {
      orderDetailError.value = getErrorMessage(orderTraceResponse.reason, "Không thể tải chi tiết đơn hàng.");
    } else if (orderDetailResponse.status === "rejected" || orderTraceResponse.status === "rejected") {
      orderDetailError.value = "Đã tải được một phần dữ liệu. Một số thông tin chi tiết đơn hàng chưa hiển thị đầy đủ.";
    }

    orderDetailLoading.value = false;
  }

  function matchesRelationFilter(nodeId) {
    const relation = String(filters.relation || "all").trim().toLowerCase();
    const selectedId = toInteger(selectedNodeId.value, 0);
    const normalizedNodeId = toInteger(nodeId, 0);

    if (relation === "all" || normalizedNodeId <= 0) {
      return true;
    }

    if (selectedId <= 0) {
      return false;
    }

    if (relation === "self") {
      return normalizedNodeId === selectedId;
    }

    if (relation === "upline") {
      return selectedLineageSet.value.has(normalizedNodeId);
    }

    if (relation === "downline") {
      return selectedDownlineSet.value.has(normalizedNodeId);
    }

    if (relation === "related") {
      return relatedNodeIdSet.value.has(normalizedNodeId);
    }

    return true;
  }

  function matchesNodeFilters(node) {
    if (!node) {
      return false;
    }

    const searchKeyword = String(filters.search || "").trim().toLowerCase();
    const fromDate = parseDateInput(filters.joinedFromDate, "start");
    const toDate = parseDateInput(filters.joinedToDate, "end");
    const normalizedStatus = String(node.affiliate_status || "").trim().toLowerCase();
    const normalizedRole = String(node.role || "").trim().toLowerCase();
    const nodeType = String(filters.nodeType || "all").trim().toLowerCase();

    if (!matchesRelationFilter(node.id)) {
      return false;
    }

    if (searchKeyword) {
      const searchableText = [
        String(node.full_name || "").toLowerCase(),
        String(node.email || "").toLowerCase(),
        String(node.referral_code || "").toLowerCase(),
        String(node.id || "").toLowerCase(),
      ].join(" ");

      if (!searchableText.includes(searchKeyword)) {
        return false;
      }
    }

    if (filters.status !== "all" && normalizedStatus !== String(filters.status || "").trim().toLowerCase()) {
      return false;
    }

    if (filters.role !== "all" && normalizedRole !== String(filters.role || "").trim().toLowerCase()) {
      return false;
    }

    if (nodeType === "has-children" && (!Array.isArray(node.children) || node.children.length === 0)) {
      return false;
    }

    if (nodeType === "leaf" && Array.isArray(node.children) && node.children.length > 0) {
      return false;
    }

    if (fromDate || toDate) {
      const joinedAt = parseDateInput(node.joined_at, "exact");

      if (!joinedAt) {
        return false;
      }

      if (fromDate && joinedAt < fromDate) {
        return false;
      }

      if (toDate && joinedAt > toDate) {
        return false;
      }
    }

    return true;
  }

  function hasActiveLocalFilters() {
    return (
      String(filters.search || "").trim().length > 0 ||
      String(filters.status || "all") !== "all" ||
      String(filters.role || "all") !== "all" ||
      String(filters.nodeType || "all") !== "all" ||
      String(filters.relation || "all") !== "all" ||
      String(filters.joinedFromDate || "").trim() !== "" ||
      String(filters.joinedToDate || "").trim() !== ""
    );
  }

  function formatStatusLabel(value) {
    const normalized = normalizeLookupKey(value);

    if (!normalized) {
      return "Chưa rõ";
    }

    const labels = {
      active: "Đang hoạt động",
      pending: "Chờ duyệt",
      approved: "Đã duyệt",
      awaiting_confirmation: "Chờ xác nhận",
      awaiting_payment: "Chờ thanh toán",
      pending_payment: "Chờ thanh toán",
      confirmed: "Đã xác nhận",
      rejected: "Từ chối",
      inactive: "Ngưng hoạt động",
      unpaid: "Chưa thanh toán",
      payment_pending: "Thanh toán chờ xử lý",
      payment_failed: "Thanh toán thất bại",
      partially_paid: "Thanh toán một phần",
      partially_refunded: "Hoàn tiền một phần",
      refunded: "Đã hoàn tiền",
      canceled: "Đã hủy",
      cancelled: "Đã hủy",
      cancel: "Đã hủy",
      processing: "Đang xử lý",
      packing: "Đang đóng gói",
      packaged: "Đã đóng gói",
      shipping: "Đang giao hàng",
      shipped: "Đã bàn giao vận chuyển",
      in_transit: "Đang vận chuyển",
      ready_to_ship: "Sẵn sàng giao",
      ready_for_pickup: "Sẵn sàng nhận hàng",
      picked_up: "Đã nhận hàng",
      delivered: "Đã giao hàng",
      return_requested: "Yêu cầu trả hàng",
      returned: "Đã trả hàng",
      paid: "Đã thanh toán",
      payment_received: "Đã nhận thanh toán",
      payment_confirmed: "Xác nhận thanh toán",
      completed: "Hoàn tất",
      on_hold: "Tạm giữ",
      created: "Đã tạo",
      order_created: "Đã tạo đơn",
      updated: "Đã cập nhật",
      order_updated: "Đã cập nhật đơn",
      assigned: "Đã phân công",
      shipped_out: "Đã xuất kho",
      delivery_failed: "Giao hàng thất bại",
      refunded_completed: "Đã hoàn tiền",
      payout_created: "Đã tạo chi trả",
      payout_completed: "Đã chi trả",
      eligible: "Đủ điều kiện",
      not_eligible: "Không đủ điều kiện",
      not_applicable: "Không áp dụng",
      direct: "Trực tiếp",
      indirect: "Gián tiếp",
      success: "Thành công",
      failed: "Thất bại",
      expired: "Hết hạn",
      locked: "Đã khóa",
    };

    if (labels[normalized]) {
      return labels[normalized];
    }

    const rawValue = String(value || "").trim();
    if (!rawValue) {
      return "Chưa rõ";
    }

    if (containsVietnameseText(rawValue)) {
      return rawValue;
    }

    return "Không xác định";
  }

  function formatRoleLabel(value) {
    const normalized = String(value || "").trim().toLowerCase();

    if (!normalized) {
      return "Người dùng";
    }

    const labels = {
      affiliate: "Cộng tác viên",
      admin: "Quản trị viên",
      customer: "Khách hàng",
      user: "Người dùng",
    };

    return labels[normalized] || normalized.replace(/_/g, " ");
  }

  function formatShippingMethodLabel(value, fallbackLabel = "") {
    const normalized = normalizeLookupKey(value);

    if (!normalized) {
      return fallbackLabel || "--";
    }

    const labels = {
      delivery: "Giao hàng tận nơi",
      store_pickup: "Nhận tại cửa hàng",
      pickup: "Nhận tại cửa hàng",
      pickup_point: "Nhận tại điểm lấy hàng",
      standard: "Giao tiêu chuẩn",
      express: "Giao nhanh",
      same_day: "Giao trong ngày",
    };

    return labels[normalized] || fallbackLabel || "Phương thức khác";
  }

  function formatPaymentMethodLabel(value, fallbackLabel = "") {
    const normalized = normalizeLookupKey(value);

    if (!normalized) {
      return fallbackLabel || "--";
    }

    const labels = {
      cod: "Thanh toán khi nhận hàng",
      cash_on_delivery: "Thanh toán khi nhận hàng",
      bank_transfer: "Chuyển khoản ngân hàng",
      bank: "Chuyển khoản ngân hàng",
      vnpay: "VNPay",
      momo: "Ví MoMo",
      zalopay: "ZaloPay",
      shopeepay: "ShopeePay",
      payoo: "Payoo",
      stripe: "Stripe",
      paypal: "PayPal",
      onepay: "OnePay",
      wallet: "Ví điện tử",
      credit_card: "Thẻ tín dụng",
      debit_card: "Thẻ ghi nợ",
      atm: "Thẻ ATM nội địa",
      cash: "Tiền mặt",
    };

    return labels[normalized] || fallbackLabel || "Phương thức khác";
  }

  function formatOrderSourceLabel(value) {
    const normalized = String(value || "").trim().toLowerCase();

    if (normalized === "purchased") {
      return "Đơn mua";
    }

    if (normalized === "referred") {
      return "Đơn giới thiệu";
    }

    return "Đơn hàng";
  }

  function statusBadgeClass(value) {
    const normalized = normalizeLookupKey(value);

    if (
      ["active", "approved", "paid", "completed", "confirmed", "delivered", "shipped", "success", "eligible"].includes(
        normalized
      )
    ) {
      return "bg-success-subtle text-success";
    }

    if (
      [
        "pending",
        "processing",
        "awaiting_confirmation",
        "awaiting_payment",
        "pending_payment",
        "payment_pending",
        "shipping",
        "in_transit",
        "packing",
        "ready_to_ship",
        "ready_for_pickup",
        "picked_up",
        "on_hold",
        "partially_paid",
      ].includes(normalized)
    ) {
      return "bg-warning-subtle text-warning";
    }

    if (
      [
        "rejected",
        "inactive",
        "canceled",
        "cancelled",
        "failed",
        "payment_failed",
        "returned",
        "return_requested",
        "expired",
        "not_eligible",
      ].includes(normalized)
    ) {
      return "bg-danger-subtle text-danger";
    }

    return "bg-secondary-subtle text-secondary";
  }

  function roleBadgeClass(value) {
    const normalized = String(value || "").trim().toLowerCase();

    if (normalized === "admin") {
      return "bg-primary-subtle text-primary";
    }

    if (normalized === "affiliate") {
      return "bg-info-subtle text-info";
    }

    return "bg-secondary-subtle text-secondary";
  }

  function ensureNodePathExpanded(nodeId) {
    if (!treeContext.value) {
      return;
    }

    const nextExpanded = new Set(expandedIds.value);
    const { nodeMap } = treeContext.value;

    let currentId = toInteger(nodeId, 0);
    const guard = new Set();

    while (currentId > 0 && !guard.has(currentId)) {
      guard.add(currentId);
      nextExpanded.add(currentId);

      const currentNode = nodeMap.get(currentId);
      if (!currentNode || !currentNode.parent_id || currentNode.parent_id === currentId) {
        break;
      }

      currentId = currentNode.parent_id;
    }

    expandedIds.value = nextExpanded;
  }

  function initializeExpandedNodes() {
    if (!treeContext.value) {
      expandedIds.value = new Set();
      return;
    }

    const nextExpanded = new Set([treeContext.value.rootId]);

    for (const node of treeContext.value.nodeMap.values()) {
      if (toInteger(node.level_distance, 0) <= 1) {
        nextExpanded.add(node.id);
      }
    }

    expandedIds.value = nextExpanded;
  }

  function toggleNode(nodeId) {
    const normalizedId = toInteger(nodeId, 0);
    if (normalizedId <= 0) {
      return;
    }

    const nextExpanded = new Set(expandedIds.value);

    if (nextExpanded.has(normalizedId)) {
      nextExpanded.delete(normalizedId);
    } else {
      nextExpanded.add(normalizedId);
    }

    expandedIds.value = nextExpanded;
  }

  function expandAllNodes() {
    if (!treeContext.value) {
      return;
    }

    const nextExpanded = new Set();
    for (const nodeId of treeContext.value.nodeMap.keys()) {
      nextExpanded.add(nodeId);
    }

    expandedIds.value = nextExpanded;
  }

  function collapseAllNodes() {
    if (!treeContext.value) {
      return;
    }

    expandedIds.value = new Set([treeContext.value.rootId]);
  }

  async function loadCustomerTrace(customerId) {
    const normalizedCustomerId = toInteger(customerId, 0);

    if (normalizedCustomerId <= 0) {
      selectedTrace.value = null;
      return;
    }

    detailLoading.value = true;
    detailError.value = "";

    try {
      const response = await axios.get(buildApiUrl(`/senci/affiliate/customers/${normalizedCustomerId}/trace`), {
        headers: getRequestHeaders(),
        params: {
          depth: toInteger(filters.depth, 5),
          include_orders: true,
          orders_limit: 10,
        },
      });

      selectedTrace.value = extractApiPayload(response.data);
    } catch (error) {
      detailError.value = getErrorMessage(error, "Không thể tải chi tiết người dùng cộng tác viên.");
      selectedTrace.value = null;
    } finally {
      detailLoading.value = false;
    }
  }

  async function loadNetworkTree({ preserveSelection = true } = {}) {
    networkLoading.value = true;
    networkError.value = "";

    try {
      const useAllRoots = Boolean(filters.allRoots);
      const normalizedRootId = useAllRoots ? 0 : toInteger(filters.rootCustomerId, 0);
      const normalizedDepth = Math.min(25, Math.max(1, toInteger(filters.depth, 5)));
      const normalizedSearch = String(filters.search || "").trim();

      const response = await axios.get(buildApiUrl("/senci/affiliate/network/tree"), {
        headers: getRequestHeaders(),
        params: {
          root_customer_id: normalizedRootId > 0 ? normalizedRootId : undefined,
          all_roots: useAllRoots ? 1 : undefined,
          depth: normalizedDepth,
          search: normalizedSearch || undefined,
        },
      });

      const payload = extractApiPayload(response.data);
      const rootNode = normalizeNode(payload?.root, 0);

      if (!rootNode) {
        throw new Error("API không trả về nút gốc hợp lệ cho cộng tác viên.");
      }

      const nodes = (Array.isArray(payload?.nodes) ? payload.nodes : [])
        .map((node) => normalizeNode(node, 1))
        .filter(Boolean);
      const payloadSummary = payload?.summary || {};
      const isSystemScope = Boolean(payloadSummary?.all_roots);

      networkData.value = {
        root: rootNode,
        summary: payloadSummary,
        nodes,
        lineage: Array.isArray(payload?.lineage) ? payload.lineage : [],
      };

      initializeExpandedNodes();

      const availableIds = new Set([rootNode.id, ...nodes.map((node) => node.id)]);
      let nextSelectedId = preserveSelection ? toInteger(selectedNodeId.value, 0) : 0;

      if (nextSelectedId <= 0 || !availableIds.has(nextSelectedId)) {
        nextSelectedId = rootNode.id;
      }

      if (isSystemScope && nextSelectedId === rootNode.id) {
        const firstRealNodeId = toInteger(nodes[0]?.id, 0);
        if (firstRealNodeId > 0) {
          nextSelectedId = firstRealNodeId;
        }
      }

      selectedNodeId.value = nextSelectedId;
      ensureNodePathExpanded(nextSelectedId);

      if (isSystemScope && nextSelectedId === rootNode.id) {
        selectedTrace.value = null;
        detailError.value = "";
      } else {
        await loadCustomerTrace(nextSelectedId);
      }
    } catch (error) {
      networkError.value = getErrorMessage(error, "Không thể tải danh sách cộng tác viên.");
      networkData.value = { root: null, summary: {}, nodes: [], lineage: [] };
      selectedNodeId.value = null;
      selectedTrace.value = null;
      expandedIds.value = new Set();
    } finally {
      networkLoading.value = false;
    }
  }

  function handleSelectRow(row) {
    const rowId = toInteger(row?.id, 0);

    if (rowId <= 0) {
      return;
    }

    selectedNodeId.value = rowId;
    ensureNodePathExpanded(rowId);

    const isVirtualSystemRoot =
      Boolean(networkSummary.value?.allRoots) &&
      rowId === toInteger(treeContext.value?.rootId, 0) &&
      String(row?.role || "").trim().toLowerCase() === "system";

    if (isVirtualSystemRoot) {
      selectedTrace.value = null;
      detailError.value = "";
      return;
    }

    loadCustomerTrace(rowId);
  }

  function setSelectedAsRoot() {
    const id = toInteger(selectedNodeId.value, 0);
    const selectedRole = String(selectedNode.value?.role || "").trim().toLowerCase();

    if (id <= 0 || selectedRole === "system") {
      return;
    }

    filters.allRoots = false;
    filters.rootCustomerId = String(id);
    loadNetworkTree({ preserveSelection: false });
  }

  function setTreeView(mode) {
    treeViewMode.value = mode === "btree" ? "btree" : "list";
  }

  function handleApplyFilters() {
    if (filters.allRoots) {
      filters.rootCustomerId = "";
    }

    loadNetworkTree({ preserveSelection: true });
  }

  function handleResetFilters() {
    filters.rootCustomerId = "";
    filters.allRoots = true;
    filters.depth = 5;
    filters.search = "";
    filters.status = "all";
    filters.role = "all";
    filters.nodeType = "all";
    filters.relation = "all";
    filters.joinedFromDate = "";
    filters.joinedToDate = "";
    focusRelatedOnly.value = false;
    loadNetworkTree({ preserveSelection: false });
  }

  onMounted(() => {
    loadNetworkTree({ preserveSelection: false });
  });
</script>

<template>
  <Layout>
    <PageHeader :title="title" :items="items" />

    <BRow class="g-3">
      <BCol cols="12">
        <BCard no-body>
          <BCardBody>
            <BRow class="g-2 align-items-end">
              <BCol md="3">
                <label class="form-label mb-1">ID người dùng</label>
                <BFormInput v-model="filters.rootCustomerId" type="number" min="1"
                  :placeholder="filters.allRoots ? 'Đang xem toàn hệ thống' : 'Lọc theo ID'"
                  :disabled="filters.allRoots" @keyup.enter="handleApplyFilters" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Số lượng cấp độ</label>
                <BFormSelect v-model="filters.depth" :options="depthOptions" />
              </BCol>
              <BCol md="4">
                <label class="form-label mb-1">Lọc theo người dùng</label>
                <BFormInput v-model="filters.search" placeholder="Tên, email, mã giới thiệu"
                  @keyup.enter="handleApplyFilters" />
              </BCol>
              <BCol md="3" class="d-flex gap-2">
                <BButton variant="primary" class="w-100" :disabled="networkLoading" @click="handleApplyFilters">
                  <i class="ri-filter-3-line me-1"></i>
                  Tải dữ liệu
                </BButton>
                <BButton variant="light" class="w-100" :disabled="networkLoading" @click="handleResetFilters">
                  Đặt lại
                </BButton>
              </BCol>
            </BRow>
            <BRow class="g-2 align-items-end mt-1">
              <BCol md="2">
                <label class="form-label mb-1">Trạng thái cộng tác viên</label>
                <BFormSelect v-model="filters.status" :options="statusFilterOptions" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Vai trò</label>
                <BFormSelect v-model="filters.role" :options="roleFilterOptions" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Loại hiển thị</label>
                <BFormSelect v-model="filters.nodeType" :options="nodeTypeFilterOptions" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Quan hệ với người đang chọn</label>
                <BFormSelect v-model="filters.relation" :options="relationFilterOptions" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Ngày tham gia từ</label>
                <BFormInput v-model="filters.joinedFromDate" type="date" />
              </BCol>
              <BCol md="2">
                <label class="form-label mb-1">Ngày tham gia đến</label>
                <BFormInput v-model="filters.joinedToDate" type="date" />
              </BCol>
            </BRow>
            <div class="mt-3 d-flex flex-wrap gap-3 small text-muted">
              <span>
                <strong>Số cấp:</strong>
                {{ formatNumberValue(networkSummary.totalNodes) }}
              </span>
              <span>
                <strong>Phạm vi:</strong>
                {{ networkSummary.allRoots ? "Toàn hệ thống" : "Một nhánh" }}
                <template v-if="networkSummary.allRoots && networkSummary.rootNodes > 0">
                  ({{ formatNumberValue(networkSummary.rootNodes) }} root)
                </template>
              </span>
              <span v-if="networkData.root">
                <strong>Đang chọn:</strong>
                {{ networkData.root.full_name || `Người dùng #${networkData.root.id}` }}
              </span>
            </div>
          </BCardBody>
        </BCard>
      </BCol>

      <BCol xl="7">
        <BCard no-body class="h-100">
          <BCardHeader class="d-flex justify-content-between align-items-center">
            <div>
              <BCardTitle class="mb-0">Tổng quan</BCardTitle>
              <small class="text-muted">
                Bấm vào để xem chi tiết người dùng
                <template v-if="focusRelatedOnly"> · Đang lọc liên quan: {{ relatedNodeIdSet.size }} nút</template>
              </small>
            </div>
            <div class="d-flex gap-2 flex-wrap justify-content-end">
              <div class="btn-group btn-group-sm" role="group" aria-label="Chế độ hiển thị">
                <BButton size="sm" :variant="treeViewMode === 'list' ? 'primary' : 'soft-primary'"
                  @click="setTreeView('list')">
                  Danh sách
                </BButton>
                <BButton size="sm" :variant="treeViewMode === 'btree' ? 'primary' : 'soft-primary'"
                  @click="setTreeView('btree')">
                  Xem nhánh
                </BButton>
              </div>
              <BFormCheckbox v-model="focusRelatedOnly" switch class="focus-related-toggle" :disabled="!selectedNodeId">
                Chỉ xem người liên quan
              </BFormCheckbox>
              <template v-if="treeViewMode === 'list'">
                <BButton size="sm" variant="soft-primary" @click="expandAllNodes">Mở hết</BButton>
                <BButton size="sm" variant="soft-secondary" @click="collapseAllNodes">Thu gọn</BButton>
              </template>
            </div>
          </BCardHeader>
          <BCardBody class="p-0">
            <div v-if="networkError" class="p-3">
              <BAlert show variant="danger" class="mb-0">{{ networkError }}</BAlert>
            </div>

            <div v-else-if="networkLoading" class="p-5 text-center text-muted">
              <BSpinner small class="me-2" />
              Đang tải danh sách cộng tác viên...
            </div>

            <div v-else-if="!visibleRows.length" class="p-5 text-center text-muted">Không có dữ liệu cộng tác viên.
            </div>

            <div v-else-if="treeViewMode === 'list'" class="affiliate-tree-scroll">
              <div v-for="row in visibleRows" :key="row.id" class="affiliate-tree-row d-flex align-items-start gap-2"
                :class="{ 'is-selected': row.isSelected, 'is-lineage': isLineageRow(row.id) }"
                :style="{ paddingLeft: `${12 + row.depth * 22}px` }" @click="handleSelectRow(row)">
                <button v-if="row.hasChildren" class="btn btn-sm btn-icon btn-ghost-secondary tree-toggle-btn"
                  @click.stop="toggleNode(row.id)">
                  <i :class="row.isExpanded ? 'ri-arrow-down-s-line' : 'ri-arrow-right-s-line'"></i>
                </button>
                <span v-else class="affiliate-tree-dot"></span>

                <div class="flex-grow-1 overflow-hidden">
                  <div class="d-flex align-items-center flex-wrap gap-2">
                    <span class="fw-semibold text-truncate">{{ row.full_name || `Người dùng #${row.id}` }}</span>
                    <span class="badge bg-info-subtle text-info-emphasis">Cấp {{ row.level_distance }}</span>
                    <span class="badge" :class="statusBadgeClass(row.affiliate_status)">
                      {{ formatStatusLabel(row.affiliate_status) }}
                    </span>
                    <span class="badge" :class="roleBadgeClass(row.role)">
                      {{ formatRoleLabel(row.role) }}
                    </span>
                  </div>
                  <div class="text-muted small text-truncate">
                    #{{ row.id }} · {{ row.email || "--" }} · Mã GT: {{ row.referral_code || "--" }}
                  </div>
                </div>
              </div>
            </div>

            <div v-else class="affiliate-tree-scroll">
              <div class="affiliate-btree-board p-2">
                <div v-for="levelItem in btreeLevels" :key="`level-${levelItem.level}`" class="btree-level-row">
                  <div class="btree-level-head">
                    <span class="badge bg-primary-subtle text-primary-emphasis">Cấp {{ levelItem.level }}</span>
                    <span class="text-muted small">{{ formatNumberValue(levelItem.nodes.length) }} người</span>
                  </div>

                  <div class="btree-level-nodes">
                    <button v-for="node in levelItem.nodes" :key="`btree-node-${node.id}`" type="button"
                      class="btree-node-card" :class="{ 'is-selected': node.isSelected, 'is-lineage': node.isLineage }"
                      @click="handleSelectRow(node)">
                      <div class="btree-node-title">
                        {{ node.full_name || `Người dùng #${node.id}` }}
                      </div>
                      <div class="btree-node-meta">#{{ node.id }} · Mã GT: {{ node.referral_code || "--" }}</div>
                      <div class="btree-node-meta text-truncate">{{ node.email || "--" }}</div>
                      <div class="d-flex align-items-center gap-1 flex-wrap mt-1">
                        <span class="badge" :class="statusBadgeClass(node.affiliate_status)">
                          {{ formatStatusLabel(node.affiliate_status) }}
                        </span>
                        <span class="badge" :class="roleBadgeClass(node.role)">
                          {{ formatRoleLabel(node.role) }}
                        </span>
                        <span class="badge bg-info-subtle text-info-emphasis">
                          {{ node.childCount }} con
                        </span>
                      </div>
                      <div v-if="node.parentName" class="btree-node-parent text-truncate">
                        Cấp trên trực tiếp: {{ node.parentName }}
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </BCardBody>
        </BCard>
      </BCol>

      <BCol xl="5">
        <BCard no-body class="h-100">
          <BCardHeader class="d-flex justify-content-between align-items-center">
            <div>
              <BCardTitle class="mb-0">Chi tiết người dùng</BCardTitle>
              <small class="text-muted">Cấp trên, cấp dưới, hoa hồng, đơn hàng</small>
            </div>
            <BButton size="sm" variant="soft-primary" :disabled="!selectedNodeId" @click="setSelectedAsRoot">
              Lọc theo người dùng đang chọn
            </BButton>
          </BCardHeader>
          <BCardBody class="affiliate-detail-scroll">
            <div v-if="detailError" class="mb-3">
              <BAlert show variant="danger" class="mb-0">{{ detailError }}</BAlert>
            </div>

            <div v-if="detailLoading" class="py-4 text-center text-muted">
              <BSpinner small class="me-2" />
              Đang tải chi tiết người dùng...
            </div>

            <div v-else-if="!detailCustomer" class="py-5 text-center text-muted">Chọn một người ở bên trái để xem chi
              tiết.
            </div>

            <div v-else class="d-flex flex-column gap-3">
              <div class="p-3 border rounded-3 bg-light-subtle">
                <div class="d-flex align-items-center justify-content-between gap-2">
                  <h5 class="mb-0">{{ detailCustomer.full_name || `Người dùng #${detailCustomer.id}` }}</h5>
                  <span class="badge" :class="statusBadgeClass(detailCustomer.affiliate_status)">
                    {{ formatStatusLabel(detailCustomer.affiliate_status) }}
                  </span>
                </div>
                <div class="small text-muted mt-2">
                  #{{ detailCustomer.id }} · {{ detailCustomer.email || "--" }} · Mã GT:
                  {{ detailCustomer.referral_code || "--" }}
                </div>
                <div class="small text-muted">
                  Vai trò: {{ formatRoleLabel(detailCustomer.role) }} · ID cấp trên: {{ detailCustomer.parent_id || "--"
                  }}
                </div>
                <div class="small text-muted">
                  Ngày tham gia:
                  {{ detailCustomer.affiliate_requested_at ? formatDateTimeValue(detailCustomer.affiliate_requested_at)
                    : "--"
                  }}
                </div>
              </div>

              <div>
                <div class="fw-semibold mb-2">Cấp trên</div>
                <div v-if="detailLineage.length" class="affiliate-lineage-wrap">
                  <template v-for="(member, index) in detailLineage" :key="`${member.id}-${index}`">
                    <span class="badge bg-secondary-subtle text-secondary">
                      {{ member.full_name || `#${member.id}` }}
                    </span>
                    <i v-if="index < detailLineage.length - 1" class="ri-arrow-right-s-line text-muted"></i>
                  </template>
                </div>
                <div v-else class="small text-muted">Không có dữ liệu cấp trên.</div>
              </div>

              <div>
                <div class="fw-semibold mb-2">Cấp dưới (xem nhanh)</div>
                <div v-if="detailDownlinePreview.length" class="d-flex flex-column gap-1">
                  <div v-for="item in detailDownlinePreview" :key="`downline-${item.id}`"
                    class="d-flex align-items-center justify-content-between gap-2 small border rounded px-2 py-1">
                    <div class="text-truncate">
                      {{ item.full_name || `#${item.id}` }}
                      <span class="text-muted">({{ item.email || "--" }})</span>
                    </div>
                    <span class="badge bg-info-subtle text-info-emphasis">Cấp {{ item.level_distance || 0 }}</span>
                  </div>
                </div>
                <div v-else class="small text-muted">Không có dữ liệu cấp dưới.</div>
              </div>

              <div>
                <div class="fw-semibold mb-2">Hoa hồng</div>
                <BRow class="g-2">
                  <BCol cols="6">
                    <div class="border rounded-3 p-2">
                      <div class="small text-muted">Tổng hoa hồng</div>
                      <div class="fw-semibold">{{ formatCurrencyValue(detailCommissions.total_amount || 0) }}</div>
                    </div>
                  </BCol>
                  <BCol cols="6">
                    <div class="border rounded-3 p-2">
                      <div class="small text-muted">Đang chờ</div>
                      <div class="fw-semibold">{{ formatCurrencyValue(detailCommissions.pending_amount || 0) }}</div>
                    </div>
                  </BCol>
                  <BCol cols="6">
                    <div class="border rounded-3 p-2">
                      <div class="small text-muted">Trực tiếp</div>
                      <div class="fw-semibold">{{ formatCurrencyValue(detailCommissions.direct_amount || 0) }}</div>
                    </div>
                  </BCol>
                  <BCol cols="6">
                    <div class="border rounded-3 p-2">
                      <div class="small text-muted">Gián tiếp</div>
                      <div class="fw-semibold">{{ formatCurrencyValue(detailCommissions.indirect_amount || 0) }}</div>
                    </div>
                  </BCol>
                </BRow>
              </div>

              <div>
                <div class="fw-semibold mb-2">Đơn hàng</div>
                <div class="small text-muted mb-1">Mua gần nhất: {{ detailOrders.purchased?.length || 0 }}</div>
                <div v-if="purchasedOrders.length" class="d-flex flex-column gap-1 mb-2">
                  <button v-for="order in purchasedOrders" :key="`purchased-${order.id}`" type="button"
                    class="order-detail-trigger small border rounded px-2 py-1 d-flex justify-content-between gap-2"
                    @click="openOrderDetail(order, 'purchased')">
                    <span class="text-truncate">{{ order.order_code || `#${order.id}` }}</span>
                    <span class="d-flex align-items-center gap-2">
                      <span>{{ formatCurrencyValue(order.total || 0) }}</span>
                      <i class="ri-eye-line"></i>
                    </span>
                  </button>
                </div>
                <div v-else class="small text-muted mb-2">Không có đơn mua.</div>

                <div class="small text-muted mb-1">Giới thiệu gần nhất: {{ detailOrders.referred?.length || 0 }}</div>
                <div v-if="referredOrders.length" class="d-flex flex-column gap-1">
                  <button v-for="order in referredOrders" :key="`referred-${order.id}`" type="button"
                    class="order-detail-trigger small border rounded px-2 py-1 d-flex justify-content-between gap-2"
                    @click="openOrderDetail(order, 'referred')">
                    <span class="text-truncate">{{ order.order_code || `#${order.id}` }}</span>
                    <span class="d-flex align-items-center gap-2">
                      <span>{{ formatCurrencyValue(order.total || 0) }}</span>
                      <i class="ri-eye-line"></i>
                    </span>
                  </button>
                </div>
                <div v-else class="small text-muted">Không có đơn được giới thiệu.</div>
              </div>
            </div>
          </BCardBody>
        </BCard>
      </BCol>
    </BRow>

    <AffiliateOrderDetailModal
      v-model="orderDetailModalVisible"
      :order-detail-error="orderDetailError"
      :selected-order-detail="selectedOrderDetail"
      :order-detail-loading="orderDetailLoading"
      :selected-order-summary="selectedOrderSummary"
      :selected-order-payment-detail="selectedOrderPaymentDetail"
      :selected-order-recipient="selectedOrderRecipient"
      :selected-order-metadata-rows="selectedOrderMetadataRows"
      :selected-order-items="selectedOrderItems"
      :selected-order-timeline="selectedOrderTimeline"
      :status-badge-class="statusBadgeClass"
      :format-status-label="formatStatusLabel"
      :format-order-source-label="formatOrderSourceLabel"
      :format-text-value="formatTextValue"
      :format-date-time-value="formatDateTimeValue"
      :format-currency-value="formatCurrencyValue"
      :format-number-value="formatNumberValue"
      :format-shipping-method-label="formatShippingMethodLabel"
      :format-payment-method-label="formatPaymentMethodLabel"
    />
  </Layout>
</template>

<style scoped>
.affiliate-tree-scroll {
  max-height: calc(100vh - 280px);
  overflow: auto;
}

.affiliate-tree-row {
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
  cursor: pointer;
  padding-top: 10px;
  padding-bottom: 10px;
  padding-right: 12px;
  transition: background-color 0.15s ease;
}

.affiliate-tree-row:hover {
  background: rgba(13, 110, 253, 0.06);
}

.affiliate-tree-row.is-selected {
  background: rgba(13, 110, 253, 0.12);
}

.affiliate-tree-row.is-lineage:not(.is-selected) {
  background: rgba(25, 135, 84, 0.08);
}

.tree-toggle-btn {
  width: 24px;
  height: 24px;
  padding: 0;
}

.affiliate-tree-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #adb5bd;
  margin-top: 8px;
  margin-left: 8px;
  flex: 0 0 auto;
}

.focus-related-toggle {
  margin: 0;
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border: 1px solid rgba(108, 117, 125, 0.25);
  border-radius: 8px;
  background: #fff;
  font-size: 0.82rem;
}

.order-detail-trigger {
  width: 100%;
  text-align: left;
  background: #fff;
  border-color: rgba(0, 0, 0, 0.12);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.order-detail-trigger:hover {
  border-color: rgba(13, 110, 253, 0.45);
  box-shadow: 0 0 0 2px rgba(13, 110, 253, 0.1);
}

.affiliate-btree-board {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btree-level-row {
  border: 1px solid rgba(13, 110, 253, 0.12);
  border-radius: 10px;
  padding: 10px;
  background: rgba(13, 110, 253, 0.03);
}

.btree-level-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.btree-level-nodes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px;
}

.btree-node-card {
  width: 100%;
  text-align: left;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  background: #ffffff;
  padding: 8px;
  transition: all 0.15s ease;
}

.btree-node-card:hover {
  border-color: rgba(13, 110, 253, 0.45);
  box-shadow: 0 0 0 2px rgba(13, 110, 253, 0.1);
}

.btree-node-card.is-selected {
  border-color: rgba(13, 110, 253, 0.8);
  box-shadow: 0 0 0 2px rgba(13, 110, 253, 0.2);
}

.btree-node-card.is-lineage:not(.is-selected) {
  border-color: rgba(25, 135, 84, 0.6);
  box-shadow: 0 0 0 2px rgba(25, 135, 84, 0.15);
}

.btree-node-title {
  font-weight: 600;
  font-size: 0.92rem;
  line-height: 1.2rem;
}

.btree-node-meta {
  color: #6c757d;
  font-size: 0.78rem;
  line-height: 1rem;
}

.btree-node-parent {
  margin-top: 4px;
  color: #6c757d;
  font-size: 0.74rem;
}

.affiliate-detail-scroll {
  max-height: calc(100vh - 280px);
  overflow: auto;
}

.affiliate-lineage-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
