"use client";

import React from "react";
import { StoreProvider } from "@/providers";
import { Toaster } from "react-hot-toast";
// Initialise i18next (vi default / en) before any screen renders so
// useTranslation() works everywhere and language switches re-render.
import "@/components/Common/data/i18n";

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StoreProvider>
      {children}
      <Toaster position="top-right" />
    </StoreProvider>
  );
}
