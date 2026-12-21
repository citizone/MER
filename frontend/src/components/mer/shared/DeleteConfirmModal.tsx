"use client";

import React, { useEffect, useState } from "react";
import { Alert, Button, Spinner } from "reactstrap";
import { userFacingErrorText } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";
import { WriteButton } from "@/components/mer/shared";
import { EntityPage } from "./EntityPage";

// ─────────────────────────────────────────────────────────────────────────────
// Delete confirmation as a full page (no-popup standard 2026-12-21,
// …/<id>/delete): warning banner, what is being deleted, related-module
// info loaded in-page via the `related` slot, busy state and localized
// server errors (the page stays open when the delete is refused, e.g. a
// warehouse that still holds stock). Component name/props are unchanged
// for the existing call sites.
// ─────────────────────────────────────────────────────────────────────────────

export interface DeleteConfirmModalProps {
  isOpen: boolean;
  title?: string;
  /** What is being deleted, e.g. the record name. */
  message: React.ReactNode;
  confirmLabel?: string;
  /** Entity id for the delete page URL (…/<id>/delete). */
  entityId?: string;
  /** Opened from inside another entity page: skip URL reflection. */
  nested?: boolean;
  /** Related records that will be affected (loaded by the caller). */
  related?: React.ReactNode;
  onClose: () => void;
  /** Throw to keep the page open with a localized error message. */
  onConfirm: () => Promise<void>;
}

export function DeleteConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  entityId,
  nested,
  related,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setBusy(false);
      setError(null);
    }
  }, [isOpen, entityId]);

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(userFacingErrorText(err, t("mer.shared.deleteFailed")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <EntityPage
      isOpen={isOpen}
      title={title ?? t("mer.entity.deleteTitle")}
      mode="delete"
      entityId={entityId}
      nested={nested}
      onClose={onClose}
      footer={
        <React.Fragment>
          <Button
            color="light"
            className="w-sm material-shadow-none"
            onClick={onClose}
            disabled={busy}
          >
            {t("mer.common.cancel")}
          </Button>
          <WriteButton
            color="danger"
            className="w-sm material-shadow-none"
            onClick={() => void handleConfirm()}
            disabled={busy}
          >
            {busy ? (
              <Spinner size="sm" />
            ) : (
              (confirmLabel ?? t("mer.common.delete"))
            )}
          </WriteButton>
        </React.Fragment>
      }
    >
      <Alert color="warning" className="d-flex gap-2 align-items-start">
        <i className="ri-delete-bin-line fs-18 lh-1"></i>
        <span>{t("mer.entity.deleteWarning")}</span>
      </Alert>
      <div className="fs-15">
        <p className="text-muted mb-0">{message}</p>
      </div>
      {related && (
        <div className="mt-4 pt-3 border-top">
          <h6 className="mb-3">{t("mer.entity.relatedInfo")}</h6>
          {related}
        </div>
      )}
      {error && (
        <Alert color="danger" className="py-2 mt-3 mb-0">
          {error}
        </Alert>
      )}
    </EntityPage>
  );
}

/** Page-named alias (no-popup standard); same component as DeleteConfirmModal. */
export const DeleteConfirmPage = DeleteConfirmModal;
export type DeleteConfirmPageProps = DeleteConfirmModalProps;
