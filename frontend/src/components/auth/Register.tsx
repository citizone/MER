"use client";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { registerUser, resetRegisterFlag } from "@slices/auth/register/thunk";
import type { AppDispatch } from "@slices/store";

// MER register on the Velzon cover form column: same shell and field
// patterns as the template's sign-up view (password visibility toggle,
// #password-contain rule hints from _authentication.scss), wired to
// the template's bundled register slice. Note: MER admin accounts are
// provisioned by the organisation owner in user-accounts; this public
// screen follows the template's bundled registration flow.
const Register = () => {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const accountState = useSelector(
    (state: any) => state.Account ?? state.account ?? {}
  );
  const { success, error, registrationError } = accountState;

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [passwordShow, setPasswordShow] = useState(false);
  const [localError, setLocalError] = useState("");

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setLocalError("Mật khẩu nhập lại không khớp.");
      return;
    }
    setLocalError("");
    dispatch(registerUser({ ...formData, username: formData.name }) as any);
  };

  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => router.push("/login"), 3000);
      return () => clearTimeout(timer);
    }
  }, [success, router]);

  useEffect(() => {
    return () => {
      dispatch(resetRegisterFlag() as any);
    };
  }, [dispatch]);

  const password = formData.password;
  const rules = [
    { ok: password.length >= 8, label: "Ít nhất 8 ký tự" },
    { ok: /[a-z]/.test(password), label: "Có chữ thường (a-z)" },
    { ok: /[A-Z]/.test(password), label: "Có chữ hoa (A-Z)" },
    { ok: /[0-9]/.test(password), label: "Có chữ số (0-9)" },
  ];

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">Đăng ký tài khoản</h5>
        <p className="text-muted">Tạo tài khoản MER cho cửa hàng của bạn.</p>
      </div>

      <div className="mt-4">
        {success ? (
          <Alert color="success" className="py-2">
            Đăng ký thành công ! Đang chuyển tới trang đăng nhập…
          </Alert>
        ) : null}
        {localError || (error && registrationError) ? (
          <Alert color="danger" className="py-2">
            {localError ||
              (typeof registrationError === "string"
                ? registrationError
                : "Đăng ký thất bại. Kiểm tra lại thông tin.")}
          </Alert>
        ) : null}

        <Form onSubmit={handleSubmit}>
          <div className="mb-3">
            <Label htmlFor="name" className="form-label">
              Họ và tên
            </Label>
            <Input
              type="text"
              className="form-control"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Nhập họ và tên"
              required
            />
          </div>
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
              Nhập lại mật khẩu
            </Label>
            <Input
              type="password"
              className="form-control"
              id="confirm-password-input"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Nhập lại mật khẩu"
              required
            />
          </div>

          <p className="mt-3 mb-0 fs-13 text-muted fst-italic">
            Bằng việc đăng ký, bạn đồng ý với{" "}
            <Link
              href="#"
              className="text-primary text-decoration-underline fst-normal fw-medium"
            >
              Điều khoản sử dụng
            </Link>{" "}
            của MER.
          </p>

          <div className="mt-4">
            <Button color="primary" className="w-100" type="submit">
              Đăng ký
            </Button>
          </div>
        </Form>

        <div className="mt-5 text-center">
          <p className="mb-0">
            Đã có tài khoản ?{" "}
            <Link
              href="/login"
              className="fw-semibold text-primary text-decoration-underline"
            >
              Đăng nhập
            </Link>
          </p>
        </div>
      </div>
    </React.Fragment>
  );
};

export default Register;
