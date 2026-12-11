import React from "react";
import ProfileSection from "@/components/mer/profile/ProfileSection";

// Personal profile of the signed-in account: /profile
// (settings tab: /profile?tab=settings).
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <ProfileSection initialTab={tab} />;
}
