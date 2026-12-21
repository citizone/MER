"use client";

import React, { useEffect, useState } from "react";
import { Alert, Button, Modal, ModalBody, Spinner } from "reactstrap";
import { userFacingErrorText } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";
import { WriteButton } from "@/components/mer/shared";

// ─────────────────────────────────────────────────────────────────────────────
// WS-D delete confirmation, mirroring template_admin's
// components/Common/DeleteModal (centered, ri-delete-bin-line, danger
// confirm) with localised copy, a busy state and localized server
// errors (the modal stays open when the delete is refused, e.g. a
// warehouse that still holds stock).
// ─────────────────────────────────────────────────────────────────────────────

export interface DeleteConfirmModalProps {
  isOpen: boolean;
  title?: string;
  /** What is being deleted, e.g. the record name. */
  message: React.ReactNode;
  confirmLabel?: string;
  onClose: () => void;
  /** Throw to keep the modal open with a localized error message. */
  onConfirm: () => Promise<void>;
}

export function DeleteConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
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
  }, [isOpen]);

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
    <Modal fade isOpen={isOpen} toggle={busy ? undefined : onClose} centered>
      <ModalBody className="py-3 px-5">
        <div className="mt-2 text-center">
          <i className="ri-delete-bin-line display-5 text-danger"></i>
          <div className="mt-4 pt-2 fs-15 mx-4 mx-sm-5">
            <h4>{title ?? t("mer.shared.deleteRecordTitle")}</h4>
            <p className="text-muted mx-4 mb-0">{message}</p>
          </div>
        </div>
        {error && (
          <Alert color="danger" className="py-2 mt-3 mb-0">
            {error}
          </Alert>
        )}
        <div className="d-flex gap-2 justify-content-center mt-4 mb-2">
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
        </div>
      </ModalBody>
    </Modal>
  );
}
