"use client";

import React, { useEffect } from "react";
import { StoreProvider } from "@/providers";
import { Toaster, toast } from "react-hot-toast";
// Initialise i18next (vi default / en) before any screen renders so
// useTranslation() works everywhere and language switches re-render.
import i18n from "@/components/Common/data/i18n";

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  // Same stale-language guard as CrudToast: visible toasts keep the
  // language they were raised in, so clear them on a switch.
  useEffect(() => {
    const dismiss = () => toast.dismiss();
    i18n.on("languageChanged", dismiss);
    return () => {
      i18n.off("languageChanged", dismiss);
    };
  }, []);
  return (
    <StoreProvider>
      {children}
      <Toaster position="top-right" />
    </StoreProvider>
  );
}
