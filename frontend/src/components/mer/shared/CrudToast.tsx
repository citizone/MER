"use client";

import React from "react";
import { ToastContainer, toast } from "react-toastify";
import { userFacingErrorText } from "@/lib/mer/api";

// ─────────────────────────────────────────────────────────────────────────────
// WS-D toast feedback, same setup as the Velzon template_admin list
// screens (react-toastify, top-right, no close button). Mount
// <CrudToastContainer /> once per section view; call notifySuccess /
// notifyError after mutations instead of inline success banners.
// ─────────────────────────────────────────────────────────────────────────────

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

/** Accepts an API error (localized) or a ready Vietnamese message. */
export function notifyError(
  error: unknown,
  fallback: string = "Đã xảy ra lỗi, vui lòng thử lại."
) {
  toast.error(
    typeof error === "string" ? error : userFacingErrorText(error, fallback)
  );
}
