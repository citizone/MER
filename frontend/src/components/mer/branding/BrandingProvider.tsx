"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getOwnBranding, platformOrgId, type TenantBranding } from "@/lib/mer/platformAdmin";

// ─────────────────────────────────────────────────────────────────────────────
// Tenant branding application (frontend Phase 6 — FEA-42).
// Loads the signed-in organisation's branding from
// GET /orgs/:orgId/branding and applies it to the shell:
// - document.title becomes the tenant's app name
// - the Velzon CSS variables --vz-primary / --vz-secondary follow
//   the tenant's primary/accent colours
// - the Header renders the tenant logo + app name (via context)
// Saving a tenant's branding in the platform-admin screens
// dispatches a `mer:branding-updated` event, which re-applies
// instantly when the detail matches.
// When the endpoint is unavailable (API down, no org), the
// template defaults stay — branding is cosmetic, never blocking.
// ─────────────────────────────────────────────────────────────────────────────

const BrandingContext = createContext<TenantBranding | null>(null);

export const useTenantBranding = (): TenantBranding | null => useContext(BrandingContext);

const hexToRgb = (hex: string): string | null => {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
};

const applyBranding = (branding: TenantBranding) => {
  if (typeof document === "undefined") return;
  document.title = branding.appName;
  const root = document.documentElement;
  // Tenant branding is a business setting (Settings module), so it may
  // tint primary/secondary — but set the -rgb companions too, otherwise
  // rgba() surfaces (soft buttons, active menu) keep the MER wood tint
  // while solid surfaces change, splitting the palette in two.
  if (branding.primaryColor) {
    root.style.setProperty("--vz-primary", branding.primaryColor);
    const rgb = hexToRgb(branding.primaryColor);
    if (rgb) root.style.setProperty("--vz-primary-rgb", rgb);
  }
  if (branding.accentColor) {
    root.style.setProperty("--vz-secondary", branding.accentColor);
    const rgb = hexToRgb(branding.accentColor);
    if (rgb) root.style.setProperty("--vz-secondary-rgb", rgb);
  }
};

const BrandingProvider = ({ children }: { children: React.ReactNode }) => {
  const [branding, setBranding] = useState<TenantBranding | null>(null);

  const load = useCallback(async () => {
    try {
      const orgId = platformOrgId();
      if (!orgId) return;
      const data = await getOwnBranding(orgId);
      setBranding(data);
      applyBranding(data);
    } catch {
      // Branding is cosmetic: keep template defaults on any failure.
    }
  }, []);

  useEffect(() => {
    void load();
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<TenantBranding>).detail;
      if (detail) {
        setBranding(detail);
        applyBranding(detail);
      } else {
        void load();
      }
    };
    window.addEventListener("mer:branding-updated", onUpdated);
    return () => window.removeEventListener("mer:branding-updated", onUpdated);
  }, [load]);

  return <BrandingContext.Provider value={branding}>{children}</BrandingContext.Provider>;
};

export default BrandingProvider;
