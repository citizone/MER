"use client";
import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { loginUser, verifyMfa } from "@slices/auth/login/thunk";
import type { AppDispatch } from "@slices/store";

// MER login (FE-04 + USR-09): email + password verified server-side;
// the form then switches to the TOTP step — enrolment on the first
// login of an MFA role (secret / otpauth URL shown once), a plain
// challenge on later logins.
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
    <div className="auth-form-container">
      <div className="text-center mb-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/mer-logo-dark.svg"
          alt="MER"
          width={177}
          height={48}
          className="d-block mx-auto mb-2"
        />
        <p className="text-muted mb-0">
          Quản trị bán hàng — tất cả trong một
        </p>
      </div>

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
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="ban@cuahang.vn"
                required
              />
            </div>
            <div className="mb-3">
              <Label htmlFor="password" className="form-label">
                Mật khẩu
              </Label>
              <Input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
              />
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
                  Authenticator, Microsoft Authenticator…) — hoặc mở đường
                  dẫn otpauth — rồi nhập mã 6 số ứng dụng hiển thị. Khoá chỉ
                  hiện lần này.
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
    </div>
  );
};

export default Login;
