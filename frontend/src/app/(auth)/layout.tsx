import React from "react";

// The auth pages render the full Velzon cover wrapper themselves
// (see components/auth/AuthCover), so the route-group layout is a
// plain passthrough — no extra chrome around the auth views.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
