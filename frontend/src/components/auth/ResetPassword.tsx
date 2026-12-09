"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { confirmPasswordReset } from "@/lib/mer/auth";
import { MerApiError } from "@/lib/mer/api";

// MER reset password: the second half of the forgot-password flow,
// in the same Velzon cover form column (title block, password
// visibility toggle and #password-contain rule hints as the sign-up
// view). The token arrives in the `token` query parameter of the
// mailed link; the API consumes it on success and revokes every
// existing session of the account, so the user signs in again with
// the new password.
const ResetPassword = () => {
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
      setErrorLines(["Mật khẩu nhập lại không khớp."]);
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
          setErrorLines([
            "Liên kết đặt lại mật khẩu đã hết hạn hoặc đã được sử dụng. Vui lòng yêu cầu liên kết mới.",
          ]);
        } else if (error.code === "PASSWORD_REUSED") {
          setErrorLines([
            "Mật khẩu mới không được trùng với mật khẩu hiện tại hoặc 5 mật khẩu gần nhất.",
          ]);
        } else if (
          error.code === "PASSWORD_POLICY_VIOLATION" &&
          Array.isArray(error.details)
        ) {
          setErrorLines([
            "Mật khẩu chưa đạt yêu cầu:",
            ...(error.details as string[]),
          ]);
        } else {
          setErrorLines([error.message]);
        }
      } else {
        setErrorLines(["Đặt lại mật khẩu thất bại. Vui lòng thử lại sau."]);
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
    { ok: password.length >= 10, label: "Ít nhất 10 ký tự" },
    { ok: /[a-z]/.test(password), label: "Có chữ thường (a-z)" },
    { ok: /[A-Z]/.test(password), label: "Có chữ hoa (A-Z)" },
    { ok: /[0-9]/.test(password), label: "Có chữ số (0-9)" },
    { ok: /[^A-Za-z0-9]/.test(password), label: "Có ký hiệu (ví dụ !@#)" },
    {
      ok: classCount >= 3,
      label: "Trộn ít nhất 3 trong 4 nhóm ký tự trên",
    },
  ];

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">Đặt lại mật khẩu</h5>
        <p className="text-muted">
          Tạo mật khẩu mới cho tài khoản MER của bạn.
        </p>
      </div>

      <div className="mt-4">
        {done ? (
          <React.Fragment>
            <Alert color="success" className="py-2">
              Đặt lại mật khẩu thành công! Mọi phiên đăng nhập cũ đã bị đăng
              xuất. Đang chuyển tới trang đăng nhập…
            </Alert>
            <div className="mt-4">
              <Link href="/login" className="btn btn-primary w-100">
                Đi tới đăng nhập
              </Link>
            </div>
          </React.Fragment>
        ) : !token ? (
          <React.Fragment>
            <Alert color="danger" className="py-2">
              Liên kết đặt lại mật khẩu không hợp lệ — thiếu mã token. Vui lòng
              mở đúng liên kết trong email, hoặc yêu cầu liên kết mới.
            </Alert>
            <div className="mt-4">
              <Link href="/forgot-password" className="btn btn-primary w-100">
                Yêu cầu liên kết mới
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
                  Mật khẩu mới
                </Label>
                <div className="position-relative auth-pass-inputgroup mb-3">
                  <Input
                    type={passwordShow ? "text" : "password"}
                    className="form-control pe-5 password-input"
                    id="password-input"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Nhập mật khẩu mới"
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
                  Nhập lại mật khẩu mới
                </Label>
                <Input
                  type="password"
                  className="form-control"
                  id="confirm-password-input"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Nhập lại mật khẩu mới"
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
                  {submitting ? "Đang đặt lại…" : "Đặt lại mật khẩu"}
                </Button>
              </div>
            </Form>
          </React.Fragment>
        )}

        <div className="mt-5 text-center">
          <p className="mb-0">
            Đã nhớ lại mật khẩu ?{" "}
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

export default ResetPassword;
