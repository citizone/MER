"use client";
import React, { useState } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// MER sidebar menu (FE-02).
// One entry per MER business area; every leaf points at a /mer/<section>
// placeholder route (shared "đang phát triển" screen) until the FE-05..FE-15
// screens land. Item shape matches the Velzon VerticalLayout consumer:
// { label, isHeader } | { id, label, icon, link } |
// { id, label, icon, link, stateVariables, click, subItems[] }.
// Labels are Vietnamese; i18next renders unknown keys verbatim.
// ─────────────────────────────────────────────────────────────────────────────

const Navdata = () => {
  const [isCatalog, setIsCatalog] = useState<boolean>(false);
  const [isSales, setIsSales] = useState<boolean>(false);
  const [isFinance, setIsFinance] = useState<boolean>(false);
  const [isSupply, setIsSupply] = useState<boolean>(false);
  const [isPeople, setIsPeople] = useState<boolean>(false);
  const [isChannels, setIsChannels] = useState<boolean>(false);
  const [isIndustry, setIsIndustry] = useState<boolean>(false);
  const [isGrowth, setIsGrowth] = useState<boolean>(false);
  const [isReports, setIsReports] = useState<boolean>(false);
  const [isSystem, setIsSystem] = useState<boolean>(false);

  const [iscurrentState, setIscurrentState] = useState("Dashboard");

  function updateIconSidebar(e: any) {
    if (e && e.target && e.target.getAttribute("sub-items")) {
      const ul: any = document.getElementById("two-column-menu");
      const iconItems: any = ul.querySelectorAll(".nav-icon.active");
      let activeIconItems = [...iconItems];
      activeIconItems.forEach(item => {
        item.classList.remove("active");
        var id = item.getAttribute("sub-items");
        const getID = document.getElementById(id) as HTMLElement;
        if (getID) getID.classList.remove("show");
      });
    }
  }

  const groupClick =
    (
      open: boolean,
      setOpen: (v: boolean) => void,
      name: string
    ) =>
    (e: any) => {
      e.preventDefault();
      setOpen(!open);
      setIscurrentState(name);
      updateIconSidebar(e);
    };

  const menuItems: any = [
    {
      label: "Tổng quan",
      isHeader: true,
    },
    {
      id: "dashboard",
      label: "Dashboard",
      icon: "ri-dashboard-2-line",
      link: "/dashboard",
    },
    {
      label: "Vận hành bán hàng",
      isHeader: true,
    },
    {
      id: "catalog",
      label: "Catalog & PIM",
      icon: "ri-archive-line",
      link: "/#",
      stateVariables: isCatalog,
      click: groupClick(isCatalog, setIsCatalog, "Catalog"),
      subItems: [
        {
          id: "catalog-products",
          label: "Sản phẩm & biến thể",
          link: "/mer/catalog",
          parentId: "catalog",
        },
        {
          id: "catalog-pim",
          label: "PIM — thuộc tính & nội dung",
          link: "/mer/pim",
          parentId: "catalog",
        },
        {
          id: "catalog-seo",
          label: "SEO sản phẩm",
          link: "/mer/product-seo",
          parentId: "catalog",
        },
      ],
    },
    {
      id: "sales",
      label: "POS & Bán hàng",
      icon: "ri-store-2-line",
      link: "/#",
      stateVariables: isSales,
      click: groupClick(isSales, setIsSales, "Sales"),
      subItems: [
        {
          id: "sales-pos",
          label: "POS bán hàng",
          link: "/mer/pos",
          parentId: "sales",
        },
        {
          id: "sales-trade-in",
          label: "Thu cũ đổi mới",
          link: "/mer/trade-in",
          parentId: "sales",
        },
        {
          id: "sales-orders",
          label: "Đơn hàng & đổi trả",
          link: "/mer/orders",
          parentId: "sales",
        },
      ],
    },
    {
      id: "crm",
      label: "CRM — Khách hàng",
      icon: "ri-team-line",
      link: "/mer/crm",
    },
    {
      label: "Tài chính & kho",
      isHeader: true,
    },
    {
      id: "finance",
      label: "Tài chính — Kế toán",
      icon: "ri-money-dollar-circle-line",
      link: "/#",
      stateVariables: isFinance,
      click: groupClick(isFinance, setIsFinance, "Finance"),
      subItems: [
        {
          id: "finance-accounting",
          label: "Kế toán",
          link: "/mer/accounting",
          parentId: "finance",
        },
        {
          id: "finance-receivables",
          label: "Công nợ & trả góp",
          link: "/mer/finance",
          parentId: "finance",
        },
      ],
    },
    {
      id: "supply",
      label: "Mua hàng — Kho",
      icon: "ri-truck-line",
      link: "/#",
      stateVariables: isSupply,
      click: groupClick(isSupply, setIsSupply, "Supply"),
      subItems: [
        {
          id: "supply-purchasing",
          label: "Mua hàng",
          link: "/mer/purchasing",
          parentId: "supply",
        },
        {
          id: "supply-warehouse",
          label: "Kho vận (WMS)",
          link: "/mer/warehouse",
          parentId: "supply",
        },
        {
          id: "supply-inventory",
          label: "Tồn kho",
          link: "/mer/inventory",
          parentId: "supply",
        },
      ],
    },
    {
      label: "Con người & kênh bán",
      isHeader: true,
    },
    {
      id: "people",
      label: "Nhân sự",
      icon: "ri-user-settings-line",
      link: "/#",
      stateVariables: isPeople,
      click: groupClick(isPeople, setIsPeople, "People"),
      subItems: [
        {
          id: "people-hrm",
          label: "Nhân sự & lương",
          link: "/mer/hrm",
          parentId: "people",
        },
        {
          id: "people-performance",
          label: "Hiệu suất",
          link: "/mer/performance",
          parentId: "people",
        },
        {
          id: "people-projects",
          label: "Dự án & công việc",
          link: "/mer/projects",
          parentId: "people",
        },
        {
          id: "people-approvals",
          label: "Tài liệu & phê duyệt",
          link: "/mer/approvals",
          parentId: "people",
        },
      ],
    },
    {
      id: "channels",
      label: "Omnichannel & B2B",
      icon: "ri-global-line",
      link: "/#",
      stateVariables: isChannels,
      click: groupClick(isChannels, setIsChannels, "Channels"),
      subItems: [
        {
          id: "channels-omnichannel",
          label: "Omnichannel",
          link: "/mer/omnichannel",
          parentId: "channels",
        },
        {
          id: "channels-b2b",
          label: "Bán sỉ B2B",
          link: "/mer/b2b",
          parentId: "channels",
        },
        {
          id: "channels-delivery",
          label: "Giao hàng & COD",
          link: "/mer/delivery",
          parentId: "channels",
        },
      ],
    },
    {
      label: "Ngành & tăng trưởng",
      isHeader: true,
    },
    {
      id: "industry",
      label: "Industry",
      icon: "ri-building-2-line",
      link: "/#",
      stateVariables: isIndustry,
      click: groupClick(isIndustry, setIsIndustry, "Industry"),
      subItems: [
        {
          id: "industry-services",
          label: "Dịch vụ & đặt lịch",
          link: "/mer/services",
          parentId: "industry",
        },
        {
          id: "industry-fnb",
          label: "F&B & bếp",
          link: "/mer/fnb",
          parentId: "industry",
        },
        {
          id: "industry-manufacturing",
          label: "Sản xuất & chất lượng",
          link: "/mer/manufacturing",
          parentId: "industry",
        },
        {
          id: "industry-assets",
          label: "Tài sản & bảo trì",
          link: "/mer/assets",
          parentId: "industry",
        },
      ],
    },
    {
      id: "growth",
      label: "Marketing & Bảo hành",
      icon: "ri-megaphone-line",
      link: "/#",
      stateVariables: isGrowth,
      click: groupClick(isGrowth, setIsGrowth, "Growth"),
      subItems: [
        {
          id: "growth-marketing",
          label: "Marketing & khuyến mãi",
          link: "/mer/marketing",
          parentId: "growth",
        },
        {
          id: "growth-support",
          label: "Hỗ trợ & bảo hành",
          link: "/mer/support",
          parentId: "growth",
        },
      ],
    },
    {
      label: "Báo cáo & hệ thống",
      isHeader: true,
    },
    {
      id: "reports",
      label: "Báo cáo",
      icon: "ri-bar-chart-2-line",
      link: "/#",
      stateVariables: isReports,
      click: groupClick(isReports, setIsReports, "Reports"),
      subItems: [
        {
          id: "reports-reporting",
          label: "Báo cáo & cảnh báo",
          link: "/mer/reporting",
          parentId: "reports",
        },
        {
          id: "reports-bi",
          label: "BI & ngân sách",
          link: "/mer/bi",
          parentId: "reports",
        },
        {
          id: "reports-okr",
          label: "Chiến lược & OKR",
          link: "/mer/okr",
          parentId: "reports",
        },
        {
          id: "reports-executive",
          label: "Không gian điều hành",
          link: "/mer/executive",
          parentId: "reports",
        },
      ],
    },
    {
      id: "system",
      label: "Quản trị hệ thống",
      icon: "ri-settings-3-line",
      link: "/#",
      stateVariables: isSystem,
      click: groupClick(isSystem, setIsSystem, "System"),
      subItems: [
        {
          id: "system-user-accounts",
          label: "Người dùng & phân quyền",
          link: "/mer/user-accounts",
          parentId: "system",
        },
        {
          id: "system-audit",
          label: "Nhật ký & audit",
          link: "/mer/audit",
          parentId: "system",
        },
        {
          id: "system-integrations",
          label: "Tích hợp & hóa đơn",
          link: "/mer/integrations",
          parentId: "system",
        },
        {
          id: "system-automation",
          label: "Tự động hóa & API",
          link: "/mer/automation",
          parentId: "system",
        },
        {
          id: "system-governance",
          label: "Đa công ty",
          link: "/mer/governance",
          parentId: "system",
        },
        {
          id: "system-industry-packs",
          label: "Gói ngành (Industry packs)",
          link: "/mer/industry-packs",
          parentId: "system",
        },
      ],
    },
  ];

  return <React.Fragment>{menuItems}</React.Fragment>;
};

export default Navdata;
