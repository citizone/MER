"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Button, Form, Input, Label, Spinner } from "reactstrap";
import { loginUser, verifyMfa } from "@slices/auth/login/thunk";
import type { AppDispatch } from "@slices/store";
import { useTranslation } from "react-i18next";
import { enterDemo, safeNextPath, PLATFORM_ORG_ID } from "@/lib/mer/auth";
import { loginSuccess } from "@slices/auth/login/reducer";
import { userFacingErrorText } from "@/lib/mer/api";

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
  // Public demo entry, one touch and credential-free: the marketing
  // site hands over a single-use 90-second ticket in the URL
  // fragment (?demo=1#ticket=… — fragments never reach a server or
  // its logs); a bare ?demo=1 (old links, error/404 escapes) mints
  // and exchanges a ticket right here. Either way the guest lands
  // straight on the read-only demo dashboard: no registration, no
  // password to see or type. ?demo=expired (a demo session timed
  // out) only arms the button below — one deliberate tap, no loop.
  // Platform operator sign-in (/login?org=platform): the Dev Console
  // / platform-admin account lives in the reserved platform scope,
  // not in the deployment organisation, so the credential check must
  // target that scope explicitly. A plain link switches modes — no
  // operator email or secret is baked into the bundle.
  const [platformMode, setPlatformMode] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoExpired, setDemoExpired] = useState(false);
  const demoStarted = useRef(false);

  const startDemo = useCallback(
    async (ticket?: string) => {
      if (demoStarted.current) return;
      demoStarted.current = true;
      setDemoBusy(true);
      setDemoError(null);
      try {
        const session = await enterDemo(ticket);
        dispatch(loginSuccess(session) as any);
        router.push(
          safeNextPath(
            new URLSearchParams(window.location.search).get("next")
          )
        );
      } catch (error) {
        demoStarted.current = false;
        setDemoBusy(false);
        setDemoError(userFacingErrorText(error, t("mer.auth.demoFailed")));
      }
    },
    [dispatch, router, t]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("org") === PLATFORM_ORG_ID) {
      setPlatformMode(true);
      return;
    }
    const demo = params.get("demo");
    if (demo === "expired") {
      setDemoExpired(true);
      return;
    }
    if (demo !== "1") return;
    const fragment = new URLSearchParams(
      window.location.hash.replace(/^#/, "")
    );
    const ticket = fragment.get("ticket") ?? undefined;
    // Scrub the one-time ticket from the address bar/history before
    // exchanging it, so it cannot be copied or replayed from here.
    const next = params.get("next");
    window.history.replaceState(
      null,
      "",
      next ? `/login?demo=1&next=${encodeURIComponent(next)}` : "/login?demo=1"
    );
    void startDemo(ticket);
  }, [startDemo]);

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
      dispatch(
        loginUser(
          platformMode
            ? { ...formData, orgId: PLATFORM_ORG_ID }
            : formData,
          router
        ) as any
      );
    }
  };

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">
          {mfaRequired
            ? t("mer.auth.mfaTitle")
            : platformMode
              ? t("mer.auth.platformTitle")
              : t("mer.auth.welcomeBack")}
        </h5>
        <p className="text-muted">
          {mfaRequired
            ? t("mer.auth.mfaSubtitle")
            : platformMode
              ? t("mer.auth.platformSubtitle")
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

        {!mfaRequired && !platformMode ? (
          <div className="mt-3">
            {demoExpired ? (
              <Alert color="info" className="py-2">
                {t("mer.auth.demoExpired")}
              </Alert>
            ) : null}
            {demoError ? (
              <Alert color="danger" className="py-2">
                {demoError}
              </Alert>
            ) : null}
            <Button
              color="success"
              outline={!demoExpired}
              className="w-100"
              type="button"
              disabled={demoBusy}
              onClick={() => void startDemo()}
            >
              {demoBusy ? (
                <Spinner size="sm" className="me-2" />
              ) : (
                <i className="ri-eye-line align-middle me-1"></i>
              )}
              {demoBusy
                ? t("mer.auth.demoEntering")
                : t("mer.auth.demoButton")}
            </Button>
            <p className="text-muted text-center mt-2 mb-0">
              {t("mer.auth.demoHint")}
            </p>
          </div>
        ) : null}

        {!mfaRequired ? (
          <div className="mt-5 text-center">
            {platformMode ? (
              <p className="mb-0">
                <Link
                  href="/login"
                  className="fw-semibold text-primary text-decoration-underline"
                >
                  {t("mer.auth.platformBackLink")}
                </Link>
              </p>
            ) : (
              <React.Fragment>
                <p className="mb-0">
                  {t("mer.auth.noAccount")}{" "}
                  <Link
                    href="/register"
                    className="fw-semibold text-primary text-decoration-underline"
                  >
                    {t("mer.common.register")}
                  </Link>
                </p>
                <p className="mb-0 mt-2">
                  <Link
                    href={`/login?org=${PLATFORM_ORG_ID}`}
                    className="text-muted text-decoration-underline"
                  >
                    {t("mer.auth.platformLoginLink")}
                  </Link>
                </p>
              </React.Fragment>
            )}
            <p className="mb-0 mt-3">
              <a
                href="https://mercms.shop"
                className="text-muted text-decoration-underline"
              >
                {t("mer.escape.home")}
              </a>
              {" · "}
              <a
                href="https://zalo.me/0938788091"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted text-decoration-underline"
              >
                {t("mer.escape.zalo")}
              </a>
            </p>
          </div>
        ) : null}
      </div>
    </React.Fragment>
  );
};

export default Login;
