"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Alert, Button, Form, Input, Label } from "reactstrap";
import { requestPasswordReset } from "@/lib/mer/auth";
import { MerApiError } from "@/lib/mer/api";

// MER forgot password on the Velzon cover pass-reset view
// (template_admin authinner/pass-reset/cover): title block, mail-send
// icon, the warning instruction alert and the email form, rendered in
// the same AuthCover form column as login/register. The API answers
// uniformly whether or not the email exists, so the submitted state
// below is deliberately the same in both cases — it never confirms
// that an account was found.
const ForgotPassword = () => {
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
      setError(
        err instanceof MerApiError
          ? err.message
          : "Không gửi được yêu cầu. Vui lòng thử lại sau."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <React.Fragment>
      <div>
        <h5 className="text-primary">Quên mật khẩu?</h5>
        <p className="text-muted">Đặt lại mật khẩu với MER</p>
      </div>

      <div className="mt-2 text-center">
        <i className="ri-mail-send-line display-5 text-success"></i>
      </div>

      <div className="mt-4">
        {submitted ? (
          <React.Fragment>
            <Alert color="success" className="py-2">
              Nếu email <strong>{email}</strong> có tài khoản đang hoạt động,
              liên kết đặt lại mật khẩu đã được gửi tới hộp thư của bạn. Liên
              kết có hiệu lực trong 60 phút — vui lòng kiểm tra cả thư mục spam.
            </Alert>
            <div className="mt-4">
              <Link href="/login" className="btn btn-primary w-100">
                Quay lại đăng nhập
              </Link>
            </div>
          </React.Fragment>
        ) : (
          <React.Fragment>
            <Alert
              className="border-0 alert-warning text-center mb-2 mx-2"
              role="alert"
            >
              Nhập email của bạn và hướng dẫn đặt lại mật khẩu sẽ được gửi tới
              bạn!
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
                    Email
                  </Label>
                  <Input
                    type="email"
                    className="form-control"
                    id="email"
                    name="email"
                    placeholder="Nhập địa chỉ email"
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
                    {submitting ? "Đang gửi…" : "Gửi liên kết đặt lại mật khẩu"}
                  </Button>
                </div>
              </Form>
            </div>
          </React.Fragment>
        )}

        <div className="mt-5 text-center">
          <p className="mb-0">
            Khoan, tôi nhớ mật khẩu rồi...{" "}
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

export default ForgotPassword;
