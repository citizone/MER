"use client";

import React, { Suspense } from "react";
import AuthCover from "@/components/auth/AuthCover";
import ResetPassword from "@/components/auth/ResetPassword";

export default function ResetPasswordPage() {
  return (
    <AuthCover>
      <Suspense>
        <ResetPassword />
      </Suspense>
    </AuthCover>
  );
}
