"use client";

import React from "react";
import { StoreProvider } from "@/providers";
import { Toaster } from "react-hot-toast";

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StoreProvider>
      {children}
      <Toaster position="top-right" />
    </StoreProvider>
  );
}
