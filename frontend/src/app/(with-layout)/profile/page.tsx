import React from "react";
import ProfileSection from "@/components/mer/profile/ProfileSection";

// Hồ sơ cá nhân của tài khoản đang đăng nhập: /profile
// (tab cài đặt: /profile?tab=settings).
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <ProfileSection initialTab={tab} />;
}
