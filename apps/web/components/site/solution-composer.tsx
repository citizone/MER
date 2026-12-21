"use client";

/**
 * Public solution composer (/cau-hinh-giai-phap, CONT-3MANG-2112).
 *
 * The visitor picks an industry pack, business scale, branches/users
 * and extra modules; the backend composer engine (the same one the
 * admin uses: GET .../composer/options, POST .../composer/compose)
 * resolves CORE + pack + extras with dependencies, the smallest
 * package tier that covers it, quotas and rollout waves. No price is
 * invented here: the result is a configuration, and the lead form
 * below it saves a real submission (CRM lead in admin) so MER can
 * quote from the actual scope. If the API is unreachable the page
 * says so and offers retry/Zalo/pricing/demo — never a fake config.
 */
import React, {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import Link from "next/link";
import styles from "../landing/landing.module.css";
import composer from "./solution-composer.module.css";
import { matchesSearch, useLanguage, type Localized } from "./language";
import { merPlatformApiBase, merPlatformSiteKey } from "./mer-platform";
import { isValidVnPhone } from "./pillar-forms";
import { submitMerSubmission } from "./submissions";
import { PageHero, ZALO_URL } from "./ui";

interface PackOption {
	code: string;
	name: string;
	industry: string;
	recommendedModules: string[];
}
interface ModuleOption {
	slug: string;
	name: string;
	group: string;
	tier: string;
	core: boolean;
	packageTiers: string[];
}
interface ComposerOptions {
	industryPacks: PackOption[];
	scales: { scale: string; minimumTier: string }[];
	modules: ModuleOption[];
	packages: { tier: string; moduleCount: number }[];
}
interface ComposedSolution {
	industryPackCode: string | null;
	scale: string;
	branches: number;
	users: number;
	modules: string[];
	dependencyModules: string[];
	recommendedTier: string;
	quotas: {
		activeUsers: number | null;
		orders30d: number | null;
		products: number | null;
		storageMb: number | null;
	};
	estimate: {
		complexityPoints: number;
		rolloutWaves: { wave: number; labelKey: string; modules: string[] }[];
		quotaWarnings: { quota: string; needed: number; limit: number }[];
	};
}

const PACK_LABELS: Record<string, Localized> = {
	"retail-electronics": {
		vi: "Bán lẻ điện máy / công nghệ",
		en: "Electronics & tech retail",
	},
	fnb: { vi: "Nhà hàng, quán ăn, cà phê", en: "Restaurants & cafés (F&B)" },
	services: { vi: "Dịch vụ", en: "Services" },
	fashion: { vi: "Thời trang", en: "Fashion" },
	pharmacy: { vi: "Nhà thuốc / dược phẩm", en: "Pharmacy" },
	spa: { vi: "Spa / làm đẹp", en: "Spa & beauty" },
	"building-materials": { vi: "Vật liệu xây dựng", en: "Building materials" },
	manufacturing: { vi: "Sản xuất", en: "Manufacturing" },
};
const SCALE_LABELS: Record<string, Localized> = {
	"single-store": { vi: "1 cửa hàng / 1 cơ sở", en: "Single store / site" },
	"small-chain": { vi: "Chuỗi nhỏ 2–5 điểm", en: "Small chain, 2–5 sites" },
	chain: { vi: "Chuỗi 6–20 điểm", en: "Chain, 6–20 sites" },
	enterprise: {
		vi: "Doanh nghiệp lớn / nhiều chi nhánh",
		en: "Enterprise / many branches",
	},
};
const WAVE_LABELS: Record<string, Localized> = {
	"mer.platform.composer.waveCore": {
		vi: "Đợt 1 — Nền tảng lõi (CORE)",
		en: "Wave 1 — Core platform",
	},
	"mer.platform.composer.waveTrade": {
		vi: "Đợt 2 — Nghiệp vụ ngành",
		en: "Wave 2 — Trade operations",
	},
	"mer.platform.composer.waveGrowth": {
		vi: "Đợt 3 — Mở rộng & tăng trưởng",
		en: "Wave 3 — Growth & extensions",
	},
};

function siteBase(): string {
	return `${merPlatformApiBase()}/public/mer-platform/${encodeURIComponent(merPlatformSiteKey())}`;
}

async function fetchOptions(): Promise<ComposerOptions | null> {
	try {
		const response = await fetch(`${siteBase()}/composer/options`, {
			headers: { accept: "application/json" },
			// No timeout here hung the page on "loading" forever when
			// the API stalled; fail into the retry/Zalo state instead.
			signal: AbortSignal.timeout(12000),
		});
		if (!response.ok) return null;
		const payload = (await response.json()) as { data?: ComposerOptions };
		return payload.data ?? null;
	} catch {
		return null;
	}
}

async function composeSolution(
	body: Record<string, unknown>,
): Promise<ComposedSolution | null> {
	try {
		const response = await fetch(`${siteBase()}/composer/compose`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				accept: "application/json",
			},
			body: JSON.stringify(body),
			signal: AbortSignal.timeout(12000),
		});
		if (!response.ok) return null;
		const payload = (await response.json()) as { data?: ComposedSolution };
		return payload.data ?? null;
	} catch {
		return null;
	}
}

export function SolutionComposerView() {
	const { pick, language } = useLanguage();
	const [options, setOptions] = useState<ComposerOptions | null>(null);
	const [optionsFailed, setOptionsFailed] = useState(false);
	const [packCode, setPackCode] = useState("");
	const [scale, setScale] = useState("small-chain");
	const [branches, setBranches] = useState(3);
	const [users, setUsers] = useState(10);
	const [extras, setExtras] = useState<string[]>([]);
	const [moduleQuery, setModuleQuery] = useState("");
	const [result, setResult] = useState<ComposedSolution | null>(null);
	const [composing, setComposing] = useState(false);
	const [composeFailed, setComposeFailed] = useState(false);
	const [lead, setLead] = useState({
		name: "",
		phone: "",
		note: "",
		website: "",
	});
	const [leadState, setLeadState] = useState<
		"idle" | "saving" | "saved" | "failed"
	>("idle");
	const [leadError, setLeadError] = useState("");
	const composeSeq = useRef(0);

	const loadOptions = useCallback(async () => {
		setOptionsFailed(false);
		const data = await fetchOptions();
		if (data) {
			setOptions(data);
			setPackCode(
				(current) => current || data.industryPacks[0]?.code || "",
			);
		} else {
			setOptionsFailed(true);
		}
	}, []);
	useEffect(() => {
		void loadOptions();
	}, [loadOptions]);

	// Re-compose whenever the configuration changes (debounced): the
	// result panel always reflects the backend engine, not local math.
	useEffect(() => {
		if (!options) return;
		const seq = ++composeSeq.current;
		setComposing(true);
		const timer = window.setTimeout(() => {
			void composeSolution({
				...(packCode ? { industryPackCode: packCode } : {}),
				scale,
				branches: Math.min(10000, Math.max(1, branches || 1)),
				users: Math.min(100000, Math.max(1, users || 1)),
				extraModules: extras.filter(
					(slug) =>
						!pack?.recommendedModules.includes(slug) &&
						!options?.modules.find((m) => m.slug === slug)?.core,
				),
			}).then((data) => {
				if (composeSeq.current !== seq) return;
				setComposing(false);
				if (data) {
					setResult(data);
					setComposeFailed(false);
				} else {
					setComposeFailed(true);
				}
			});
		}, 300);
		return () => window.clearTimeout(timer);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [options, packCode, scale, branches, users, extras]);

	const moduleName = useCallback(
		(slug: string) =>
			options?.modules.find((m) => m.slug === slug)?.name ?? slug,
		[options],
	);
	const pack = options?.industryPacks.find((p) => p.code === packCode);
	const selectableModules = useMemo(() => {
		const inPack = new Set(pack?.recommendedModules ?? []);
		return (options?.modules ?? []).filter(
			(m) =>
				!m.core &&
				!inPack.has(m.slug) &&
				matchesSearch(`${m.name} ${m.slug} ${m.group}`, moduleQuery),
		);
	}, [options, pack, moduleQuery]);

	const summary = result
		? [
				pick({
					vi: "Cấu hình giải pháp MER Platform",
					en: "MER Platform solution configuration",
				}),
				`${pick({ vi: "Ngành", en: "Industry" })}: ${pack ? pick(PACK_LABELS[pack.code] ?? { vi: pack.name, en: pack.name }) : "—"}`,
				`${pick({ vi: "Quy mô", en: "Scale" })}: ${pick(SCALE_LABELS[result.scale] ?? { vi: result.scale, en: result.scale })} · ${result.branches} ${pick({ vi: "chi nhánh", en: "branches" })} · ${result.users} ${pick({ vi: "người dùng", en: "users" })}`,
				`${pick({ vi: "Gói đề xuất", en: "Recommended package" })}: ${result.recommendedTier} · ${result.modules.length} module`,
				`Module: ${result.modules.join(", ")}`,
			].join("\n")
		: "";

	const submitLead = async (event: React.FormEvent) => {
		event.preventDefault();
		if (!result || leadState === "saving") return;
		if (lead.name.trim().length < 2) {
			setLeadError(
				pick({
					vi: "Nhập tên của bạn để MER liên hệ lại.",
					en: "Enter your name so MER can reply.",
				}),
			);
			return;
		}
		if (!isValidVnPhone(lead.phone)) {
			setLeadError(
				pick({
					vi: "Số điện thoại chưa đúng (di động Việt Nam).",
					en: "Enter a valid Vietnamese mobile number.",
				}),
			);
			return;
		}
		setLeadError("");
		setLeadState("saving");
		const saved = await submitMerSubmission({
			kind: "estimate",
			name: lead.name.trim(),
			phone: lead.phone.trim(),
			subject: pick({
				vi: "Cấu hình giải pháp MER Platform",
				en: "MER Platform solution configuration",
			}),
			message: [summary, lead.note.trim()].filter(Boolean).join("\n"),
			sourcePath: "/cau-hinh-giai-phap",
			locale: language === "en" ? "en" : "vi",
			honeypot: lead.website,
			payload: {
				source: "solution-composer",
				industryPackCode: result.industryPackCode ?? "",
				scale: result.scale,
				branches: result.branches,
				users: result.users,
				recommendedTier: result.recommendedTier,
				complexityPoints: result.estimate.complexityPoints,
				modules: result.modules,
				extraModules: extras.filter(
					(slug) =>
						!pack?.recommendedModules.includes(slug) &&
						!options?.modules.find((m) => m.slug === slug)?.core,
				),
			},
		});
		setLeadState(saved.ok ? "saved" : "failed");
		if (!saved.ok) {
			setLeadError(
				pick({
					vi: "Chưa gửi được cấu hình. Thử lại sau ít phút hoặc nhắn Zalo cho MER kèm tóm tắt bên trên.",
					en: "The configuration could not be sent yet. Retry shortly or message MER on Zalo with the summary above.",
				}),
			);
		}
	};

	return (
		<>
			<PageHero
				compact
				kicker="MER Platform"
				title={pick({
					vi: "Cấu hình giải pháp theo ngành & quy mô",
					en: "Configure a solution by industry & scale",
				})}
				lead={pick({
					vi: "Chọn ngành, quy mô và module bạn cần — hệ thống MER ghép sẵn nền tảng lõi, gói ngành và module chọn thêm thành một cấu hình thật, kèm gói đề xuất và lộ trình triển khai. Giá chốt sau khi MER khảo sát phạm vi, không báo giá ảo.",
					en: "Pick your industry, scale and the modules you need — MER composes the core platform, industry pack and extras into a real configuration with a recommended package and rollout waves. Pricing follows a scope survey; no invented quotes.",
				})}
				crumbs={[
					{ href: "/", label: pick({ vi: "Trang chủ", en: "Home" }) },
					{
						href: "/bang-gia",
						label: pick({ vi: "Bảng giá", en: "Pricing" }),
					},
					{
						label: pick({
							vi: "Cấu hình giải pháp",
							en: "Solution configurator",
						}),
					},
				]}
				visualSlug="mer-platform"
				visualSrc="/images/mer-wide-img-erp-dashboard.svg"
				visualAlt="MER Platform"
			/>
			<section className={styles.section}>
				<div className={styles.container}>
					{optionsFailed ? (
						<div className={composer.panel} role="alert">
							<p className={composer.error}>
								{pick({
									vi: "Chưa tải được dữ liệu cấu hình lúc này. MER không hiển thị cấu hình mẫu thay thế — bạn thử lại, hoặc xem bảng giá, vào demo admin, đặt lịch tư vấn hay nhắn Zalo.",
									en: "Configuration data could not be loaded right now. MER will not show a sample configuration instead — retry, or see pricing, open the admin demo, book a consultation or message us on Zalo.",
								})}
							</p>
							<div className={composer.actions}>
								<button
									type="button"
									className={styles.btnGold}
									onClick={() => void loadOptions()}
								>
									{pick({ vi: "Thử tải lại", en: "Retry" })}
								</button>
								<Link
									className={styles.btnBrown}
									href="/bang-gia"
								>
									{pick({
										vi: "Xem bảng giá",
										en: "See pricing",
									})}
								</Link>
								<Link
									className={styles.btnBrown}
									href="/demo-admin"
								>
									{pick({
										vi: "Vào demo admin",
										en: "Open admin demo",
									})}
								</Link>
								<a
									className={styles.btnBrown}
									href={ZALO_URL}
									target="_blank"
									rel="noopener noreferrer"
								>
									Zalo
								</a>
							</div>
						</div>
					) : !options ? (
						<p role="status">
							{pick({
								vi: "Đang tải dữ liệu cấu hình…",
								en: "Loading configuration data…",
							})}
						</p>
					) : (
						<div className={composer.grid}>
							<div className={composer.panel}>
								<span className={composer.label}>
									{pick({
										vi: "1. Ngành của bạn",
										en: "1. Your industry",
									})}
								</span>
								<div
									className={composer.chipRow}
									role="group"
									aria-label={pick({
										vi: "Ngành",
										en: "Industry",
									})}
								>
									{options.industryPacks.map((item) => (
										<button
											key={item.code}
											type="button"
											aria-pressed={
												packCode === item.code
											}
											className={`${composer.chip} ${packCode === item.code ? composer.chipActive : ""}`}
											onClick={() =>
												setPackCode(item.code)
											}
										>
											{pick(
												PACK_LABELS[item.code] ?? {
													vi: item.name,
													en: item.name,
												},
											)}
										</button>
									))}
								</div>
								{pack ? (
									<p className={composer.hint}>
										{pick({
											vi: `Gói ngành gồm ${pack.recommendedModules.length} module nghiệp vụ, cộng nền tảng lõi bắt buộc.`,
											en: `The industry pack includes ${pack.recommendedModules.length} trade modules, plus the mandatory core platform.`,
										})}
									</p>
								) : null}

								<span className={composer.label}>
									{pick({
										vi: "2. Quy mô vận hành",
										en: "2. Operating scale",
									})}
								</span>
								<div
									className={composer.chipRow}
									role="group"
									aria-label={pick({
										vi: "Quy mô",
										en: "Scale",
									})}
								>
									{options.scales.map((item) => (
										<button
											key={item.scale}
											type="button"
											aria-pressed={scale === item.scale}
											className={`${composer.chip} ${scale === item.scale ? composer.chipActive : ""}`}
											onClick={() => setScale(item.scale)}
										>
											{pick(
												SCALE_LABELS[item.scale] ?? {
													vi: item.scale,
													en: item.scale,
												},
											)}
										</button>
									))}
								</div>
								<div className={composer.twoCol}>
									<label>
										<span className={composer.label}>
											{pick({
												vi: "Số chi nhánh / điểm bán",
												en: "Branches / sites",
											})}
										</span>
										<input
											className={composer.input}
											type="number"
											min={1}
											max={10000}
											inputMode="numeric"
											value={branches}
											onChange={(e) =>
												setBranches(
													Number(e.target.value),
												)
											}
										/>
									</label>
									<label>
										<span className={composer.label}>
											{pick({
												vi: "Số người dùng hệ thống",
												en: "System users",
											})}
										</span>
										<input
											className={composer.input}
											type="number"
											min={1}
											max={100000}
											inputMode="numeric"
											value={users}
											onChange={(e) =>
												setUsers(Number(e.target.value))
											}
										/>
									</label>
								</div>

								<span className={composer.label}>
									{pick({
										vi: "3. Module chọn thêm (ngoài gói ngành)",
										en: "3. Extra modules (beyond the pack)",
									})}
								</span>
								<input
									className={composer.input}
									type="search"
									value={moduleQuery}
									onChange={(e) =>
										setModuleQuery(e.target.value)
									}
									placeholder={pick({
										vi: "Tìm module, ví dụ: kho, kế toán, giao hàng…",
										en: "Search modules, e.g. warehouse, accounting, delivery…",
									})}
									aria-label={pick({
										vi: "Tìm module",
										en: "Search modules",
									})}
								/>
								<div
									className={composer.moduleList}
									style={{ marginTop: 10 }}
								>
									{selectableModules.length === 0 ? (
										<p
											className={composer.hint}
											role="status"
										>
											{pick({
												vi: "Không có module nào khớp từ khóa. Xóa từ khóa để xem toàn bộ.",
												en: "No module matches that search. Clear it to see all modules.",
											})}
										</p>
									) : (
										selectableModules.map((item) => {
											const active = extras.includes(
												item.slug,
											);
											return (
												<label
													key={item.slug}
													className={
														composer.moduleRow
													}
												>
													<input
														type="checkbox"
														checked={active}
														onChange={() =>
															setExtras((prev) =>
																active
																	? prev.filter(
																			(
																				s,
																			) =>
																				s !==
																				item.slug,
																		)
																	: [
																			...prev,
																			item.slug,
																		],
															)
														}
													/>
													<span>
														<span
															className={
																composer.moduleName
															}
														>
															{item.name}
														</span>
														<span
															className={
																composer.moduleMeta
															}
														>
															{item.slug} ·{" "}
															{item.group}
														</span>
													</span>
												</label>
											);
										})
									)}
								</div>
								<p className={composer.hint}>
									{pick({
										vi: "Module phụ thuộc được hệ thống tự kéo theo và ghi rõ ở kết quả — không cấu hình nửa vời.",
										en: "Dependencies are pulled in automatically and listed in the result — never a half-working configuration.",
									})}
								</p>
							</div>

							<div
								className={`${composer.panel} ${composer.panelDark}`}
								aria-live="polite"
							>
								{composeFailed ? (
									<p className={composer.error} role="alert">
										{pick({
											vi: "Chưa ghép được cấu hình lúc này. Thay đổi một lựa chọn để thử lại, hoặc nhắn Zalo cho MER.",
											en: "The configuration could not be composed right now. Change a selection to retry, or message MER on Zalo.",
										})}
									</p>
								) : !result ? (
									<p role="status">
										{pick({
											vi: "Đang ghép cấu hình…",
											en: "Composing your configuration…",
										})}
									</p>
								) : (
									<>
										<p className={composer.resultLabel}>
											{pick({
												vi: "Gói đề xuất",
												en: "Recommended package",
											})}
											{composing ? " …" : ""}
										</p>
										<p className={composer.resultBig}>
											{result.recommendedTier}
										</p>
										<p className={composer.hint}>
											{result.modules.length} module ·{" "}
											{result.estimate.complexityPoints}{" "}
											{pick({
												vi: "điểm phức tạp tham chiếu",
												en: "reference complexity points",
											})}
											{result.dependencyModules.length > 0
												? ` · ${result.dependencyModules.length} ${pick({ vi: "module phụ thuộc tự kéo theo", en: "dependency modules pulled in" })}`
												: ""}
										</p>
										<p className={composer.hint}>
											{pick({
												vi: "Hạn mức gói",
												en: "Package quotas",
											})}
											:{" "}
											{result.quotas.activeUsers === null
												? pick({
														vi: "người dùng không giới hạn",
														en: "unlimited users",
													})
												: `${result.quotas.activeUsers} ${pick({ vi: "người dùng", en: "users" })}`}
											{" · "}
											{result.quotas.products === null
												? pick({
														vi: "sản phẩm không giới hạn",
														en: "unlimited products",
													})
												: `${result.quotas.products.toLocaleString(language === "vi" ? "vi-VN" : "en-US")} ${pick({ vi: "sản phẩm", en: "products" })}`}
											{" · "}
											{result.quotas.orders30d === null
												? pick({
														vi: "đơn không giới hạn",
														en: "unlimited orders",
													})
												: `${result.quotas.orders30d.toLocaleString(language === "vi" ? "vi-VN" : "en-US")} ${pick({ vi: "đơn/30 ngày", en: "orders/30 days" })}`}
										</p>
										{result.estimate.quotaWarnings.map(
											(warning) => (
												<p
													key={warning.quota}
													className={composer.error}
													role="alert"
												>
													{pick({
														vi: `Nhu cầu ${warning.needed} vượt hạn mức ${warning.limit} của gói này — MER sẽ tư vấn gói hoặc hạn mức phù hợp khi khảo sát.`,
														en: `Your need of ${warning.needed} exceeds this package limit of ${warning.limit} — MER will advise the right package or quota during the survey.`,
													})}
												</p>
											),
										)}
										<p className={composer.resultLabel}>
											{pick({
												vi: "Module trong cấu hình",
												en: "Modules in this configuration",
											})}
										</p>
										<ul className={composer.moduleChips}>
											{result.modules.map((slug) => (
												<li key={slug} title={slug}>
													{moduleName(slug)}
												</li>
											))}
										</ul>
										<p className={composer.resultLabel}>
											{pick({
												vi: "Lộ trình triển khai",
												en: "Rollout waves",
											})}
										</p>
										{result.estimate.rolloutWaves.map(
											(wave) => (
												<p
													key={wave.wave}
													className={composer.wave}
												>
													<strong>
														{pick(
															WAVE_LABELS[
																wave.labelKey
															] ?? {
																vi: `Đợt ${wave.wave}`,
																en: `Wave ${wave.wave}`,
															},
														)}
														:
													</strong>{" "}
													{wave.modules
														.map(moduleName)
														.join(", ")}
												</p>
											),
										)}
										<p className={composer.hint}>
											{pick({
												vi: "Đây là cấu hình và gói đề xuất, chưa phải báo giá. MER khảo sát phạm vi thật rồi mới chốt chi phí và thời gian.",
												en: "This is a configuration and package recommendation, not a quote. MER surveys the real scope before fixing cost and timeline.",
											})}
										</p>
										<div className={composer.actions}>
											<Link
												className={styles.btnGold}
												href={`/dat-lich-tu-van?chu-de=${encodeURIComponent(summary)}`}
											>
												{pick({
													vi: "Đặt lịch tư vấn cấu hình này",
													en: "Book a consultation on this config",
												})}
											</Link>
											<Link
												className={styles.btnBrown}
												href="/bang-gia"
											>
												{pick({
													vi: "Xem bảng giá",
													en: "See pricing",
												})}
											</Link>
											<Link
												className={styles.btnBrown}
												href="/demo-admin"
											>
												{pick({
													vi: "Vào demo admin",
													en: "Open admin demo",
												})}
											</Link>
										</div>

										<form
											className={composer.leadForm}
											onSubmit={submitLead}
											noValidate
										>
											<span className={composer.label}>
												{pick({
													vi: "Gửi cấu hình để MER báo giá thật",
													en: "Send this configuration for a real quote",
												})}
											</span>
											<input
												type="text"
												name="website"
												value={lead.website}
												onChange={(e) =>
													setLead({
														...lead,
														website: e.target.value,
													})
												}
												style={{
													position: "absolute",
													left: "-9999px",
													width: 1,
													height: 1,
													opacity: 0,
													pointerEvents: "none",
												}}
												tabIndex={-1}
												autoComplete="off"
												aria-hidden="true"
											/>
											<div className={composer.twoCol}>
												<label>
													<span
														className={
															composer.label
														}
													>
														{pick({
															vi: "Tên của bạn",
															en: "Your name",
														})}{" "}
														*
													</span>
													<input
														className={
															composer.input
														}
														autoComplete="name"
														value={lead.name}
														onChange={(e) =>
															setLead({
																...lead,
																name: e.target
																	.value,
															})
														}
													/>
												</label>
												<label>
													<span
														className={
															composer.label
														}
													>
														{pick({
															vi: "Số điện thoại / Zalo",
															en: "Phone / Zalo",
														})}{" "}
														*
													</span>
													<input
														className={
															composer.input
														}
														type="tel"
														inputMode="tel"
														autoComplete="tel"
														value={lead.phone}
														onChange={(e) =>
															setLead({
																...lead,
																phone: e.target
																	.value,
															})
														}
													/>
												</label>
											</div>
											<label>
												<span
													className={composer.label}
												>
													{pick({
														vi: "Nhu cầu thêm (không bắt buộc)",
														en: "Anything else (optional)",
													})}
												</span>
												<input
													className={composer.input}
													value={lead.note}
													onChange={(e) =>
														setLead({
															...lead,
															note: e.target
																.value,
														})
													}
													placeholder={pick({
														vi: "Ví dụ: đang dùng Excel, cần chuyển dữ liệu…",
														en: "E.g. currently on Excel, need data migration…",
													})}
												/>
											</label>
											<div className={composer.actions}>
												<button
													type="submit"
													className={styles.btnGold}
													disabled={
														leadState === "saving"
													}
												>
													{leadState === "saving"
														? pick({
																vi: "Đang gửi…",
																en: "Sending…",
															})
														: pick({
																vi: "Gửi cấu hình cho MER",
																en: "Send configuration to MER",
															})}
												</button>
												<a
													className={styles.btnBrown}
													href={`${ZALO_URL}?text=${encodeURIComponent(summary)}`}
													target="_blank"
													rel="noopener noreferrer"
												>
													{pick({
														vi: "Gửi qua Zalo",
														en: "Send via Zalo",
													})}
												</a>
											</div>
											{leadState === "saved" ? (
												<p
													className={composer.success}
													role="status"
												>
													{pick({
														vi: "MER đã nhận cấu hình của bạn. Đội ngũ sẽ liên hệ lại để khảo sát phạm vi và báo giá thật.",
														en: "MER received your configuration. We will contact you to survey the scope and quote for real.",
													})}
												</p>
											) : null}
											{leadError ? (
												<p
													className={composer.error}
													role="alert"
												>
													{leadError}
												</p>
											) : null}
										</form>
									</>
								)}
							</div>
						</div>
					)}
				</div>
			</section>
		</>
	);
}
