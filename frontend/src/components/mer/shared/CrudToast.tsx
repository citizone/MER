"use client";

import React from "react";
import { ToastContainer, toast } from "react-toastify";
import { userFacingErrorText } from "@/lib/mer/api";
import i18n from "@/components/Common/data/i18n";

// ─────────────────────────────────────────────────────────────────────────────
// WS-D toast feedback, same setup as the Velzon template_admin list
// screens (react-toastify, top-right, no close button). Mount
// <CrudToastContainer /> once per section view; call notifySuccess /
// notifyError after mutations instead of inline success banners.
// ─────────────────────────────────────────────────────────────────────────────

// A toast's message is resolved in the language active when it was
// raised; it cannot re-translate in place. Clear any visible toast on
// a language switch instead of leaving stale-language feedback on
// screen — the next toast renders in the new language.
i18n.on("languageChanged", () => toast.dismiss());

export function CrudToastContainer() {
  return (
    <ToastContainer
      position="top-right"
      autoClose={3000}
      hideProgressBar={false}
      newestOnTop
      closeOnClick
      rtl={false}
      pauseOnFocusLoss
      draggable
      pauseOnHover
      theme="colored"
      closeButton={false}
      limit={3}
    />
  );
}

export function notifySuccess(message: string) {
  toast.success(message);
}

/** Accepts an API error (localised) or a ready localised message. */
export function notifyError(error: unknown, fallback?: string) {
  toast.error(
    typeof error === "string" ? error : userFacingErrorText(error, fallback)
  );
}
