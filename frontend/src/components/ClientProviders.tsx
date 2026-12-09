"use client";

import React from "react";
import { StoreProvider } from "@/providers";
import { Toaster } from "react-hot-toast";
import FakeBackendProvider from "./providers/FakeBackendProvider";

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <FakeBackendProvider>
      <StoreProvider>
        {children}
        <Toaster position="top-right" />
      </StoreProvider>
    </FakeBackendProvider>
  );
}
