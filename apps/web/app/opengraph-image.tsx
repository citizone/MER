import { ImageResponse } from "next/og";
import { OgCard } from "../components/site/og-card";

export const alt =
	"MER Platform — Backend chắc, website nhanh, code tay theo Figma";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
	return new ImageResponse(
		<OgCard title="Backend chắc, website nhanh — dựng mọi loại website trên một nền tảng" />,
		{ ...size },
	);
}
