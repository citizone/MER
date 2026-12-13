"use client";

import React from "react";
import {
  AbandonedCartScreen,
  CartDashboardScreen,
  CartListScreenExport,
  CheckoutDashboardScreen,
  CheckoutSessionsScreen,
} from "./CartCheckout";
import { OrdersDashboardScreen, OrdersListScreen } from "./Orders";
import {
  TransactionsDashboardScreen,
  TransactionsListScreen,
} from "./Transactions";
import {
  CouponsScreen,
  FlashSalesScreen,
  PromotionsDashboardScreen,
  PromotionsScreen,
  ShippingMethodsScreen,
  ShippingTaxDashboardScreen,
  ShippingZonesScreen,
  TaxClassesScreen,
} from "./ShippingPromotions";
import {
  CompareScreen,
  ReviewsDashboardScreen,
  ReviewsListScreen,
  WishlistScreen,
} from "./Reviews";

// Dedicated Velzon screens for the seven Botble-style commerce modules.
// Every sidebar section dispatches explicitly below; hidden derived
// sections (track/quote/tax/products/orders-of-transactions) keep the
// generic real-data fallback via the section-coverage registry.
export default function CommerceSection({
  module,
  section,
}: {
  module: string;
  section: string;
}) {
  if (module === "commerce-cart") {
    if (section === "dashboard") return <CartDashboardScreen />;
    if (section === "carts") return <CartListScreenExport />;
    if (section === "abandoned") return <AbandonedCartScreen />;
  }
  if (module === "commerce-checkout") {
    if (section === "dashboard") return <CheckoutDashboardScreen />;
    if (section === "sessions") return <CheckoutSessionsScreen />;
  }
  if (module === "commerce-orders") {
    if (section === "dashboard") return <OrdersDashboardScreen />;
    if (section === "orders") return <OrdersListScreen />;
  }
  if (module === "commerce-transactions") {
    if (section === "dashboard") return <TransactionsDashboardScreen />;
    if (section === "transactions") return <TransactionsListScreen />;
    // Per-order transactions surface (hidden from sidebar).
    if (section === "orders") return <TransactionsListScreen />;
  }
  if (module === "commerce-shipping-tax") {
    if (section === "dashboard") return <ShippingTaxDashboardScreen />;
    if (section === "zones") return <ShippingZonesScreen />;
    if (section === "methods") return <ShippingMethodsScreen />;
    if (section === "tax-classes") return <TaxClassesScreen />;
  }
  if (module === "commerce-promotions") {
    if (section === "dashboard") return <PromotionsDashboardScreen />;
    if (section === "coupons") return <CouponsScreen />;
    if (section === "promotions") return <PromotionsScreen />;
    if (section === "flash-sales") return <FlashSalesScreen />;
  }
  if (module === "commerce-reviews") {
    if (section === "dashboard") return <ReviewsDashboardScreen />;
    if (section === "reviews") return <ReviewsListScreen />;
    if (section === "wishlist") return <WishlistScreen />;
    if (section === "compare") return <CompareScreen />;
  }
  return null;
}
