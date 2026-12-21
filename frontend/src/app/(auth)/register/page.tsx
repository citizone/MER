"use client";

import React from "react";
import AuthCover from "@/components/auth/AuthCover";
import Register from "@/components/auth/Register";

export default function RegisterPage() {
  return (
    <AuthCover>
      <Register />
    </AuthCover>
  );
}
