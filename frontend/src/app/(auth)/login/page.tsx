"use client";

import React from "react";
import AuthCover from "@/components/auth/AuthCover";
import Login from "@/components/auth/Login";

export default function LoginPage() {
  return (
    <AuthCover>
      <Login />
    </AuthCover>
  );
}
