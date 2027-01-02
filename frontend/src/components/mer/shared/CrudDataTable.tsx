"use client";

import React, { useCallback, useMemo } from "react";
import {
  Button,
  Card,
  CardBody,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Input,
  Pagination,
  PaginationItem,
  PaginationLink,
  Spinner,
  Table,
  UncontrolledDropdown,
} from "reactstrap";
import { useTranslation } from "react-i18next";
import { WriteButton } from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// WS-D shared CRUD building blocks, following the Velzon template_admin
// list screens (apps-ecommerce-products / apps-crm-contacts): a card with
// a search box + primary "add" button in the header, a hover table with
// soft status badges and a per-row action dropdown (btn-soft-secondary),
// and Velzon pagination in the footer. Server-driven: the caller owns
// fetching, search text and page state; this component only renders.
// ─────────────────────────────────────────────────────────────────────────────

export interface CrudColumn<T> {
  key: string;
  header: React.ReactNode;
  render: (row: T) => React.ReactNode;
  className?: string;
  headerClassName?: string;
}

export interface CrudDataTableProps<T> {
  title?: string;
  columns: CrudColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  /** Total records across all pages (defaults to rows.length). */
  total?: number;
  page?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  onAdd?: () => void;
  /** Entity-page URL for add (…/new); renders the add button as a link
   *  so it is a real navigation (middle-click / copy link work). */
  addHref?: string;
  addLabel?: string;
  /** Extra toolbar controls (filters) rendered before the add button. */
  toolbar?: React.ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
  onRowClick?: (row: T) => void;
  selectedKey?: string | null;
  /** Row checkboxes for bulk actions (bulk itself is a separate page). */
  selectable?: boolean;
  selectedKeys?: string[];
  onSelectionChange?: (keys: string[]) => void;
  /** Rendered in the selection bar; typically opens the bulk page. */
  bulkBar?: React.ReactNode;
}

// Stable identities so memoised children / Popper do not re-initialise
// on every render (MER-017 list re-render trim).
const EMPTY_KEYS: string[] = [];
const POINTER_STYLE: React.CSSProperties = { cursor: "pointer" };
const ROW_ACTIONS_MODIFIERS = [
  { name: "offset", options: { offset: [0, 6] } },
  {
    name: "preventOverflow",
    options: { boundary: "viewport", padding: 8 },
  },
] as never;

function pageWindow(page: number, totalPages: number): number[] {
  const pages: number[] = [];
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  for (let p = start; p <= Math.min(totalPages, start + 4); p++) pages.push(p);
  return pages;
}

export function CrudDataTable<T>({
  title,
  columns,
  rows,
  rowKey,
  loading = false,
  total,
  page = 1,
  pageSize = 20,
  onPageChange,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  onAdd,
  addHref,
  addLabel,
  toolbar,
  emptyTitle,
  emptyHint,
  onRowClick,
  selectedKey,
  selectable = false,
  selectedKeys = EMPTY_KEYS,
  onSelectionChange,
  bulkBar,
}: CrudDataTableProps<T>) {
  const pageKeys = useMemo(() => rows.map(row => rowKey(row)), [rows, rowKey]);
  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);
  const pageKeySet = useMemo(() => new Set(pageKeys), [pageKeys]);
  const allPageSelected =
    pageKeys.length > 0 && pageKeys.every(key => selectedSet.has(key));
  const somePageSelected = pageKeys.some(key => selectedSet.has(key));
  const togglePage = useCallback(
    (checked: boolean) => {
      if (!onSelectionChange) return;
      onSelectionChange(
        checked
          ? [...new Set([...selectedKeys, ...pageKeys])]
          : selectedKeys.filter(key => !pageKeySet.has(key))
      );
    },
    [onSelectionChange, pageKeySet, pageKeys, selectedKeys]
  );
  const toggleRow = useCallback(
    (key: string, checked: boolean) => {
      if (!onSelectionChange) return;
      onSelectionChange(
        checked
          ? [...new Set([...selectedKeys, key])]
          : selectedKeys.filter(entry => entry !== key)
      );
    },
    [onSelectionChange, selectedKeys]
  );
  const columnCount = columns.length + (selectable ? 1 : 0);
  const { t } = useTranslation();
  const totalRecords = total ?? rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const from = totalRecords === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(totalRecords, (page - 1) * pageSize + rows.length);

  return (
    <Card>
      <CardBody>
        <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
          {title && <h5 className="card-title mb-0 flex-grow-1">{title}</h5>}
          {!title && <div className="flex-grow-1" />}
          {onSearchChange && (
            <div className="search-box">
              <Input
                type="text"
                className="form-control search"
                placeholder={
                  searchPlaceholder ?? t("mer.common.searchEllipsis")
                }
                title={searchPlaceholder ?? t("mer.common.searchEllipsis")}
                aria-label={searchPlaceholder ?? t("mer.common.searchEllipsis")}
                value={searchValue ?? ""}
                onChange={e => onSearchChange(e.target.value)}
              />
              <i className="ri-search-line search-icon"></i>
            </div>
          )}
          {toolbar}
          {(onAdd || addHref) && (
            <WriteButton
              color="primary"
              onClick={onAdd}
              {...(addHref ? { tag: "a", href: addHref } : {})}
              className="text-nowrap flex-shrink-0"
            >
              <i className="ri-add-line align-bottom me-1"></i>
              {addLabel ?? t("mer.common.addNew")}
            </WriteButton>
          )}
        </div>

        {selectable && selectedKeys.length > 0 && (
          <div className="d-flex align-items-center flex-wrap gap-2 px-3 py-2 mb-3 rounded bg-light-subtle border">
            <span className="fs-13 fw-medium flex-grow-1">
              {t("mer.adminOps.selectedCount", {
                count: selectedKeys.length,
              })}
            </span>
            {bulkBar}
            <Button
              size="sm"
              color="light"
              onClick={() => onSelectionChange?.([])}
            >
              {t("mer.adminOps.clearSelection")}
            </Button>
          </div>
        )}

        <div className="table-responsive">
          <Table className="align-middle table-nowrap mb-0" hover>
            <thead className="table-light text-muted">
              <tr>
                {selectable && (
                  <th style={{ width: 36 }}>
                    <div className="form-check mb-0">
                      <Input
                        type="checkbox"
                        className="form-check-input"
                        aria-label={t("mer.adminOps.selectPage")}
                        checked={allPageSelected}
                        innerRef={(el: HTMLInputElement | null) => {
                          if (el)
                            el.indeterminate =
                              somePageSelected && !allPageSelected;
                        }}
                        onChange={e => togglePage(e.target.checked)}
                      />
                    </div>
                  </th>
                )}
                {columns.map(col => (
                  <th key={col.key} className={col.headerClassName}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={columnCount} className="text-center py-4">
                    <div className="mer-table-empty">
                      <Spinner size="sm" className="me-2" />
                      <span className="text-muted">
                        {t("mer.common.loadingData")}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={columnCount} className="text-center py-5">
                    <div className="mer-table-empty">
                    <i className="ri-inbox-line display-6 text-muted d-block mb-2"></i>
                    <div className="fw-medium">
                      {emptyTitle ?? t("mer.common.noData")}
                    </div>
                    {emptyHint && (
                      <div className="text-muted fs-13 mt-1">{emptyHint}</div>
                    )}
                    {(onAdd || addHref) && (
                      <WriteButton
                        color="primary"
                        size="sm"
                        className="mt-3"
                        onClick={onAdd}
                        {...(addHref ? { tag: "a", href: addHref } : {})}
                      >
                        <i className="ri-add-line align-bottom me-1"></i>
                        {addLabel ?? t("mer.common.addNew")}
                      </WriteButton>
                    )}
                    </div>
                  </td>
                </tr>
              )}
              {rows.map(row => {
                const key = rowKey(row);
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    style={onRowClick ? POINTER_STYLE : undefined}
                    className={selectedKey === key ? "table-active" : ""}
                  >
                    {selectable && (
                      <td onClick={e => e.stopPropagation()}>
                        <div className="form-check mb-0">
                          <Input
                            type="checkbox"
                            className="form-check-input"
                            aria-label={t("mer.adminOps.selectRow")}
                            checked={selectedSet.has(key)}
                            onChange={e => toggleRow(key, e.target.checked)}
                          />
                        </div>
                      </td>
                    )}
                    {columns.map(col => (
                      <td key={col.key} className={col.className}>
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>

        {totalRecords > 0 && (
          <div className="d-flex align-items-center justify-content-between mt-3 flex-wrap gap-2">
            <span className="text-muted fs-13">
              {t("mer.common.showingRecords", {
                from,
                to,
                total: totalRecords,
              })}
            </span>
            {onPageChange && totalPages > 1 && (
              <Pagination className="pagination-separated pagination-sm mb-0">
                <PaginationItem disabled={page <= 1}>
                  <PaginationLink
                    previous
                    href="#"
                    onClick={e => {
                      e.preventDefault();
                      if (page > 1) onPageChange(page - 1);
                    }}
                  />
                </PaginationItem>
                {pageWindow(page, totalPages).map(p => (
                  <PaginationItem key={p} active={p === page}>
                    <PaginationLink
                      href="#"
                      onClick={e => {
                        e.preventDefault();
                        onPageChange(p);
                      }}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem disabled={page >= totalPages}>
                  <PaginationLink
                    next
                    href="#"
                    onClick={e => {
                      e.preventDefault();
                      if (page < totalPages) onPageChange(page + 1);
                    }}
                  />
                </PaginationItem>
              </Pagination>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

// ── Row actions dropdown (Velzon btn-soft-secondary + ri-more-2-fill) ──────
// Navigation menu only (no-popup standard 2026-12-21): each item opens an
// entity page — pass `href` (…/<id>/edit etc.) for a real link, or onClick
// for in-place page state. One shared menu standard (user report
// 2026-12-13: the menu was clipped inside the table, "Xem c...").
// The menu is portalled to <body> with fixed positioning, so the
// .table-responsive overflow and the sticky actions column can never
// clip it; Popper flips it up near the viewport bottom and keeps it
// inside the screen on mobile. The popup is roomier than the stock
// Velzon dropdown: wide enough for long Vietnamese labels, tall
// touch-friendly items, icon + label, divider before the danger
// group (custom.scss section 12, .mer-row-actions-menu).

export interface CrudRowAction {
  label: string;
  /** Remix icon class, e.g. "ri-pencil-fill". */
  icon?: string;
  color?: "danger" | "warning" | "success";
  disabled?: boolean;
  hidden?: boolean;
  /** Force a divider above this item (danger items get one anyway). */
  divider?: boolean;
  /** Entity-page URL; renders the item as a real link. */
  href?: string;
  onClick?: () => void;
}

export const CrudRowActions = React.memo(function CrudRowActions({
  actions,
}: {
  actions: CrudRowAction[];
}) {
  const { t } = useTranslation();
  const visible = actions.filter(a => !a.hidden);
  if (visible.length === 0) return null;
  return (
    <UncontrolledDropdown direction="down" onClick={e => e.stopPropagation()}>
      <DropdownToggle
        tag="button"
        className="btn btn-soft-secondary btn-sm mer-row-actions-toggle"
        aria-label={t("mer.common.actions")}
        title={t("mer.common.actions")}
      >
        <i className="ri-more-2-fill"></i>
      </DropdownToggle>
      <DropdownMenu
        className="dropdown-menu-end mer-row-actions-menu"
        container="body"
        strategy="fixed"
        flip
        modifiers={ROW_ACTIONS_MODIFIERS}
      >
        {visible.map((action, index) => {
          const showDivider =
            index > 0 &&
            (action.divider ||
              (action.color === "danger" &&
                visible[index - 1].color !== "danger"));
          return (
            <React.Fragment key={action.label}>
              {showDivider && <DropdownItem divider />}
              <DropdownItem
                disabled={action.disabled}
                className={
                  action.color ? `text-${action.color}` : undefined
                }
                {...(action.href && !action.disabled
                  ? { tag: "a", href: action.href }
                  : {})}
                onClick={action.onClick}
              >
                {action.icon && (
                  <i
                    className={`${action.icon} align-bottom me-2 ${
                      action.color ? "" : "text-muted"
                    }`}
                  ></i>
                )}
                {action.label}
              </DropdownItem>
            </React.Fragment>
          );
        })}
      </DropdownMenu>
    </UncontrolledDropdown>
  );
});

// ── Soft status badge (Velzon bg-*-subtle pattern) ─────────────────────────

export type CrudBadgeColor =
  | "success"
  | "danger"
  | "warning"
  | "info"
  | "primary"
  | "secondary"
  | "dark";

export const StatusBadge = React.memo(function StatusBadge({
  color,
  children,
}: {
  color: CrudBadgeColor;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`badge bg-${color}-subtle text-${color} text-uppercase fs-11`}
    >
      {children}
    </span>
  );
});
