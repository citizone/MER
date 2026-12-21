/**
 * Branded Open Graph / Twitter card rendered to a real 1200x630 PNG by
 * next/og (see app/og/route.tsx and app/opengraph-image.tsx). The site
 * artwork is SVG-wrapped JPEG, which Facebook, X and Google Discover
 * refuse as og:image, so share cards are generated as raster instead
 * of pointing at an .svg. No binary asset is committed for this.
 */
export function OgCard({ title, kicker }: { title: string; kicker?: string }) {
	const clean = title.replace(/\s+/g, " ").trim().slice(0, 140);
	const fontSize = clean.length > 90 ? 44 : clean.length > 60 ? 52 : 60;
	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				justifyContent: "space-between",
				backgroundColor: "#1d0f05",
				backgroundImage:
					"linear-gradient(135deg, #2b1708 0%, #1d0f05 55%, #3a2008 100%)",
				color: "#fff7ea",
				padding: "56px 64px",
				fontFamily: "sans-serif",
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
				}}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 18 }}>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							width: 64,
							height: 64,
							borderRadius: 16,
							backgroundColor: "#d6b36a",
							color: "#1d0f05",
							fontSize: 40,
							fontWeight: 800,
						}}
					>
						M
					</div>
					<div style={{ display: "flex", flexDirection: "column" }}>
						<span
							style={{
								fontSize: 30,
								fontWeight: 800,
								letterSpacing: 2,
							}}
						>
							MER PLATFORM
						</span>
						<span style={{ fontSize: 20, color: "#d6b36a" }}>
							Backend chắc · Website nhanh · Code tay theo Figma
						</span>
					</div>
				</div>
				{kicker ? (
					<span
						style={{
							fontSize: 20,
							fontWeight: 700,
							color: "#1d0f05",
							backgroundColor: "#d6b36a",
							borderRadius: 999,
							padding: "8px 20px",
						}}
					>
						{kicker}
					</span>
				) : null}
			</div>
			<div
				style={{
					display: "flex",
					fontSize,
					fontWeight: 800,
					lineHeight: 1.18,
					maxWidth: 1050,
				}}
			>
				{clean}
			</div>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					borderTop: "2px solid rgba(214,179,106,0.45)",
					paddingTop: 24,
					fontSize: 22,
					color: "#e8d9bd",
				}}
			>
				<span>mercms.shop</span>
				<span>
					CORE bắt buộc + pack ngành + frontend riêng theo Figma
				</span>
			</div>
		</div>
	);
}

export function MerIcon({ size }: { size: number }) {
	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				backgroundColor: "#1d0f05",
				color: "#d6b36a",
				fontSize: size * 0.62,
				fontWeight: 800,
				fontFamily: "sans-serif",
				borderRadius: size * 0.18,
			}}
		>
			M
		</div>
	);
}
