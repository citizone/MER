"use client";

import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StatusBadge } from "@/components/mer/shared/CrudDataTable";
import CatalogPicker, {
  type CatalogPickerMode,
} from "@/components/mer/shared/CatalogPicker";
import type { CrudFormValues } from "@/components/mer/shared/CrudFormModal";
import {
  listCoupons,
  listFlashSales,
  listPromotions,
  listShippingMethods,
  listShippingZones,
  listTaxClasses,
  promotionsDashboard,
  shippingTaxDashboard,
  type Coupon,
  type FlashSale,
  type Promotion,
  type ShippingMethod,
  type ShippingZone,
  type TaxClass,
} from "@/lib/mer/commerce";
import {
  CommerceCrudView,
  CommerceDashboard,
  CommercePage,
  dateToMs,
  fmtNum,
  fmtTime,
  fmtVnd,
  msToDate,
  numOrNull,
  numOrZero,
  textOrNull,
  useCommerceOrgId,
  useDashboard,
} from "./shared";

const SHIP_MANAGE = "commerce-shipping-tax.manage";
const PROMO_MANAGE = "commerce-promotions.manage";

function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useTranslation();
  return (
    <StatusBadge color={active ? "success" : "secondary"}>
      {t(active ? "mer.commerce.active" : "mer.commerce.inactive")}
    </StatusBadge>
  );
}

type Translate = (key: string, options?: Record<string, unknown>) => string;

const activeField = (t: Translate) => ({
  name: "active",
  label: t("mer.commerce.active"),
  type: "checkbox" as const,
  col: 6,
});

const sortField = (t: Translate) => ({
  name: "sortOrder",
  label: t("mer.commerce.sortOrder"),
  type: "number" as const,
  col: 6,
});

// ── Shipping & tax ──────────────────────────────────────────────────────────

export function ShippingTaxDashboardScreen() {
  const { data, error, loading } = useDashboard(shippingTaxDashboard);
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-shipping-tax"
      titleKey="mer.menu.section.commerce-shipping-tax.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-map-pin-line",
                  color: "primary",
                  labelKey: "mer.commerce.ship.zones",
                  value: fmtNum(data.zones),
                  href: "/modules/commerce-shipping-tax/zones",
                },
                {
                  icon: "ri-truck-line",
                  color: "info",
                  labelKey: "mer.commerce.ship.methods",
                  value: fmtNum(data.methods),
                  href: "/modules/commerce-shipping-tax/methods",
                },
                {
                  icon: "ri-percent-line",
                  color: "warning",
                  labelKey: "mer.commerce.ship.taxClasses",
                  value: fmtNum(data.taxClasses),
                  href: "/modules/commerce-shipping-tax/tax-classes",
                },
                {
                  icon: "ri-gift-line",
                  color: "success",
                  labelKey: "mer.commerce.ship.freeMethods",
                  value: fmtNum(data.freeShippingMethods),
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.ship.activeZones",
                  value: fmtNum(data.activeZones),
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.ship.activeMethods",
                  value: fmtNum(data.activeMethods),
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.ship.activeTaxClasses",
                  value: fmtNum(data.activeTaxClasses),
                },
              ]
            : []
        }
      />
    </CommercePage>
  );
}

export function ShippingZonesScreen() {
  const { t } = useTranslation();
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-shipping-tax"
      titleKey="mer.menu.section.commerce-shipping-tax.zones"
    >
      <CommerceCrudView<ShippingZone>
        config={{
          module: "commerce-shipping-tax",
          resource: "zones",
          permission: SHIP_MANAGE,
          titleKey: "mer.commerce.ship.zones",
          addLabelKey: "mer.commerce.ship.addZone",
          load: orgId => listShippingZones(orgId),
          searchText: row => `${row.name} ${row.provinces.join(" ")}`,
          rowLabel: row => row.name,
          columns: [
            {
              key: "name",
              header: t("mer.commerce.ship.zoneName"),
              render: row => <span className="fw-medium">{row.name}</span>,
            },
            {
              key: "provinces",
              header: t("mer.commerce.ship.provinces"),
              render: row =>
                row.provinces.length > 0 ? row.provinces.join(", ") : "—",
            },
            {
              key: "active",
              header: t("mer.commerce.status"),
              render: row => <ActiveBadge active={row.active} />,
            },
            {
              key: "updatedAt",
              header: t("mer.commerce.updatedAt"),
              render: row => fmtTime(row.updatedAt),
            },
          ],
          fields: [
            {
              name: "name",
              label: t("mer.commerce.ship.zoneName"),
              required: true,
            },
            {
              name: "provinces",
              label: t("mer.commerce.ship.provinces"),
              type: "textarea",
              helpText: t("mer.commerce.ship.provincesHint"),
            },
            activeField(t),
            sortField(t),
          ],
          initialValues: row => ({
            name: row?.name ?? "",
            provinces: row?.provinces.join(", ") ?? "",
            active: row?.active ?? true,
            sortOrder: String(row?.sortOrder ?? 0),
          }),
          toBody: (values: CrudFormValues) => ({
            name: values.name,
            provinces:
              typeof values.provinces === "string"
                ? values.provinces
                    .split(",")
                    .map(province => province.trim())
                    .filter(Boolean)
                : [],
            active: values.active === true,
            sortOrder: numOrZero(values.sortOrder),
          }),
        }}
      />
    </CommercePage>
  );
}

export function ShippingMethodsScreen() {
  const { t } = useTranslation();
  const orgId = useCommerceOrgId();
  const [zones, setZones] = useState<ShippingZone[]>([]);
  useEffect(() => {
    if (!orgId) return;
    listShippingZones(orgId)
      .then(setZones)
      .catch(() => setZones([]));
  }, [orgId]);
  const zoneName = (zoneId: string | null) =>
    zoneId
      ? (zones.find(zone => zone.id === zoneId)?.name ?? "—")
      : t("mer.commerce.ship.nationwide");

  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-shipping-tax"
      titleKey="mer.menu.section.commerce-shipping-tax.methods"
    >
      <CommerceCrudView<ShippingMethod>
        config={{
          module: "commerce-shipping-tax",
          resource: "methods",
          permission: SHIP_MANAGE,
          titleKey: "mer.commerce.ship.methods",
          addLabelKey: "mer.commerce.ship.addMethod",
          load: id => listShippingMethods(id),
          searchText: row => `${row.name} ${zoneName(row.zoneId)}`,
          rowLabel: row => row.name,
          columns: [
            {
              key: "name",
              header: t("mer.commerce.ship.methodName"),
              render: row => <span className="fw-medium">{row.name}</span>,
            },
            {
              key: "zone",
              header: t("mer.commerce.ship.zone"),
              render: row => zoneName(row.zoneId),
            },
            {
              key: "kind",
              header: t("mer.commerce.ship.kind"),
              render: row =>
                t(`mer.commerce.shipKind.${row.kind}`, {
                  defaultValue: row.kind,
                }),
            },
            {
              key: "baseFeeVnd",
              header: t("mer.commerce.ship.baseFee"),
              render: row => fmtVnd(row.baseFeeVnd),
            },
            {
              key: "freeAboveVnd",
              header: t("mer.commerce.ship.freeAbove"),
              render: row => fmtVnd(row.freeAboveVnd),
            },
            {
              key: "active",
              header: t("mer.commerce.status"),
              render: row => <ActiveBadge active={row.active} />,
            },
          ],
          fields: [
            {
              name: "name",
              label: t("mer.commerce.ship.methodName"),
              required: true,
              col: 6,
            },
            {
              name: "zoneId",
              label: t("mer.commerce.ship.zone"),
              type: "select",
              col: 6,
              options: [
                { value: "", label: t("mer.commerce.ship.nationwide") },
                ...zones.map(zone => ({ value: zone.id, label: zone.name })),
              ],
            },
            {
              name: "kind",
              label: t("mer.commerce.ship.kind"),
              type: "select",
              required: true,
              col: 6,
              options: ["flat", "free", "weight", "order-value"].map(kind => ({
                value: kind,
                label: t(`mer.commerce.shipKind.${kind}`),
              })),
            },
            {
              name: "baseFeeVnd",
              label: t("mer.commerce.ship.baseFee"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "freeAboveVnd",
              label: t("mer.commerce.ship.freeAbove"),
              type: "number",
              min: 0,
              col: 6,
              validate: (value, values) =>
                values.kind === "free" && value.trim() === ""
                  ? t("mer.shared.validation.required", {
                      field: t("mer.commerce.ship.freeAbove").toLowerCase(),
                    })
                  : null,
            },
            {
              name: "perKgFeeVnd",
              label: t("mer.commerce.ship.perKgFee"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "minSubtotalVnd",
              label: t("mer.commerce.ship.minSubtotal"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "maxSubtotalVnd",
              label: t("mer.commerce.ship.maxSubtotal"),
              type: "number",
              min: 0,
              col: 6,
              validate: (value, values) =>
                value.trim() !== "" &&
                typeof values.minSubtotalVnd === "string" &&
                values.minSubtotalVnd.trim() !== "" &&
                Number(value) < Number(values.minSubtotalVnd)
                  ? t("mer.shared.validation.min", {
                      field: t("mer.commerce.ship.maxSubtotal"),
                      min: values.minSubtotalVnd,
                    })
                  : null,
            },
            {
              name: "estimatedDaysMin",
              label: t("mer.commerce.ship.daysMin"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "estimatedDaysMax",
              label: t("mer.commerce.ship.daysMax"),
              type: "number",
              min: 0,
              col: 6,
            },
            activeField(t),
            sortField(t),
          ],
          initialValues: row => ({
            name: row?.name ?? "",
            zoneId: row?.zoneId ?? "",
            kind: row?.kind ?? "flat",
            baseFeeVnd: String(row?.baseFeeVnd ?? 0),
            freeAboveVnd:
              row?.freeAboveVnd === null || row?.freeAboveVnd === undefined
                ? ""
                : String(row.freeAboveVnd),
            perKgFeeVnd:
              row?.perKgFeeVnd === null || row?.perKgFeeVnd === undefined
                ? ""
                : String(row.perKgFeeVnd),
            minSubtotalVnd:
              row?.minSubtotalVnd === null || row?.minSubtotalVnd === undefined
                ? ""
                : String(row.minSubtotalVnd),
            maxSubtotalVnd:
              row?.maxSubtotalVnd === null || row?.maxSubtotalVnd === undefined
                ? ""
                : String(row.maxSubtotalVnd),
            estimatedDaysMin:
              row?.estimatedDaysMin === null ||
              row?.estimatedDaysMin === undefined
                ? ""
                : String(row.estimatedDaysMin),
            estimatedDaysMax:
              row?.estimatedDaysMax === null ||
              row?.estimatedDaysMax === undefined
                ? ""
                : String(row.estimatedDaysMax),
            active: row?.active ?? true,
            sortOrder: String(row?.sortOrder ?? 0),
          }),
          toBody: (values: CrudFormValues) => ({
            name: values.name,
            zoneId: textOrNull(values.zoneId),
            kind: values.kind,
            baseFeeVnd: numOrZero(values.baseFeeVnd),
            freeAboveVnd: numOrNull(values.freeAboveVnd),
            perKgFeeVnd: numOrNull(values.perKgFeeVnd),
            minSubtotalVnd: numOrNull(values.minSubtotalVnd),
            maxSubtotalVnd: numOrNull(values.maxSubtotalVnd),
            estimatedDaysMin: numOrNull(values.estimatedDaysMin),
            estimatedDaysMax: numOrNull(values.estimatedDaysMax),
            active: values.active === true,
            sortOrder: numOrZero(values.sortOrder),
          }),
        }}
      />
    </CommercePage>
  );
}

export function TaxClassesScreen() {
  const { t } = useTranslation();
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-shipping-tax"
      titleKey="mer.menu.section.commerce-shipping-tax.tax-classes"
    >
      <CommerceCrudView<TaxClass>
        config={{
          module: "commerce-shipping-tax",
          resource: "tax-classes",
          permission: SHIP_MANAGE,
          titleKey: "mer.commerce.ship.taxClasses",
          addLabelKey: "mer.commerce.ship.addTaxClass",
          load: orgId => listTaxClasses(orgId),
          searchText: row => row.name,
          rowLabel: row => row.name,
          columns: [
            {
              key: "name",
              header: t("mer.commerce.ship.taxName"),
              render: row => <span className="fw-medium">{row.name}</span>,
            },
            {
              key: "ratePercent",
              header: t("mer.commerce.ship.taxRate"),
              render: row => `${row.ratePercent}%`,
            },
            {
              key: "provinceRates",
              header: t("mer.commerce.ship.provinceRates"),
              render: row =>
                row.provinceRates.length > 0
                  ? row.provinceRates
                      .map(rate => `${rate.province}: ${rate.ratePercent}%`)
                      .join(", ")
                  : "—",
            },
            {
              key: "active",
              header: t("mer.commerce.status"),
              render: row => <ActiveBadge active={row.active} />,
            },
          ],
          fields: [
            {
              name: "name",
              label: t("mer.commerce.ship.taxName"),
              required: true,
              col: 6,
            },
            {
              name: "ratePercent",
              label: t("mer.commerce.ship.taxRate"),
              type: "number",
              required: true,
              min: 0,
              max: 100,
              step: "0.01",
              col: 6,
            },
            {
              name: "provinceRates",
              label: t("mer.commerce.ship.provinceRates"),
              type: "textarea",
              helpText: t("mer.commerce.ship.provinceRatesHint"),
              validate: value => {
                if (!value.trim()) return null;
                const bad = value
                  .split("\n")
                  .map(line => line.trim())
                  .filter(Boolean)
                  .some(line => {
                    const [province, rate] = line.split("=");
                    return (
                      !province?.trim() ||
                      rate === undefined ||
                      Number.isNaN(Number(rate)) ||
                      Number(rate) < 0 ||
                      Number(rate) > 100
                    );
                  });
                return bad
                  ? t("mer.shared.validation.pattern", {
                      field: t("mer.commerce.ship.provinceRates"),
                    })
                  : null;
              },
            },
            activeField(t),
            sortField(t),
          ],
          initialValues: row => ({
            name: row?.name ?? "",
            ratePercent: String(row?.ratePercent ?? 0),
            provinceRates:
              row?.provinceRates
                .map(rate => `${rate.province}=${rate.ratePercent}`)
                .join("\n") ?? "",
            active: row?.active ?? true,
            sortOrder: String(row?.sortOrder ?? 0),
          }),
          toBody: (values: CrudFormValues) => ({
            name: values.name,
            ratePercent: Number(values.ratePercent),
            provinceRates:
              typeof values.provinceRates === "string"
                ? values.provinceRates
                    .split("\n")
                    .map(line => line.trim())
                    .filter(Boolean)
                    .map(line => {
                      const [province, rate] = line.split("=");
                      return {
                        province: (province ?? "").trim(),
                        ratePercent: Number(rate),
                      };
                    })
                : [],
            active: values.active === true,
            sortOrder: numOrZero(values.sortOrder),
          }),
        }}
      />
    </CommercePage>
  );
}

// ── Promotions ──────────────────────────────────────────────────────────────

export function PromotionsDashboardScreen() {
  const { data, error, loading } = useDashboard(promotionsDashboard);
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-promotions"
      titleKey="mer.menu.section.commerce-promotions.dashboard"
      error={error}
    >
      <CommerceDashboard
        loading={loading || !data}
        kpis={
          data
            ? [
                {
                  icon: "ri-coupon-3-line",
                  color: "primary",
                  labelKey: "mer.commerce.promo.coupons",
                  value: fmtNum(data.coupons),
                  href: "/modules/commerce-promotions/coupons",
                },
                {
                  icon: "ri-ticket-line",
                  color: "info",
                  labelKey: "mer.commerce.promo.redemptions",
                  value: fmtNum(data.redemptions),
                },
                {
                  icon: "ri-money-dollar-circle-line",
                  color: "success",
                  labelKey: "mer.commerce.promo.totalDiscount",
                  value: fmtVnd(data.totalDiscountVnd),
                },
                {
                  icon: "ri-flashlight-line",
                  color: "warning",
                  labelKey: "mer.commerce.promo.activeFlashSales",
                  value: fmtNum(data.activeFlashSales),
                  href: "/modules/commerce-promotions/flash-sales",
                },
                {
                  icon: "ri-check-double-line",
                  color: "success",
                  labelKey: "mer.commerce.promo.activeCoupons",
                  value: fmtNum(data.activeCoupons),
                },
                {
                  icon: "ri-gift-line",
                  color: "primary",
                  labelKey: "mer.commerce.promo.activePromotions",
                  value: fmtNum(data.activePromotions),
                  href: "/modules/commerce-promotions/promotions",
                },
                {
                  icon: "ri-stack-line",
                  color: "info",
                  labelKey: "mer.commerce.promo.unitsRemaining",
                  value: fmtNum(data.flashSaleUnitsRemaining),
                },
                {
                  icon: "ri-time-line",
                  color: "danger",
                  labelKey: "mer.commerce.promo.endingSoon",
                  value: fmtNum(data.flashSalesEndingSoon),
                },
              ]
            : []
        }
      />
    </CommercePage>
  );
}

const windowFields = (t: Translate) => [
  {
    name: "startsAt",
    label: t("mer.commerce.startsAt"),
    type: "date" as const,
    col: 6,
  },
  {
    name: "endsAt",
    label: t("mer.commerce.endsAt"),
    type: "date" as const,
    col: 6,
    validate: (value: string, values: CrudFormValues) =>
      value &&
      typeof values.startsAt === "string" &&
      values.startsAt &&
      value < values.startsAt
        ? t("mer.shared.validation.min", {
            field: t("mer.commerce.endsAt"),
            min: values.startsAt,
          })
        : null,
  },
];

export function CouponsScreen() {
  const { t } = useTranslation();
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-promotions"
      titleKey="mer.menu.section.commerce-promotions.coupons"
    >
      <CommerceCrudView<Coupon>
        config={{
          module: "commerce-promotions",
          resource: "coupons",
          permission: PROMO_MANAGE,
          titleKey: "mer.commerce.promo.coupons",
          addLabelKey: "mer.commerce.promo.addCoupon",
          load: orgId => listCoupons(orgId),
          searchText: row => `${row.code} ${row.name ?? ""}`,
          rowLabel: row => row.code,
          columns: [
            {
              key: "code",
              header: t("mer.commerce.promo.couponCode"),
              render: row => <span className="fw-medium">{row.code}</span>,
            },
            {
              key: "discount",
              header: t("mer.commerce.promo.discountValue"),
              render: row =>
                row.discountType === "percent"
                  ? `${row.discountValue}%`
                  : fmtVnd(row.discountValue),
            },
            {
              key: "minSubtotalVnd",
              header: t("mer.commerce.promo.minSubtotal"),
              render: row => fmtVnd(row.minSubtotalVnd),
            },
            {
              key: "usedCount",
              header: t("mer.commerce.promo.usedCount"),
              render: row =>
                row.usageLimit
                  ? `${fmtNum(row.usedCount)} / ${fmtNum(row.usageLimit)}`
                  : fmtNum(row.usedCount),
            },
            {
              key: "window",
              header: t("mer.commerce.endsAt"),
              render: row => fmtTime(row.endsAt),
            },
            {
              key: "active",
              header: t("mer.commerce.status"),
              render: row => <ActiveBadge active={row.active} />,
            },
          ],
          fields: [
            {
              name: "code",
              label: t("mer.commerce.promo.couponCode"),
              required: true,
              col: 6,
              pattern: /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/,
            },
            { name: "name", label: t("mer.commerce.name"), col: 6 },
            {
              name: "discountType",
              label: t("mer.commerce.promo.discountType"),
              type: "select",
              required: true,
              col: 6,
              options: ["percent", "fixed"].map(type => ({
                value: type,
                label: t(`mer.commerce.discountType.${type}`),
              })),
            },
            {
              name: "discountValue",
              label: t("mer.commerce.promo.discountValue"),
              type: "number",
              required: true,
              min: 1,
              col: 6,
              validate: (value, values) =>
                values.discountType === "percent" && Number(value) > 100
                  ? t("mer.shared.validation.max", {
                      field: t("mer.commerce.promo.discountValue"),
                      max: 100,
                    })
                  : null,
            },
            {
              name: "minSubtotalVnd",
              label: t("mer.commerce.promo.minSubtotal"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "maxDiscountVnd",
              label: t("mer.commerce.promo.maxDiscount"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "usageLimit",
              label: t("mer.commerce.promo.usageLimit"),
              type: "number",
              min: 1,
              col: 6,
            },
            {
              name: "perCustomerLimit",
              label: t("mer.commerce.promo.perCustomerLimit"),
              type: "number",
              min: 1,
              col: 6,
            },
            ...windowFields(t),
            activeField(t),
          ],
          initialValues: row => ({
            code: row?.code ?? "",
            name: row?.name ?? "",
            discountType: row?.discountType ?? "percent",
            discountValue: String(row?.discountValue ?? ""),
            minSubtotalVnd: String(row?.minSubtotalVnd ?? 0),
            maxDiscountVnd:
              row?.maxDiscountVnd === null || row?.maxDiscountVnd === undefined
                ? ""
                : String(row.maxDiscountVnd),
            usageLimit:
              row?.usageLimit === null || row?.usageLimit === undefined
                ? ""
                : String(row.usageLimit),
            perCustomerLimit:
              row?.perCustomerLimit === null ||
              row?.perCustomerLimit === undefined
                ? ""
                : String(row.perCustomerLimit),
            startsAt: msToDate(row?.startsAt),
            endsAt: msToDate(row?.endsAt),
            active: row?.active ?? true,
          }),
          toBody: (values: CrudFormValues) => ({
            code:
              typeof values.code === "string"
                ? values.code.trim().toUpperCase()
                : values.code,
            name: textOrNull(values.name),
            discountType: values.discountType,
            discountValue: Number(values.discountValue),
            minSubtotalVnd: numOrZero(values.minSubtotalVnd),
            maxDiscountVnd: numOrNull(values.maxDiscountVnd),
            usageLimit: numOrNull(values.usageLimit),
            perCustomerLimit: numOrNull(values.perCustomerLimit),
            startsAt: dateToMs(values.startsAt),
            endsAt: dateToMs(values.endsAt),
            active: values.active === true,
          }),
        }}
      />
    </CommercePage>
  );
}

export function PromotionsScreen() {
  const { t } = useTranslation();
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-promotions"
      titleKey="mer.menu.section.commerce-promotions.promotions"
    >
      <CommerceCrudView<Promotion>
        config={{
          module: "commerce-promotions",
          resource: "promotions",
          permission: PROMO_MANAGE,
          titleKey: "mer.commerce.promo.promotions",
          addLabelKey: "mer.commerce.promo.addPromotion",
          load: orgId => listPromotions(orgId),
          searchText: row => row.name,
          rowLabel: row => row.name,
          columns: [
            {
              key: "name",
              header: t("mer.commerce.name"),
              render: row => <span className="fw-medium">{row.name}</span>,
            },
            {
              key: "kind",
              header: t("mer.commerce.promo.kind"),
              render: row =>
                t(`mer.commerce.promoKind.${row.kind}`, {
                  defaultValue: row.kind,
                }),
            },
            {
              key: "value",
              header: t("mer.commerce.promo.value"),
              render: row =>
                row.kind === "percent"
                  ? `${row.value}%`
                  : row.kind === "fixed"
                    ? fmtVnd(row.value)
                    : "—",
            },
            {
              key: "minSubtotalVnd",
              header: t("mer.commerce.promo.minSubtotal"),
              render: row => fmtVnd(row.minSubtotalVnd),
            },
            {
              key: "active",
              header: t("mer.commerce.status"),
              render: row => <ActiveBadge active={row.active} />,
            },
          ],
          fields: [
            {
              name: "name",
              label: t("mer.commerce.name"),
              required: true,
              col: 6,
            },
            {
              name: "kind",
              label: t("mer.commerce.promo.kind"),
              type: "select",
              required: true,
              col: 6,
              options: ["percent", "fixed", "free-shipping"].map(kind => ({
                value: kind,
                label: t(`mer.commerce.promoKind.${kind}`),
              })),
            },
            {
              name: "value",
              label: t("mer.commerce.promo.value"),
              type: "number",
              min: 0,
              col: 6,
              validate: (value, values) =>
                values.kind === "percent" && Number(value) > 100
                  ? t("mer.shared.validation.max", {
                      field: t("mer.commerce.promo.value"),
                      max: 100,
                    })
                  : null,
            },
            {
              name: "minSubtotalVnd",
              label: t("mer.commerce.promo.minSubtotal"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "maxDiscountVnd",
              label: t("mer.commerce.promo.maxDiscount"),
              type: "number",
              min: 0,
              col: 6,
            },
            {
              name: "scopeType",
              label: t("mer.commerce.promo.scopeType"),
              type: "select",
              col: 6,
              options: ["all", "product", "category", "brand", "variant"].map(
                scopeType => ({
                  value: scopeType,
                  label: t(`mer.commerce.promo.scope.${scopeType}`),
                })
              ),
            },
            {
              name: "scopeRefs",
              label: t("mer.commerce.promo.scopeRefs"),
              type: "custom",
              col: 12,
              visibleWhen: values => values.scopeType !== "all",
              render: ({ value, onChange, values, disabled }) => (
                <CatalogPicker
                  mode={
                    (values.scopeType === "all"
                      ? "product"
                      : values.scopeType) as CatalogPickerMode
                  }
                  value={value ? value.split(",").filter(Boolean) : []}
                  disabled={disabled}
                  onChange={refs => onChange(refs.join(","))}
                />
              ),
            },
            ...windowFields(t),
            activeField(t),
            sortField(t),
          ],
          initialValues: row => ({
            name: row?.name ?? "",
            kind: row?.kind ?? "percent",
            scopeType: row?.scope?.type ?? "all",
            scopeRefs: (row?.scope?.refs ?? []).join(","),
            value: String(row?.value ?? 0),
            minSubtotalVnd: String(row?.minSubtotalVnd ?? 0),
            maxDiscountVnd:
              row?.maxDiscountVnd === null || row?.maxDiscountVnd === undefined
                ? ""
                : String(row.maxDiscountVnd),
            startsAt: msToDate(row?.startsAt),
            endsAt: msToDate(row?.endsAt),
            active: row?.active ?? true,
            sortOrder: String(row?.sortOrder ?? 0),
          }),
          toBody: (values: CrudFormValues) => ({
            name: values.name,
            kind: values.kind,
            scope:
              values.scopeType && values.scopeType !== "all"
                ? {
                    type: values.scopeType,
                    refs: String(values.scopeRefs ?? "")
                      .split(",")
                      .filter(Boolean),
                  }
                : { type: "all", refs: [] },
            value: values.kind === "free-shipping" ? 0 : numOrZero(values.value),
            minSubtotalVnd: numOrZero(values.minSubtotalVnd),
            maxDiscountVnd: numOrNull(values.maxDiscountVnd),
            startsAt: dateToMs(values.startsAt),
            endsAt: dateToMs(values.endsAt),
            active: values.active === true,
            sortOrder: numOrZero(values.sortOrder),
          }),
        }}
      />
    </CommercePage>
  );
}

export function FlashSalesScreen() {
  const { t } = useTranslation();
  return (
    <CommercePage
      moduleTitleKey="mer.menu.module.commerce-promotions"
      titleKey="mer.menu.section.commerce-promotions.flash-sales"
    >
      <CommerceCrudView<FlashSale>
        config={{
          module: "commerce-promotions",
          resource: "flash-sales",
          permission: PROMO_MANAGE,
          titleKey: "mer.commerce.promo.flashSales",
          addLabelKey: "mer.commerce.promo.addFlashSale",
          load: orgId => listFlashSales(orgId),
          searchText: row => `${row.productName ?? ""} ${row.productId}`,
          rowLabel: row => row.productName ?? row.productId,
          columns: [
            {
              key: "product",
              header: t("mer.commerce.promo.productName"),
              render: row => (
                <span className="fw-medium">
                  {row.productName ?? row.productId}
                </span>
              ),
            },
            {
              key: "salePriceVnd",
              header: t("mer.commerce.promo.salePrice"),
              render: row => fmtVnd(row.salePriceVnd),
            },
            {
              key: "originalPriceVnd",
              header: t("mer.commerce.promo.originalPrice"),
              render: row => fmtVnd(row.originalPriceVnd),
            },
            {
              key: "sold",
              header: t("mer.commerce.promo.soldCount"),
              render: row =>
                `${fmtNum(row.soldCount)} / ${fmtNum(row.quantityLimit)}`,
            },
            {
              key: "endsAt",
              header: t("mer.commerce.endsAt"),
              render: row => fmtTime(row.endsAt),
            },
            {
              key: "active",
              header: t("mer.commerce.status"),
              render: row => <ActiveBadge active={row.active} />,
            },
          ],
          fields: [
            {
              name: "productId",
              label: t("mer.commerce.promo.productName"),
              type: "custom",
              required: true,
              col: 12,
              render: ({ value, onChange, disabled }) => (
                <CatalogPicker
                  mode="product"
                  multiple={false}
                  value={value ? [value] : []}
                  disabled={disabled}
                  onChange={refs => onChange(refs[0] ?? "")}
                />
              ),
            },
            {
              name: "variantSku",
              label: t("mer.commerce.promo.scope.variant"),
              type: "custom",
              col: 12,
              render: ({ value, onChange, disabled }) => (
                <CatalogPicker
                  mode="variant"
                  multiple={false}
                  value={value ? [value] : []}
                  disabled={disabled}
                  onChange={refs => onChange(refs[0] ?? "")}
                />
              ),
            },
            {
              name: "salePriceVnd",
              label: t("mer.commerce.promo.salePrice"),
              type: "number",
              required: true,
              min: 0,
              col: 6,
            },
            {
              name: "originalPriceVnd",
              label: t("mer.commerce.promo.originalPrice"),
              type: "number",
              min: 0,
              col: 6,
              validate: (value, values) =>
                value.trim() !== "" &&
                typeof values.salePriceVnd === "string" &&
                Number(value) < Number(values.salePriceVnd)
                  ? t("mer.shared.validation.min", {
                      field: t("mer.commerce.promo.originalPrice"),
                      min: values.salePriceVnd,
                    })
                  : null,
            },
            {
              name: "quantityLimit",
              label: t("mer.commerce.promo.quantityLimit"),
              type: "number",
              required: true,
              min: 1,
              col: 6,
            },
            ...windowFields(t),
            activeField(t),
          ],
          initialValues: row => ({
            productId: row?.productId ?? "",
            variantSku: row?.variantSku ?? "",
            salePriceVnd: String(row?.salePriceVnd ?? ""),
            originalPriceVnd:
              row?.originalPriceVnd === null ||
              row?.originalPriceVnd === undefined
                ? ""
                : String(row.originalPriceVnd),
            quantityLimit: String(row?.quantityLimit ?? ""),
            startsAt: msToDate(row?.startsAt),
            endsAt: msToDate(row?.endsAt),
            active: row?.active ?? true,
          }),
          toBody: (values: CrudFormValues) => ({
            productId: values.productId,
            variantSku: textOrNull(values.variantSku),
            salePriceVnd: Number(values.salePriceVnd),
            originalPriceVnd: numOrNull(values.originalPriceVnd),
            quantityLimit: Number(values.quantityLimit),
            startsAt: dateToMs(values.startsAt),
            endsAt: dateToMs(values.endsAt),
            active: values.active === true,
          }),
        }}
      />
    </CommercePage>
  );
}
