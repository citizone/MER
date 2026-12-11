"use client";
import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { loginUser, verifyMfa } from "@slices/auth/login/thunk";
import type { AppDispatch } from "@slices/store";
import { useTranslation } from "react-i18next";

// MER login (FE-04 + USR-09) on the Velzon cover form column: email +
// password verified server-side; the form switches to a TOTP challenge
// only for accounts that voluntarily enabled MFA — enrolment is never
// forced at login. Markup, the password visibility toggle
// (.auth-pass-inputgroup) and the title block follow template_admin's
// auth views.
const Login = () => {
  const { t } = useTranslation();
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const loginState = useSelector(
    (state: any) => state.Login ?? state.login ?? {}
  );
  const { error, errorMsg, mfaRequired } = loginState;

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [code, setCode] = useState("");
  const [passwordShow, setPasswordShow] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mfaRequired) {
      dispatch(verifyMfa(code, router) as any);
    } else {
      dispatch(loginUser(formData, router) as any);
    }
  };

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">
          {mfaRequired ? t("mer.auth.mfaTitle") : t("mer.auth.welcomeBack")}
        </h5>
        <p className="text-muted">
          {mfaRequired
            ? t("mer.auth.mfaSubtitle")
            : t("mer.auth.loginSubtitle")}
        </p>
      </div>

      <div className="mt-4">
        {errorMsg && error ? (
          <Alert color="danger" className="py-2">
            {typeof error === "string" ? error : t("mer.auth.loginFailed")}
          </Alert>
        ) : null}

        <Form onSubmit={handleSubmit}>
          {!mfaRequired ? (
            <React.Fragment>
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
                <div className="float-end">
                  <Link href="/forgot-password" className="text-muted">
                    {t("mer.auth.forgotPasswordLink")}
                  </Link>
                </div>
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
              </div>
            </React.Fragment>
          ) : (
            <React.Fragment>
              <div className="mb-3">
                <Label htmlFor="totp" className="form-label">
                  {t("mer.auth.totpLabel")}
                </Label>
                <Input
                  type="text"
                  id="totp"
                  name="totp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={12}
                  value={code}
                  onChange={e => setCode(e.target.value)}
                  placeholder={t("mer.auth.totpPlaceholder")}
                  required
                />
                <div className="form-text">{t("mer.auth.totpHint")}</div>
              </div>
            </React.Fragment>
          )}
          <div className="mt-4">
            <Button color="primary" className="w-100" type="submit">
              {mfaRequired
                ? t("mer.auth.verifyAndLogin")
                : t("mer.common.login")}
            </Button>
          </div>
        </Form>

        {!mfaRequired ? (
          <div className="mt-5 text-center">
            <p className="mb-0">
              {t("mer.auth.noAccount")}{" "}
              <Link
                href="/register"
                className="fw-semibold text-primary text-decoration-underline"
              >
                {t("mer.common.register")}
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </React.Fragment>
  );
};

export default Login;
