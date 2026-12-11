"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { registerAccount } from "@/lib/mer/auth";
import { MerApiError, userFacingErrorText } from "@/lib/mer/api";
import { useTranslation } from "react-i18next";

// MER register on the Velzon cover form column: same shell and field
// patterns as the template's sign-up view (password visibility toggle,
// #password-contain rule hints from _authentication.scss), wired to
// the real user-accounts API (POST /auth/register). The account is
// created pending activation: the success state below says so plainly
// — the new account cannot sign in until the organisation owner
// activates it in the admin user list.
const Register = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [passwordShow, setPasswordShow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [errorLines, setErrorLines] = useState<string[]>([]);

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
      await registerAccount({
        displayName: formData.name,
        email: formData.email,
        password: formData.password,
      });
      setRegistered(true);
    } catch (error) {
      if (error instanceof MerApiError) {
        if (error.code === "ACCOUNT_EMAIL_TAKEN") {
          setErrorLines([t("mer.auth.emailTaken")]);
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
            userFacingErrorText(error, t("mer.auth.registerFailed")),
          ]);
        }
      } else {
        setErrorLines([t("mer.auth.registerFailed")]);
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

  if (registered) {
    return (
      <React.Fragment>
        <div>
          <h5 className="text-primary">{t("mer.auth.registerSuccessTitle")}</h5>
          <p className="text-muted">{t("mer.auth.registerSuccessSubtitle")}</p>
        </div>
        <div className="mt-4">
          <Alert color="success" className="py-2">
            {t("mer.auth.registerSuccessBody", { email: formData.email })}
          </Alert>
          <div className="mt-4">
            <Link href="/login" className="btn btn-primary w-100">
              {t("mer.auth.goToLogin")}
            </Link>
          </div>
        </div>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">{t("mer.auth.registerTitle")}</h5>
        <p className="text-muted">{t("mer.auth.registerSubtitle")}</p>
      </div>

      <div className="mt-4">
        {errorLines.length > 0 ? (
          <Alert color="danger" className="py-2">
            {errorLines.map((line, index) => (
              <div key={index}>{line}</div>
            ))}
          </Alert>
        ) : null}

        <Form onSubmit={handleSubmit}>
          <div className="mb-3">
            <Label htmlFor="name" className="form-label">
              {t("mer.auth.fullName")}
            </Label>
            <Input
              type="text"
              className="form-control"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder={t("mer.auth.enterFullName")}
              required
            />
          </div>
          <div className="mb-3">
            <Label htmlFor="email" className="form-label">
              {t("mer.common.email")}
            </Label>
            <Input
              type="email"
              className="form-control"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder={t("mer.common.enterEmail")}
              required
            />
          </div>
          <div className="mb-3">
            <Label htmlFor="password-input" className="form-label">
              {t("mer.common.password")}
            </Label>
            <div className="position-relative auth-pass-inputgroup mb-3">
              <Input
                type={passwordShow ? "text" : "password"}
                className="form-control pe-5 password-input"
                id="password-input"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder={t("mer.common.enterPassword")}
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
                  <p key={rule.label} className={rule.ok ? "valid" : "invalid"}>
                    {rule.label}
                  </p>
                ))}
              </div>
            ) : null}
          </div>
          <div className="mb-3">
            <Label htmlFor="confirm-password-input" className="form-label">
              {t("mer.auth.confirmPassword")}
            </Label>
            <Input
              type="password"
              className="form-control"
              id="confirm-password-input"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder={t("mer.auth.confirmPassword")}
              required
            />
          </div>

          <p className="mt-3 mb-0 fs-13 text-muted fst-italic">
            {t("mer.auth.registerPendingNote")}
          </p>

          <div className="mt-4">
            <Button
              color="primary"
              className="w-100"
              type="submit"
              disabled={submitting}
            >
              {submitting
                ? t("mer.auth.registering")
                : t("mer.common.register")}
            </Button>
          </div>
        </Form>

        <div className="mt-5 text-center">
          <p className="mb-0">
            {t("mer.auth.haveAccount")}{" "}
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

export default Register;
