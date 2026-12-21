import { SetMetadata } from "@nestjs/common";

export const PLATFORM_SEO_PERMISSION_KEY = "mer:required-permission";

export const RequirePlatformSeoPermission = (permission: string) =>
  SetMetadata(PLATFORM_SEO_PERMISSION_KEY, permission);
