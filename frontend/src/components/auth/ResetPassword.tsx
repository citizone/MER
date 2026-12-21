"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { confirmPasswordReset } from "@/lib/mer/auth";
import { MerApiError, userFacingErrorText } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";

// MER reset password: the second half of the forgot-password flow,
// in the same Velzon cover form column (title block, password
// visibility toggle and #password-contain rule hints as the sign-up
// view). The token arrives in the `token` query parameter of the
// mailed link; the API consumes it on success and revokes every
// existing session of the account, so the user signs in again with
// the new password.
const ResetPassword = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: "",
  });
  const [passwordShow, setPasswordShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [errorLines, setErrorLines] = useState<string[]>([]);

  useEffect(() => {
    if (done) {
      const timer = setTimeout(() => router.push("/login"), 3000);
      return () => clearTimeout(timer);
    }
  }, [done, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setErrorLines([t("mer.auth.passwordMismatch")]);
      return;
    }
    setErrorLines([]);
    setSubmitting(true);
    try {
      await confirmPasswordReset({ token, password: formData.password });
      setDone(true);
    } catch (error) {
      if (error instanceof MerApiError) {
        if (error.code === "PASSWORD_RESET_INVALID") {
          setErrorLines([t("mer.auth.resetInvalidLink")]);
        } else if (error.code === "PASSWORD_REUSED") {
          setErrorLines([t("mer.auth.passwordReused")]);
        } else if (
          error.code === "PASSWORD_POLICY_VIOLATION" &&
          Array.isArray(error.details)
        ) {
          setErrorLines([
            t("mer.auth.passwordPolicy"),
            ...(error.details as string[]),
          ]);
        } else {
          setErrorLines([
            userFacingErrorText(error, t("mer.auth.resetFailed")),
          ]);
        }
      } else {
        setErrorLines([t("mer.auth.resetFailed")]);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const password = formData.password;
  const classCount = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(
    pattern => pattern.test(password)
  ).length;
  // USR-04: at least 10 characters and at least 3 of the 4 classes.
  const rules = [
    { ok: password.length >= 10, label: t("mer.auth.ruleMinLength") },
    { ok: /[a-z]/.test(password), label: t("mer.auth.ruleLower") },
    { ok: /[A-Z]/.test(password), label: t("mer.auth.ruleUpper") },
    { ok: /[0-9]/.test(password), label: t("mer.auth.ruleDigit") },
    { ok: /[^A-Za-z0-9]/.test(password), label: t("mer.auth.ruleSymbol") },
    { ok: classCount >= 3, label: t("mer.auth.ruleMix") },
  ];

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">{t("mer.auth.resetTitle")}</h5>
        <p className="text-muted">{t("mer.auth.resetSubtitle")}</p>
      </div>

      <div className="mt-4">
        {done ? (
          <React.Fragment>
            <Alert color="success" className="py-2">
              {t("mer.auth.resetSuccess")}
            </Alert>
            <div className="mt-4">
              <Link href="/login" className="btn btn-primary w-100">
                {t("mer.auth.goToLogin")}
              </Link>
            </div>
          </React.Fragment>
        ) : !token ? (
          <React.Fragment>
            <Alert color="danger" className="py-2">
              {t("mer.auth.resetMissingToken")}
            </Alert>
            <div className="mt-4">
              <Link href="/forgot-password" className="btn btn-primary w-100">
                {t("mer.auth.requestNewLink")}
              </Link>
            </div>
          </React.Fragment>
        ) : (
          <React.Fragment>
            {errorLines.length > 0 ? (
              <Alert color="danger" className="py-2">
                {errorLines.map((line, index) => (
                  <div key={index}>{line}</div>
                ))}
              </Alert>
            ) : null}

            <Form onSubmit={handleSubmit}>
              <div className="mb-3">
                <Label htmlFor="password-input" className="form-label">
                  {t("mer.auth.newPassword")}
                </Label>
                <div className="position-relative auth-pass-inputgroup mb-3">
                  <Input
                    type={passwordShow ? "text" : "password"}
                    className="form-control pe-5 password-input"
                    id="password-input"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder={t("mer.auth.enterNewPassword")}
                    required
                  />
                  <button
                    className="btn btn-link position-absolute end-0 top-0 text-decoration-none text-muted password-addon"
                    type="button"
                    onClick={() => setPasswordShow(!passwordShow)}
                    aria-label={
                      passwordShow
                        ? t("mer.common.hidePassword")
                        : t("mer.common.showPassword")
                    }
                  >
                    <i className="ri-eye-fill align-middle"></i>
                  </button>
                </div>
                {password ? (
                  <div id="password-contain" style={{ display: "block" }}>
                    {rules.map(rule => (
                      <p
                        key={rule.label}
                        className={rule.ok ? "valid" : "invalid"}
                      >
                        {rule.label}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="mb-3">
                <Label htmlFor="confirm-password-input" className="form-label">
                  {t("mer.auth.confirmNewPassword")}
                </Label>
                <Input
                  type="password"
                  className="form-control"
                  id="confirm-password-input"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder={t("mer.auth.confirmNewPassword")}
                  required
                />
              </div>

              <div className="mt-4">
                <Button
                  color="primary"
                  className="w-100"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting
                    ? t("mer.auth.resetting")
                    : t("mer.auth.resetTitle")}
                </Button>
              </div>
            </Form>
          </React.Fragment>
        )}

        <div className="mt-5 text-center">
          <p className="mb-0">
            {t("mer.auth.rememberedAgain")}{" "}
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

export default ResetPassword;
