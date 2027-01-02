/**
 * Shipped pillar taxonomy copy seed for the mer-platform "site-copy" items
 * (vi + en): exactly the bilingual text apps/web/components/site/pillars-data.ts renders at seed
 * time, projected per locale (Localized { vi, en } leaves become the
 * locale string; localized string lists become string lists).
 * Plain strings that are identifiers or artwork (slug, icon path,
 * href, image, date, id, stat value) and numbers stay in code and
 * are NOT in this tree — the web merge only ever overrides text
 * leaves that exist in the built-in structures, fail-closed per
 * field. Module/route counts stay {{moduleCount}} / {{routeCount}}
 * tokens resolved at render time. Regenerate from the web module
 * when the shipped copy changes; seedDefaults never overwrites an
 * admin-edited item.
 */
export const SITE_COPY_PILLARS_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"techCategories": [
				{
					"label": "Linh kiện",
					"desc": "CPU, mainboard, RAM, SSD, VGA, nguồn, vỏ case và tản nhiệt cho máy lắp ráp, nâng cấp."
				},
				{
					"label": "Laptop",
					"desc": "Laptop văn phòng, gaming, đồ họa và học tập — tư vấn đúng cấu hình theo nhu cầu thật."
				},
				{
					"label": "PC & Máy bàn",
					"desc": "PC lắp sẵn và build theo yêu cầu cho game, đồ họa, văn phòng và doanh nghiệp."
				},
				{
					"label": "Điện thoại",
					"desc": "Điện thoại chính hãng và máy đã qua sử dụng kiểm tra kỹ, rõ tình trạng, rõ bảo hành."
				},
				{
					"label": "Máy tính bảng",
					"desc": "Máy tính bảng cho học tập, làm việc, vẽ và giải trí, kèm phụ kiện bút và bàn phím."
				},
				{
					"label": "Phụ kiện",
					"desc": "Màn hình, bàn phím, chuột, tai nghe, ổ cứng di động, cáp sạc và đồ chơi công nghệ."
				}
			],
			"foodCategories": [
				{
					"label": "Ăn vặt",
					"desc": "Đồ ăn vặt đóng gói, khô, bánh kẹo và món nhâm nhi cho mọi lúc trong ngày."
				},
				{
					"label": "Đồ ăn",
					"desc": "Món ăn chế biến sẵn và đồ ăn nhà làm, đặt trước để MER chuẩn bị và giao tận nơi."
				},
				{
					"label": "Hải sản",
					"desc": "Hải sản tươi và đông lạnh rõ nguồn gốc, báo giá theo ngày để bạn chốt trước khi giao."
				},
				{
					"label": "Đặc sản",
					"desc": "Đặc sản vùng miền chọn lọc, đóng gói kỹ để làm quà hoặc dùng trong gia đình."
				},
				{
					"label": "Đồ uống",
					"desc": "Cà phê, trà, nước đóng chai và đồ uống pha sẵn giao kèm món ăn của bạn."
				}
			],
			"classifiedCategories": [
				{
					"label": "Điện tử",
					"desc": "Điện thoại, laptop, máy tính, linh kiện và thiết bị điện tử đã qua sử dụng."
				},
				{
					"label": "Xe cộ",
					"desc": "Xe máy, ô tô, xe đạp và phụ tùng — xem xe trực tiếp trước khi quyết định."
				},
				{
					"label": "Nhà đất",
					"desc": "Nhà, đất, phòng trọ và mặt bằng cho thuê hoặc chuyển nhượng."
				},
				{
					"label": "Đồ gia dụng",
					"desc": "Nội thất, điện gia dụng và đồ dùng trong nhà còn tốt, giá hợp lý."
				},
				{
					"label": "Thời trang",
					"desc": "Quần áo, giày dép, túi xách và phụ kiện thời trang."
				},
				{
					"label": "Việc làm",
					"desc": "Tuyển dụng và tìm việc tại địa phương, liên hệ trực tiếp với người đăng."
				},
				{
					"label": "Dịch vụ",
					"desc": "Sửa chữa, vận chuyển, vệ sinh, dạy kèm và các dịch vụ quanh bạn."
				},
				{
					"label": "Khác",
					"desc": "Mọi thứ còn lại: đồ sưu tầm, thú cưng, cây cảnh và vật dụng linh tinh."
				}
			],
			"stockLabels": {
				"in-stock": "Còn hàng",
				"low-stock": "Sắp hết hàng",
				"out-of-stock": "Hết hàng",
				"preorder": "Đặt trước"
			},
			"conditionLabels": {
				"new": "Mới",
				"used": "Đã qua sử dụng",
				"refurbished": "Tân trang",
				"like-new": "Như mới",
				"good": "Còn tốt",
				"fair": "Khá"
			},
			"pillars": [
				{
					"name": "MER Platform",
					"tagline": "Xây dựng hệ thống website",
					"desc": "Website và hệ thống quản trị code tay theo Figma: frontend, backend, admin và bảo trì dài hạn cho doanh nghiệp.",
					"links": [
						{
							"label": "Giải pháp theo ngành"
						},
						{
							"label": "Sản phẩm & module"
						},
						{
							"label": "Dự án đã làm"
						},
						{
							"label": "Bảng giá"
						}
					]
				},
				{
					"name": "MER Tech",
					"tagline": "Linh kiện, laptop, PC & thiết bị số",
					"desc": "Linh kiện, laptop, PC, máy bàn, điện thoại và máy tính bảng — tư vấn đúng cấu hình, build máy, nâng cấp và sửa chữa.",
					"links": [
						{
							"label": "Linh kiện"
						},
						{
							"label": "Laptop"
						},
						{
							"label": "PC & Máy bàn"
						},
						{
							"label": "Điện thoại"
						},
						{
							"label": "Máy tính bảng"
						},
						{
							"label": "Phụ kiện"
						},
						{
							"label": "Tra cứu đơn hàng"
						}
					]
				},
				{
					"name": "MER Market",
					"tagline": "Chợ online: ăn vặt & rao vặt",
					"desc": "MER Ăn Vặt giao đồ ăn, hải sản, đặc sản tận nơi; MER Rao Vặt là nơi đăng tin mua bán quanh bạn, tin được duyệt trước khi hiển thị.",
					"links": [
						{
							"label": "MER Ăn Vặt"
						},
						{
							"label": "Hải sản"
						},
						{
							"label": "MER Rao Vặt"
						},
						{
							"label": "Đăng tin rao vặt"
						}
					]
				}
			],
			"pillarNavText": {
				"techDevices": "Thiết bị",
				"techServices": "Dịch vụ MER Tech",
				"techOrder": "Đặt hàng / hỏi hàng",
				"techOrderDesc": "Build PC, nâng cấp, sửa chữa, thu cũ đổi mới",
				"techWebsites": "Website điện thoại, điện máy",
				"techFeaturedDesc": "Linh kiện, laptop, PC, điện thoại và máy tính bảng — tư vấn đúng cấu hình, giá rõ ràng.",
				"techBrowse": "Xem sản phẩm",
				"foodBrand": "MER Ăn Vặt",
				"foodAll": "Tất cả món ăn",
				"foodOrder": "Đặt món",
				"classifiedBrand": "MER Rao Vặt",
				"classifiedPost": "Đăng tin miễn phí",
				"classifiedPostDesc": "Tin được duyệt trước khi hiển thị",
				"marketFeaturedDesc": "Chợ online của MER: ăn vặt giao tận nơi và rao vặt mua bán quanh bạn.",
				"marketEnter": "Vào chợ MER",
				"seafood": "Hải sản",
				"classifiedAll": "Tất cả tin đăng",
				"classifiedPostFooter": "Đăng tin rao vặt",
				"composer": "Cấu hình giải pháp",
				"composerDesc": "Ghép module theo ngành & quy mô, nhận gói đề xuất",
				"foodTrack": "Tra cứu đơn món",
				"foodTrackDesc": "Xem trạng thái bếp bằng mã đơn + số điện thoại",
				"techCart": "Giỏ hàng",
				"techWishlist": "Sản phẩm đã lưu",
				"techCompare": "So sánh sản phẩm",
				"techTrack": "Tra cứu đơn hàng"
			}
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"techCategories": [
				{
					"label": "Components",
					"desc": "CPUs, motherboards, RAM, SSDs, GPUs, PSUs, cases and cooling for builds and upgrades."
				},
				{
					"label": "Laptops",
					"desc": "Office, gaming, design and study laptops — matched to what you actually run."
				},
				{
					"label": "PCs & Desktops",
					"desc": "Prebuilt and custom PCs for gaming, design, office and business use."
				},
				{
					"label": "Phones",
					"desc": "Genuine phones and carefully checked pre-owned units with clear condition and warranty."
				},
				{
					"label": "Tablets",
					"desc": "Tablets for study, work, drawing and entertainment, with pen and keyboard accessories."
				},
				{
					"label": "Accessories",
					"desc": "Monitors, keyboards, mice, headsets, portable drives, cables and tech gear."
				}
			],
			"foodCategories": [
				{
					"label": "Snacks",
					"desc": "Packaged snacks, dried treats, cakes and sweets for any time of day."
				},
				{
					"label": "Food",
					"desc": "Prepared dishes and home-style food, ordered ahead so MER can prepare and deliver."
				},
				{
					"label": "Seafood",
					"desc": "Fresh and frozen seafood with clear sourcing, priced daily and confirmed before delivery."
				},
				{
					"label": "Specialties",
					"desc": "Selected regional specialties, carefully packed for gifts or family meals."
				},
				{
					"label": "Drinks",
					"desc": "Coffee, tea, bottled and ready-to-drink beverages delivered with your order."
				}
			],
			"classifiedCategories": [
				{
					"label": "Electronics",
					"desc": "Pre-owned phones, laptops, computers, components and electronics."
				},
				{
					"label": "Vehicles",
					"desc": "Motorbikes, cars, bicycles and parts — always inspect in person first."
				},
				{
					"label": "Property",
					"desc": "Houses, land, rooms and premises for rent or transfer."
				},
				{
					"label": "Home goods",
					"desc": "Furniture, appliances and household items in good shape at fair prices."
				},
				{
					"label": "Fashion",
					"desc": "Clothing, shoes, bags and fashion accessories."
				},
				{
					"label": "Jobs",
					"desc": "Local hiring and job seeking, contacting posters directly."
				},
				{
					"label": "Services",
					"desc": "Repairs, moving, cleaning, tutoring and other local services."
				},
				{
					"label": "Other",
					"desc": "Everything else: collectibles, pets, plants and miscellaneous items."
				}
			],
			"stockLabels": {
				"in-stock": "In stock",
				"low-stock": "Low stock",
				"out-of-stock": "Out of stock",
				"preorder": "Pre-order"
			},
			"conditionLabels": {
				"new": "New",
				"used": "Used",
				"refurbished": "Refurbished",
				"like-new": "Like new",
				"good": "Good",
				"fair": "Fair"
			},
			"pillars": [
				{
					"name": "MER Platform",
					"tagline": "Website systems, built end to end",
					"desc": "Hand-coded websites and management systems from Figma: frontend, backend, admin and long-term maintenance.",
					"links": [
						{
							"label": "Industry solutions"
						},
						{
							"label": "Products & modules"
						},
						{
							"label": "Delivered projects"
						},
						{
							"label": "Pricing"
						}
					]
				},
				{
					"name": "MER Tech",
					"tagline": "Components, laptops, PCs & devices",
					"desc": "Components, laptops, PCs, desktops, phones and tablets — honest advice, custom builds, upgrades and repairs.",
					"links": [
						{
							"label": "Components"
						},
						{
							"label": "Laptops"
						},
						{
							"label": "PCs & Desktops"
						},
						{
							"label": "Phones"
						},
						{
							"label": "Tablets"
						},
						{
							"label": "Accessories"
						},
						{
							"label": "Track your order"
						}
					]
				},
				{
					"name": "MER Market",
					"tagline": "Online market: snacks & classifieds",
					"desc": "MER Ăn Vặt delivers food, seafood and specialties; MER Rao Vặt is the local classifieds board, reviewed before listings go live.",
					"links": [
						{
							"label": "MER Ăn Vặt (food)"
						},
						{
							"label": "Seafood"
						},
						{
							"label": "MER Rao Vặt (classifieds)"
						},
						{
							"label": "Post a listing"
						}
					]
				}
			],
			"pillarNavText": {
				"techDevices": "Devices",
				"techServices": "MER Tech services",
				"techOrder": "Order or ask",
				"techOrderDesc": "Custom builds, upgrades, repairs, trade-ins",
				"techWebsites": "Phone & electronics websites",
				"techFeaturedDesc": "Components, laptops, PCs, phones and tablets — honest advice, clear prices.",
				"techBrowse": "Browse products",
				"foodBrand": "MER Ăn Vặt (food)",
				"foodAll": "All dishes",
				"foodOrder": "Order food",
				"classifiedBrand": "MER Rao Vặt (classifieds)",
				"classifiedPost": "Post a free listing",
				"classifiedPostDesc": "Reviewed before going live",
				"marketFeaturedDesc": "MER's online market: delivered food and local classifieds.",
				"marketEnter": "Enter MER Market",
				"seafood": "Seafood",
				"classifiedAll": "All listings",
				"classifiedPostFooter": "Post a listing",
				"composer": "Solution configurator",
				"composerDesc": "Compose modules by industry & scale, get a package recommendation",
				"foodTrack": "Track a food order",
				"foodTrackDesc": "Kitchen status by order code + phone",
				"techCart": "Cart",
				"techWishlist": "Saved products",
				"techCompare": "Compare products",
				"techTrack": "Track your order"
			}
		}
	}
};

