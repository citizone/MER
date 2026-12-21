"use client";

import React from "react";
import {
  notificationTimeMs,
  type NotificationCategory,
  type NotificationItem,
  type NotificationSeverity,
} from "@/lib/mer/notifications";

// Shared presentation for notifications (header dropdown + admin module):
// Velzon avatar/icon chips coloured by severity, icon by category, and
// localised relative time. All copy resolves through mer.notifications.*.

export const CATEGORY_ICONS: Record<NotificationCategory, string> = {
  system: "bx bx-cog",
  order: "bx bx-cart",
  inventory: "bx bx-package",
  finance: "bx bx-wallet",
  approval: "bx bx-badge-check",
  mention: "bx bx-at",
  message: "bx bx-message-square-dots",
  alert: "bx bx-bell",
};

/** Bootstrap/Velzon colour token per severity. */
export const SEVERITY_COLORS: Record<NotificationSeverity, string> = {
  info: "info",
  success: "success",
  warning: "warning",
  critical: "danger",
};

type Translate = (key: string, options?: Record<string, unknown>) => string;

export function relativeTimeLabel(
  t: Translate,
  value: NotificationItem["createdAt"]
): string {
  const at = notificationTimeMs(value);
  if (at === null) return "";
  const diffMs = Date.now() - at;
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return t("mer.notifications.justNow");
  if (minutes < 60)
    return t("mer.notifications.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("mer.notifications.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 30) return t("mer.notifications.daysAgo", { count: days });
  return new Date(at).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Actor avatar when the notification carries one, otherwise the
 * category icon chip tinted by severity (Velzon notification-item look).
 */
export function NotificationAvatar({ item }: { item: NotificationItem }) {
  if (item.actorAvatarUrl) {
    return (
      // Actor avatars come from the API (arbitrary host), so a plain img
      // is used instead of next/image with its remote-host allowlist.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={item.actorAvatarUrl}
        className="me-3 rounded-circle avatar-xs flex-shrink-0"
        height={32}
        width={32}
        alt={item.actorName ?? ""}
      />
    );
  }
  const color = SEVERITY_COLORS[item.severity] ?? "info";
  return (
    <div className="avatar-xs me-3 flex-shrink-0">
      <span
        className={`avatar-title bg-${color}-subtle text-${color} rounded-circle fs-16`}
      >
        <i className={CATEGORY_ICONS[item.category] ?? "bx bx-bell"}></i>
      </span>
    </div>
  );
}
