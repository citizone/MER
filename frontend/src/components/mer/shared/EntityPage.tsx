"use client";

// ─────────────────────────────────────────────────────────────────────────────
// EntityPage — the no-popup admin standard (user decision 2026-12-21).
//
// Every add / view / edit / delete / business action in the MER admin is a
// full page, never a modal/popup/drawer. This shell renders its content as
// a page inside the admin layout (breadcrumb + back + title + card),
// hides the underlying list while open, and reflects the action in the
// URL as an entity route:
//   <list>/new            add
//   <list>/<id>           view/detail
//   <list>/<id>/edit      edit
//   <list>/<id>/delete    delete confirmation page
//   <list>/<id>/duplicate duplicate
//   <list>/bulk|import|export  bulk action / import / export pages
//   <list>/<id>/history   audit/history page
// The matching [...entity] route renders the same section, and the stored
// intent re-opens the exact form page after a reload in the same tab.
// Dropdown row-action menus stay as navigation menus only.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Button, Card, CardBody } from "reactstrap";
import { useTranslation } from "react-i18next";

export type EntityPageMode =
  | "new"
  | "view"
  | "edit"
  | "delete"
  | "duplicate"
  | "action"
  | "bulk"
  | "import"
  | "export"
  | "history";

const INTENT_KEY = "mer-entity-page-intent";

export interface EntityPageIntent {
  listPath: string;
  mode: EntityPageMode;
  entityId?: string;
  title: string;
}

export function entityPathFor(
  listPath: string,
  mode: EntityPageMode,
  entityId?: string
): string {
  const base = listPath.replace(/\/+$/, "");
  // Encode the id as ONE segment: an id containing "/", "?" or "#"
  // (slug-like ids) must not reshape the route or smuggle a query.
  const id = entityId ? encodeURIComponent(entityId) : undefined;
  if (mode === "new") return `${base}/new`;
  if (mode === "view") return id ? `${base}/${id}` : `${base}/view`;
  return id ? `${base}/${id}/${mode}` : `${base}/${mode}`;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // Malformed percent-encoding in a hand-typed URL must not crash
    // the route render; treat the raw segment as the id (lookup 404s).
    return segment;
  }
}

/** Parse an entity suffix (segments after the list route). */
export function parseEntitySegments(segments: string[]): {
  mode: EntityPageMode;
  entityId?: string;
} | null {
  if (segments.length === 0) return null;
  const [first, second] = segments;
  if (segments.length === 1) {
    if (first === "new") return { mode: "new" };
    if (first === "view" || first === "edit" || first === "delete" || first === "duplicate" || first === "action" || first === "bulk" || first === "import" || first === "export" || first === "history")
      return { mode: first };
    return { mode: "view", entityId: safeDecode(first) };
  }
  if (segments.length === 2 && ["edit", "delete", "duplicate", "action", "view", "history"].includes(second)) {
    return { mode: second as EntityPageMode, entityId: safeDecode(first) };
  }
  return null;
}

const ENTITY_MODES: EntityPageMode[] = [
  "new",
  "view",
  "edit",
  "delete",
  "duplicate",
  "action",
];

export function readEntityIntent(): EntityPageIntent | null {
  try {
    const raw = sessionStorage.getItem(INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EntityPageIntent>;
    // Validate the shape: sessionStorage is same-tab writable by any
    // script, and a malformed intent must degrade to "no intent",
    // never crash a consumer or reopen an arbitrary path.
    if (
      typeof parsed.listPath !== "string" ||
      !parsed.listPath.startsWith("/") ||
      parsed.listPath.startsWith("//") ||
      !ENTITY_MODES.includes(parsed.mode as EntityPageMode)
    ) {
      return null;
    }
    return {
      listPath: parsed.listPath,
      mode: parsed.mode as EntityPageMode,
      entityId:
        typeof parsed.entityId === "string" ? parsed.entityId : undefined,
      title: typeof parsed.title === "string" ? parsed.title : "",
    };
  } catch {
    return null;
  }
}

let openCount = 0;

export interface EntityPageProps {
  isOpen: boolean;
  title: React.ReactNode;
  mode?: EntityPageMode;
  entityId?: string;
  /** Skip URL reflection (nested pickers inside an entity page). */
  nested?: boolean;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export function EntityPage({
  isOpen,
  title,
  mode = "action",
  entityId,
  nested = false,
  onClose,
  footer,
  children,
}: EntityPageProps) {
  const { t } = useTranslation();
  const pushedRef = useRef(false);
  const listPathRef = useRef<string>("");

  useEffect(() => {
    if (!isOpen) return;
    openCount += 1;
    document.body.classList.add("mer-entity-page-open");
    if (!nested && typeof window !== "undefined") {
      const segments = window.location.pathname.split("/").filter(Boolean);
      // List route = /modules/<module>/<section> or /mer/<section>.
      const listPath =
        segments[0] === "modules" && segments.length >= 3
          ? `/${segments.slice(0, 3).join("/")}`
          : segments[0] === "mer" && segments.length >= 2
            ? `/${segments.slice(0, 2).join("/")}`
            : window.location.pathname;
      listPathRef.current = listPath;
      const target = entityPathFor(listPath, mode, entityId);
      if (window.location.pathname !== target) {
        window.history.pushState({ merEntityPage: true }, "", target);
        pushedRef.current = true;
      }
      try {
        sessionStorage.setItem(
          INTENT_KEY,
          JSON.stringify({
            listPath,
            mode,
            entityId,
            title: typeof title === "string" ? title : "",
          } satisfies EntityPageIntent)
        );
      } catch {
        /* sessionStorage unavailable — page still works in-place */
      }
    }
    const onPop = () => onClose();
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      openCount = Math.max(0, openCount - 1);
      if (openCount === 0) {
        document.body.classList.remove("mer-entity-page-open");
        try {
          sessionStorage.removeItem(INTENT_KEY);
        } catch {
          /* ignore */
        }
      }
      if (pushedRef.current && typeof window !== "undefined") {
        pushedRef.current = false;
        if (window.location.pathname !== listPathRef.current) {
          window.history.replaceState(null, "", listPathRef.current);
        }
      }
    };
    // Re-run when the action changes while open (edit A -> edit B
    // without closing) so URL + stored intent never go stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode, entityId, nested]);

  if (!isOpen || typeof document === "undefined") return null;
  const host =
    document.querySelector(".page-content > .container-fluid") ??
    document.querySelector(".page-content") ??
    document.body;

  return createPortal(
    <div className="mer-entity-page-root">
      <nav aria-label={t("mer.common.breadcrumb")} className="mb-2">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item">
            <button
              type="button"
              className="btn btn-link p-0 text-decoration-none"
              onClick={onClose}
            >
              <i className="ri-arrow-left-line align-bottom me-1"></i>
              {t("mer.common.back")}
            </button>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            {title}
          </li>
        </ol>
      </nav>
      <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
        <h4 className="mb-0 flex-grow-1">{title}</h4>
        <Button color="light" size="sm" onClick={onClose}>
          <i className="ri-arrow-left-line align-bottom me-1"></i>
          {t("mer.common.back")}
        </Button>
      </div>
      <Card>
        <CardBody>
          {children}
          {footer && (
            <div className="d-flex gap-2 justify-content-end mt-4 pt-3 border-top flex-wrap">
              {footer}
            </div>
          )}
        </CardBody>
      </Card>
    </div>,
    host
  );
}
