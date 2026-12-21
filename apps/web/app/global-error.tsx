"use client";

/**
 * Last-resort surface when the root layout itself fails: Next.js
 * replaces the whole document, so this renders its own html/body
 * with inline styles and plain anchors only — home, demo, pricing
 * and Zalo exits always work, never a white screen.
 */
import React, { useEffect, type CSSProperties } from "react";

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
	const button: CSSProperties = {
		display: "inline-block",
		padding: "10px 18px",
		borderRadius: 999,
		textDecoration: "none",
		fontWeight: 700,
		margin: 4,
		background: "#efe6d8",
		color: "#3d2b1f",
	};
	return (
		<html lang="vi">
			<head>
				<meta name="ahrefs-site-verification" content="a25c3f2b947f112947f37b79764967b319a26b8e8645b1f145881d9ca6356484" />
			</head>
			<body
				style={{
					margin: 0,
					minHeight: "100vh",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					background: "#1d0f05",
					color: "#f7ead2",
					fontFamily:
						"system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
					padding: 16,
					boxSizing: "border-box",
				}}
			>
				<main style={{ maxWidth: 560, textAlign: "center" }}>
					<p style={{ fontWeight: 800, letterSpacing: 2 }}>MER</p>
					<h1 style={{ fontSize: 24 }}>Trang này đang gặp chút sự cố</h1>
					<p style={{ lineHeight: 1.6 }}>
						Không sao cả — thử tải lại, hoặc đi tiếp bằng một lối dưới
						đây. / This page ran into a small problem — retry, or pick a
						way out below.
					</p>
					{error.digest ? (
						<p>
							Mã lỗi / Error code: <code>{error.digest}</code>
						</p>
					) : null}
					<div>
						<button
							type="button"
							onClick={() => reset()}
							style={{
								...button,
								background: "#d6a94f",
								border: "none",
								cursor: "pointer",
								fontSize: 16,
							}}
						>
							Tải lại trang
						</button>
						<a href="/" style={button}>
							Về trang chủ
						</a>
						<a href="/demo-admin" style={button}>
							Vào demo admin
						</a>
						<a href="/bang-gia" style={button}>
							Bảng giá
						</a>
						<a
							href="https://zalo.me/0938788091"
							target="_blank"
							rel="noopener noreferrer"
							style={button}
						>
							Nhắn Zalo 093.878.8091
						</a>
					</div>
				</main>
			</body>
		</html>
 	);
}
