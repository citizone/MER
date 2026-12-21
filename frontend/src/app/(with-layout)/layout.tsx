// app/(with-layout)/layout.tsx
import React from "react";
import Layout from "@/layouts/Layouts";
import { Providers } from "@/providers";

// The authenticated shell reads persisted layout settings, so it
// stays behind the redux-persist gate (see src/providers): it
// renders only after rehydration, exactly as before. Public routes
// (the (auth) group) are not gated and server-render their markup.
export default function WithLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Providers>
      <Layout>{children}</Layout>
    </Providers>
  );
}
