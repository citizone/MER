import { ImageResponse } from "next/og";
import { MerIcon } from "../components/site/og-card";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
	return new ImageResponse(<MerIcon size={180} />, { ...size });
}
