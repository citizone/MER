"use client";
import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { loginUser, verifyMfa } from "@slices/auth/login/thunk";
import type { AppDispatch } from "@slices/store";

// MER login (FE-04 + USR-09) on the Velzon cover form column: email +
// password verified server-side; the form then switches to the TOTP
// step — enrolment on the first login of an MFA role (secret / otpauth
// URL shown once), a plain challenge on later logins. Markup, the
// password visibility toggle (.auth-pass-inputgroup) and the title
// block follow template_admin's auth views; the flow is unchanged.
const Login = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const loginState = useSelector(
    (state: any) => state.Login ?? state.login ?? {}
  );
  const { error, errorMsg, mfaRequired, mfa } = loginState;
  const enrolment =
    mfaRequired && mfa?.enrolmentRequired ? mfa.enrolment : null;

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
          {mfaRequired ? "Xác thực hai lớp" : "Chào mừng bạn trở lại !"}
        </h5>
        <p className="text-muted">
          {mfaRequired
            ? "Hoàn tất bước xác thực để tiếp tục vào MER."
            : "Đăng nhập để tiếp tục vào MER."}
        </p>
      </div>

      <div className="mt-4">
        {errorMsg && error ? (
          <Alert color="danger" className="py-2">
            {typeof error === "string"
              ? error
              : "Đăng nhập thất bại. Kiểm tra lại thông tin."}
          </Alert>
        ) : null}

        <Form onSubmit={handleSubmit}>
          {!mfaRequired ? (
            <React.Fragment>
              <div className="mb-3">
                <Label htmlFor="email" className="form-label">
                  Email
                </Label>
                <Input
                  type="email"
                  className="form-control"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Nhập địa chỉ email"
                  required
                />
              </div>
              <div className="mb-3">
                <div className="float-end">
                  <Link href="/forgot-password" className="text-muted">
                    Quên mật khẩu?
                  </Link>
                </div>
                <Label htmlFor="password-input" className="form-label">
                  Mật khẩu
                </Label>
                <div className="position-relative auth-pass-inputgroup mb-3">
                  <Input
                    type={passwordShow ? "text" : "password"}
                    className="form-control pe-5 password-input"
                    id="password-input"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Nhập mật khẩu"
                    required
                  />
                  <button
                    className="btn btn-link position-absolute end-0 top-0 text-decoration-none text-muted password-addon"
                    type="button"
                    onClick={() => setPasswordShow(!passwordShow)}
                    aria-label={passwordShow ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    <i className="ri-eye-fill align-middle"></i>
                  </button>
                </div>
              </div>
            </React.Fragment>
          ) : (
            <React.Fragment>
              {enrolment ? (
                <div className="mb-3">
                  <Label className="form-label">
                    Kích hoạt xác thực hai lớp (lần đầu)
                  </Label>
                  <div className="form-text mt-0 mb-2">
                    Thêm khoá bí mật dưới đây vào ứng dụng xác thực (Google
                    Authenticator, Microsoft Authenticator…) — hoặc mở đường dẫn
                    otpauth — rồi nhập mã 6 số ứng dụng hiển thị. Khoá chỉ hiện
                    lần này.
                  </div>
                  <Input
                    type="text"
                    readOnly
                    value={enrolment.secret}
                    className="mb-2"
                    aria-label="Khoá bí mật TOTP"
                  />
                  <Input
                    type="text"
                    readOnly
                    value={enrolment.otpauthUrl}
                    aria-label="Đường dẫn otpauth"
                  />
                </div>
              ) : null}
              <div className="mb-3">
                <Label htmlFor="totp" className="form-label">
                  Mã xác thực (TOTP)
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
                  placeholder="Nhập mã 6 số từ ứng dụng xác thực"
                  required
                />
                <div className="form-text">
                  {enrolment
                    ? "Nhập mã từ ứng dụng xác thực để hoàn tất kích hoạt và đăng nhập."
                    : "Tài khoản của bạn bật xác thực hai lớp. Nhập mã TOTP — hoặc mã khôi phục — để hoàn tất đăng nhập."}
                </div>
              </div>
            </React.Fragment>
          )}
          <div className="mt-4">
            <Button color="primary" className="w-100" type="submit">
              {mfaRequired ? "Xác thực & đăng nhập" : "Đăng nhập"}
            </Button>
          </div>
        </Form>

        {!mfaRequired ? (
          <div className="mt-5 text-center">
            <p className="mb-0">
              Chưa có tài khoản ?{" "}
              <Link
                href="/register"
                className="fw-semibold text-primary text-decoration-underline"
              >
                Đăng ký
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </React.Fragment>
  );
};

export default Login;
