import { ImageResponse } from "next/og";
import { MerIcon } from "../components/site/og-card";

/** Raster favicon (512px PNG): Google prefers a square raster icon
 *  over SVG for search-result favicons. */
export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
	return new ImageResponse(<MerIcon size={512} />, { ...size });
}
