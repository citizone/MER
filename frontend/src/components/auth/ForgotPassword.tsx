"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { requestPasswordReset } from "@/lib/mer/auth";
import { userFacingErrorText } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";

// MER forgot password on the Velzon cover pass-reset view
// (template_admin authinner/pass-reset/cover): title block, mail-send
// icon, the warning instruction alert and the email form, rendered in
// the same AuthCover form column as login/register. The API answers
// uniformly whether or not the email exists, so the submitted state
// below is deliberately the same in both cases — it never confirms
// that an account was found.
const ForgotPassword = () => {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await requestPasswordReset({ email });
      setSubmitted(true);
    } catch (err) {
      // A uniform 2xx is expected for every well-formed request; only
      // infrastructure/config failures surface here.
      setError(userFacingErrorText(err, t("mer.auth.forgotSendFailed")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">{t("mer.auth.forgotTitle")}</h5>
        <p className="text-muted">{t("mer.auth.forgotSubtitle")}</p>
      </div>

      <div className="mt-2 text-center">
        <i className="ri-mail-send-line display-5 text-success"></i>
      </div>

      <div className="mt-4">
        {submitted ? (
          <React.Fragment>
            <Alert color="success" className="py-2">
              {t("mer.auth.forgotSent", { email })}
            </Alert>
            <div className="mt-4">
              <Link href="/login" className="btn btn-primary w-100">
                {t("mer.auth.backToLogin")}
              </Link>
            </div>
          </React.Fragment>
        ) : (
          <React.Fragment>
            <Alert
              className="border-0 alert-warning text-center mb-2 mx-2"
              role="alert"
            >
              {t("mer.auth.forgotHint")}
            </Alert>
            {error ? (
              <Alert color="danger" className="py-2">
                {error}
              </Alert>
            ) : null}
            <div className="p-2">
              <Form onSubmit={handleSubmit}>
                <div className="mb-4">
                  <Label className="form-label" htmlFor="email">
                    {t("mer.common.email")}
                  </Label>
                  <Input
                    type="email"
                    className="form-control"
                    id="email"
                    name="email"
                    placeholder={t("mer.common.enterEmail")}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="text-center mt-4">
                  <Button
                    color="success"
                    className="w-100"
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting
                      ? t("mer.auth.sending")
                      : t("mer.auth.sendResetLink")}
                  </Button>
                </div>
              </Form>
            </div>
          </React.Fragment>
        )}

        <div className="mt-5 text-center">
          <p className="mb-0">
            {t("mer.auth.rememberedPassword")}{" "}
            <Link
              href="/login"
              className="fw-semibold text-primary text-decoration-underline"
            >
              {t("mer.common.login")}
            </Link>
          </p>
        </div>
      </div>
    </React.Fragment>
  );
};

export default ForgotPassword;
