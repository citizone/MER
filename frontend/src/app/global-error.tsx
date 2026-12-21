"use client";

import React, { useEffect } from "react";

/**
 * Last-resort surface when the root layout itself fails: Next.js
 * replaces the whole document, so this file must render its own
 * <html>
      <head><meta name="ahrefs-site-verification" content="a25c3f2b947f112947f37b79764967b319a26b8e8645b1f145881d9ca6356484" /></head>/<body> and cannot rely on the app CSS, i18n provider or
 * router. Inline styles + plain anchors only — whatever broke, the
 * visitor still gets working exits (home, one-touch demo, Zalo)
 * instead of Next's bare default error page or a white screen.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const button: React.CSSProperties = {
    display: "inline-block",
    padding: "10px 18px",
    borderRadius: 8,
    textDecoration: "none",
    fontWeight: 600,
    margin: 4,
  };

  return (
    <html lang="vi">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f6f1e7",
          color: "#3d2b1f",
          fontFamily:
            "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', sans-serif",
          padding: 16,
          boxSizing: "border-box",
        }}
      >
        <main
          style={{
            background: "#fff",
            borderRadius: 16,
            padding: "32px 24px",
            maxWidth: 520,
            width: "100%",
            textAlign: "center",
            boxShadow: "0 12px 40px rgba(61,43,31,0.12)",
            boxSizing: "border-box",
          }}
        >
          <p style={{ fontWeight: 800, letterSpacing: 2, margin: "0 0 8px" }}>
            MER
          </p>
          <h1 style={{ fontSize: 22, margin: "0 0 12px" }}>Đã xảy ra lỗi</h1>
          <p style={{ color: "#6b5d4f", lineHeight: 1.6, margin: "0 0 8px" }}>
            Trang gặp sự cố trong lúc tải. Bạn không bị kẹt ở đây: thử tải
            lại, hoặc chọn một lối đi dưới đây.
          </p>
          <p style={{ color: "#6b5d4f", lineHeight: 1.6, margin: "0 0 20px" }}>
            Something went wrong while loading. You are not stuck: retry, or
            pick a way out below.
          </p>
          {error.digest ? (
            <p style={{ color: "#6b5d4f", margin: "0 0 20px" }}>
              Mã lỗi / Error code: <code>{error.digest}</code>
            </p>
          ) : null}
          <div>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                ...button,
                background: "#5b3a29",
                color: "#fff",
                border: "none",
                cursor: "pointer",
                fontSize: 16,
              }}
            >
              Tải lại trang
            </button>
            <a
              href="https://mercms.shop"
              style={{ ...button, background: "#efe6d8", color: "#3d2b1f" }}
            >
              Về trang chủ MER
            </a>
            <a
              href="/login?demo=1"
              style={{ ...button, background: "#efe6d8", color: "#3d2b1f" }}
            >
              Vào demo admin
            </a>
            <a
              href="https://zalo.me/0938788091"
              target="_blank"
              rel="noopener noreferrer"
              style={{ ...button, background: "#efe6d8", color: "#3d2b1f" }}
            >
              Nhắn Zalo 093.878.8091
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
