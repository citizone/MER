/**
 * Shipped flex-pricing default (exact copy of DEFAULT_FLEX_PRICING_CONFIG
 * in apps/web/components/site/price-tool-data.ts). seedDefaults creates
 * + publishes it as the mer-platform price-tool item (slug flex-pricing)
 * so /bang-gia + /uoc-tinh-chi-phi read from the database and an admin
 * can edit it; existing items are never overwritten. A contract test
 * (tests/contract/mer-platform-price-tool-seed.test.ts) deep-compares
 * this copy with the web default so the two cannot drift silently.
 */
export const PRICE_TOOL_DEFAULT_DATA: Record<string, unknown> = {
	"version": 1,
	"budgetMinMillion": 3,
	"budgetMaxMillion": 3000,
	"budgetDefaultMillion": 50,
	"budgetPresetsMillion": [
		5,
		10,
		20,
		50,
		100,
		200,
		500,
		1000
	],
	"types": [
		{
			"id": "landing",
			"icon": "tag",
			"name": {
				"vi": "Landing page chiến dịch",
				"en": "Campaign landing page"
			},
			"desc": {
				"vi": "Một trang tập trung chuyển đổi cho sản phẩm/chiến dịch, form bắt lead về Zalo.",
				"en": "One conversion-focused page for a product/campaign, leads straight to Zalo."
			},
			"budget": [
				3,
				20
			],
			"weeks": [
				1,
				3
			],
			"recommended": [
				"seo",
				"crm"
			],
			"core": {
				"vi": "Một trang bán hàng/giới thiệu, form liên hệ và nút Zalo/gọi ngay.",
				"en": "One sales/intro page, contact form and instant Zalo/call buttons."
			}
		},
		{
			"id": "company",
			"icon": "building",
			"name": {
				"vi": "Website giới thiệu doanh nghiệp",
				"en": "Company / brochure website"
			},
			"desc": {
				"vi": "Trang giới thiệu, dịch vụ, bài viết và liên hệ, code tay theo Figma.",
				"en": "Company, service, article and contact pages, hand-coded from Figma."
			},
			"budget": [
				8,
				45
			],
			"weeks": [
				1,
				6
			],
			"recommended": [
				"seo",
				"multilang",
				"crm"
			],
			"core": {
				"vi": "Trang giới thiệu/dịch vụ, bài viết, form liên hệ và admin sửa nội dung.",
				"en": "Company/service pages, articles, contact form and a content admin."
			}
		},
		{
			"id": "ecom",
			"icon": "cart",
			"name": {
				"vi": "Website thương mại điện tử",
				"en": "E-commerce website"
			},
			"desc": {
				"vi": "Danh mục, giỏ hàng, đặt hàng, khách hàng và quản lý đơn thật.",
				"en": "Catalog, cart, checkout, customers and real order management."
			},
			"budget": [
				15,
				120
			],
			"weeks": [
				4,
				12
			],
			"slug": "thuong-mai-dien-tu",
			"recommended": [
				"payment",
				"shipping",
				"inventory",
				"crm"
			],
			"core": {
				"vi": "Danh mục, giỏ hàng, đặt hàng COD/chuyển khoản và quản lý đơn.",
				"en": "Catalog, cart, COD/bank-transfer checkout and order management."
			}
		},
		{
			"id": "realestate",
			"icon": "home",
			"name": {
				"vi": "Website bất động sản",
				"en": "Real estate website"
			},
			"desc": {
				"vi": "Dự án, tin đăng, tìm kiếm/lọc theo khu vực và nhận lead tư vấn.",
				"en": "Projects, listings, area search/filters and consultation leads."
			},
			"budget": [
				12,
				90
			],
			"weeks": [
				3,
				10
			],
			"slug": "bat-dong-san",
			"recommended": [
				"crm",
				"seo",
				"multilang"
			],
			"core": {
				"vi": "Danh sách dự án/tin, lọc khu vực-giá và form nhận lead.",
				"en": "Project/listing catalog, area-price filters and lead forms."
			}
		},
		{
			"id": "news",
			"icon": "news",
			"name": {
				"vi": "Website tin tức & nội dung",
				"en": "News & content website"
			},
			"desc": {
				"vi": "Tòa soạn số: chuyên mục, bài viết, tác giả, SEO và xuất bản nhanh.",
				"en": "Digital newsroom: sections, articles, authors, SEO and fast publishing."
			},
			"budget": [
				8,
				60
			],
			"weeks": [
				2,
				6
			],
			"slug": "tin-tuc-noi-dung",
			"recommended": [
				"seo",
				"multilang",
				"reporting"
			],
			"core": {
				"vi": "Chuyên mục, bài viết, tác giả và đăng bài nhanh chuẩn SEO.",
				"en": "Sections, articles, authors and fast SEO-ready publishing."
			}
		},
		{
			"id": "classifieds",
			"icon": "tag",
			"name": {
				"vi": "Website rao vặt & đăng tin",
				"en": "Classifieds website"
			},
			"desc": {
				"vi": "Đăng tin, duyệt tin, tìm kiếm, gói tin và quản trị người dùng.",
				"en": "Posting, moderation, search, listing packages and user management."
			},
			"budget": [
				20,
				120
			],
			"weeks": [
				4,
				12
			],
			"slug": "dang-tin-rao-vat",
			"recommended": [
				"payment",
				"crm",
				"reporting"
			],
			"core": {
				"vi": "Đăng tin, duyệt tin, tìm kiếm và quản trị người dùng.",
				"en": "Posting, moderation, search and user management."
			}
		},
		{
			"id": "fnb",
			"icon": "cup",
			"name": {
				"vi": "Website nhà hàng, F&B & dịch vụ",
				"en": "Restaurant, F&B & services"
			},
			"desc": {
				"vi": "Thực đơn/dịch vụ, đặt bàn/đặt lịch và kênh liên hệ rõ ràng.",
				"en": "Menu/services, table or appointment booking and clear contact channels."
			},
			"budget": [
				8,
				45
			],
			"weeks": [
				2,
				6
			],
			"slug": "fnb-dich-vu",
			"recommended": [
				"booking",
				"payment",
				"crm"
			],
			"core": {
				"vi": "Thực đơn/dịch vụ, đặt bàn/đặt lịch và kênh liên hệ rõ.",
				"en": "Menu/services, table/appointment booking and clear contact channels."
			}
		},
		{
			"id": "travel",
			"icon": "pin",
			"name": {
				"vi": "Website du lịch & khách sạn",
				"en": "Travel & hotel website"
			},
			"desc": {
				"vi": "Tour/phòng, lịch khởi hành, đặt chỗ và nhận yêu cầu tư vấn.",
				"en": "Tours/rooms, departure schedules, reservations and enquiry capture."
			},
			"budget": [
				15,
				90
			],
			"weeks": [
				4,
				12
			],
			"recommended": [
				"booking",
				"payment",
				"multilang"
			],
			"core": {
				"vi": "Tour/phòng, lịch khởi hành và nhận yêu cầu đặt chỗ.",
				"en": "Tours/rooms, schedules and reservation enquiries."
			}
		},
		{
			"id": "education",
			"icon": "book",
			"name": {
				"vi": "Website giáo dục & khóa học",
				"en": "Education & courses website"
			},
			"desc": {
				"vi": "Khóa học, lịch khai giảng, đăng ký học và quản trị học viên.",
				"en": "Courses, class schedules, enrolment and student management."
			},
			"budget": [
				15,
				90
			],
			"weeks": [
				3,
				10
			],
			"recommended": [
				"booking",
				"payment",
				"crm"
			],
			"core": {
				"vi": "Khóa học, lịch khai giảng và đăng ký học.",
				"en": "Courses, class schedules and enrolment."
			}
		},
		{
			"id": "health",
			"icon": "heart",
			"name": {
				"vi": "Website y tế & phòng khám",
				"en": "Healthcare & clinic website"
			},
			"desc": {
				"vi": "Dịch vụ, bác sĩ, đặt lịch khám và chăm sóc khách hàng sau khám.",
				"en": "Services, doctors, appointment booking and after-visit care."
			},
			"budget": [
				12,
				70
			],
			"weeks": [
				3,
				8
			],
			"slug": "nha-thuoc",
			"recommended": [
				"booking",
				"crm",
				"seo"
			],
			"core": {
				"vi": "Dịch vụ, bác sĩ và đặt lịch khám.",
				"en": "Services, doctors and appointment booking."
			}
		},
		{
			"id": "erp",
			"icon": "grid",
			"name": {
				"vi": "Hệ thống ERP / CRM doanh nghiệp",
				"en": "Enterprise ERP / CRM system"
			},
			"desc": {
				"vi": "Bán hàng, kho, mua hàng, tài chính, nhân sự và báo cáo quản trị.",
				"en": "Sales, inventory, purchasing, finance, HR and management reporting."
			},
			"budget": [
				50,
				600
			],
			"weeks": [
				8,
				24
			],
			"slug": "ban-le-erp",
			"recommended": [
				"inventory",
				"crm",
				"reporting",
				"admin"
			],
			"core": {
				"vi": "Một đến hai nghiệp vụ lõi chạy thật, phân quyền và báo cáo cơ bản.",
				"en": "One or two core workflows running for real, permissions and basic reports."
			}
		},
		{
			"id": "app",
			"icon": "phone",
			"name": {
				"vi": "Ứng dụng di động (app)",
				"en": "Mobile app"
			},
			"desc": {
				"vi": "App khách hàng hoặc nội bộ, đồng bộ dữ liệu với hệ thống MER.",
				"en": "Customer or internal app, synced with the MER system data."
			},
			"budget": [
				25,
				400
			],
			"weeks": [
				6,
				20
			],
			"recommended": [
				"payment",
				"crm",
				"reporting"
			],
			"core": {
				"vi": "App iOS/Android một luồng chính kèm trang quản trị cơ bản.",
				"en": "iOS/Android app with one main flow and a basic admin."
			}
		},
		{
			"id": "platform",
			"icon": "layers",
			"name": {
				"vi": "Nền tảng riêng nhiều website",
				"en": "Custom multi-site platform"
			},
			"desc": {
				"vi": "CORE + pack ngành + module chọn thêm, frontend riêng từng site.",
				"en": "CORE + industry packs + add-on modules, bespoke frontend per site."
			},
			"budget": [
				120,
				2000
			],
			"weeks": [
				12,
				36
			],
			"slug": "nen-tang-tuy-bien",
			"recommended": [
				"admin",
				"integration",
				"reporting",
				"multibranch"
			],
			"core": {
				"vi": "CORE dùng chung, một pack ngành và frontend riêng cho site đầu tiên.",
				"en": "Shared CORE, one industry pack and a bespoke frontend for the first site."
			}
		}
	],
	"features": [
		{
			"id": "payment",
			"group": "commerce",
			"name": {
				"vi": "Thanh toán trực tuyến",
				"en": "Online payments"
			},
			"desc": {
				"vi": "Cổng thanh toán, ví điện tử, QR ngân hàng và đối soát.",
				"en": "Gateways, e-wallets, bank QR and reconciliation."
			},
			"budget": 12,
			"weeks": 1,
			"priority": 1,
			"benefit": {
				"vi": "Khách trả tiền ngay trên web, tiền về rõ ràng, đỡ chốt tay qua tin nhắn.",
				"en": "Customers pay on the site, money is traceable, less manual closing in chat."
			}
		},
		{
			"id": "shipping",
			"group": "commerce",
			"name": {
				"vi": "Vận chuyển & COD",
				"en": "Shipping & COD"
			},
			"desc": {
				"vi": "Phí ship, trạng thái giao hàng và thu hộ đối soát.",
				"en": "Shipping fees, delivery states and COD reconciliation."
			},
			"budget": 12,
			"weeks": 1,
			"priority": 2,
			"benefit": {
				"vi": "Phí ship và trạng thái giao tự cập nhật, khách đỡ hỏi 'đơn em đâu'.",
				"en": "Shipping fees and delivery status update automatically, fewer 'where is my order' messages."
			}
		},
		{
			"id": "inventory",
			"group": "operations",
			"name": {
				"vi": "Kho & POS bán hàng",
				"en": "Inventory & POS"
			},
			"desc": {
				"vi": "Tồn kho thật, nhập/xuất, bán tại quầy đồng bộ online.",
				"en": "Real stock, in/out movements, in-store POS synced online."
			},
			"budget": 35,
			"weeks": 3,
			"priority": 1,
			"benefit": {
				"vi": "Biết chính xác còn bao nhiêu hàng, bán online và tại quầy không lệch nhau.",
				"en": "Know exactly what is in stock; online and in-store sales never drift apart."
			}
		},
		{
			"id": "crm",
			"group": "operations",
			"name": {
				"vi": "CRM khách hàng",
				"en": "Customer CRM"
			},
			"desc": {
				"vi": "Hồ sơ khách, lịch sử mua, chăm sóc và khuyến mãi.",
				"en": "Customer profiles, purchase history, care and promotions."
			},
			"budget": 25,
			"weeks": 2,
			"priority": 2,
			"benefit": {
				"vi": "Nhớ từng khách đã mua gì để chăm sóc và bán lại, không phụ thuộc trí nhớ nhân viên.",
				"en": "Remember what each customer bought to care and resell, without relying on staff memory."
			}
		},
		{
			"id": "multibranch",
			"group": "operations",
			"name": {
				"vi": "Đa chi nhánh / đa kho",
				"en": "Multi-branch / multi-warehouse"
			},
			"desc": {
				"vi": "Phân quyền theo chi nhánh, điều chuyển và báo cáo gộp.",
				"en": "Branch permissions, transfers and consolidated reporting."
			},
			"budget": 30,
			"weeks": 3,
			"priority": 3,
			"benefit": {
				"vi": "Mỗi chi nhánh thấy đúng phần của mình, chủ xem báo cáo gộp toàn hệ thống.",
				"en": "Each branch sees only its part; owners see consolidated reports."
			}
		},
		{
			"id": "admin",
			"group": "operations",
			"name": {
				"vi": "Admin nghiệp vụ chuyên sâu",
				"en": "Deep business admin"
			},
			"desc": {
				"vi": "Dashboard, phê duyệt, phân quyền sâu, nhật ký vận hành.",
				"en": "Dashboards, approvals, deep permissions, audit logs."
			},
			"budget": 45,
			"weeks": 3,
			"priority": 3,
			"benefit": {
				"vi": "Duyệt việc, phân quyền sâu và truy vết ai làm gì khi có sự cố.",
				"en": "Approvals, deep permissions and an audit trail when something goes wrong."
			}
		},
		{
			"id": "booking",
			"group": "experience",
			"name": {
				"vi": "Đặt lịch / đặt bàn / đặt phòng",
				"en": "Booking & reservations"
			},
			"desc": {
				"vi": "Lịch trống thật, nhắc hẹn và quản lý lượt đặt.",
				"en": "Real availability, reminders and reservation management."
			},
			"budget": 10,
			"weeks": 1,
			"priority": 1,
			"benefit": {
				"vi": "Khách tự chọn giờ còn trống, giảm trùng lịch và cuộc gọi qua lại.",
				"en": "Customers pick real free slots themselves, fewer clashes and phone tag."
			}
		},
		{
			"id": "multilang",
			"group": "experience",
			"name": {
				"vi": "Song ngữ Việt / Anh",
				"en": "Vietnamese / English"
			},
			"desc": {
				"vi": "Nội dung hai ngôn ngữ, tìm kiếm không dấu chuẩn xác.",
				"en": "Two-language content, accurate accent-insensitive search."
			},
			"budget": 8,
			"weeks": 1,
			"priority": 2,
			"benefit": {
				"vi": "Khách nước ngoài đọc được, tìm kiếm tiếng Việt có dấu/không dấu đều ra.",
				"en": "Foreign customers can read it; Vietnamese search works with or without accents."
			}
		},
		{
			"id": "mobile",
			"group": "experience",
			"name": {
				"vi": "App di động đồng bộ",
				"en": "Synced mobile app"
			},
			"desc": {
				"vi": "App khách hàng/nội bộ dùng chung dữ liệu hệ thống.",
				"en": "Customer/internal app sharing the system data."
			},
			"budget": 90,
			"weeks": 6,
			"priority": 3,
			"benefit": {
				"vi": "Khách mở app nhanh hơn web, nhận thông báo đẩy khi có ưu đãi/đơn mới.",
				"en": "Customers open the app faster than the web and get push offers/order updates."
			}
		},
		{
			"id": "seo",
			"group": "experience",
			"name": {
				"vi": "SEO nâng cao",
				"en": "Advanced SEO"
			},
			"desc": {
				"vi": "Cấu trúc SEO, tốc độ, dữ liệu có cấu trúc chuẩn Google.",
				"en": "SEO structure, speed and Google-ready structured data."
			},
			"budget": 10,
			"weeks": 1,
			"priority": 2,
			"benefit": {
				"vi": "Google hiểu đúng nội dung, trang tải nhanh, dễ được tìm thấy hơn.",
				"en": "Google understands the content, pages load fast and are easier to find."
			}
		},
		{
			"id": "integration",
			"group": "integration",
			"name": {
				"vi": "Tích hợp bên ngoài",
				"en": "External integrations"
			},
			"desc": {
				"vi": "Hóa đơn điện tử, sàn TMĐT, API đối tác theo khảo sát.",
				"en": "E-invoices, marketplaces, partner APIs per survey."
			},
			"budget": 15,
			"weeks": 2,
			"priority": 3,
			"benefit": {
				"vi": "Dữ liệu tự chảy sang hóa đơn/sàn/API đối tác, bớt nhập tay hai nơi.",
				"en": "Data flows to invoices/marketplaces/partner APIs, less double entry."
			}
		},
		{
			"id": "reporting",
			"group": "integration",
			"name": {
				"vi": "Báo cáo & KPI quản trị",
				"en": "Reporting & KPI"
			},
			"desc": {
				"vi": "Báo cáo doanh thu, tồn kho, hiệu suất và cảnh báo.",
				"en": "Revenue, stock and performance reports with alerts."
			},
			"budget": 18,
			"weeks": 2,
			"priority": 2,
			"benefit": {
				"vi": "Nhìn một màn hình biết doanh thu, tồn kho và chỗ đang rò tiền.",
				"en": "One screen shows revenue, stock and where money is leaking."
			}
		}
	],
	"runningCosts": [
		{
			"id": "domain",
			"name": {
				"vi": "Tên miền",
				"en": "Domain"
			},
			"range": [
				0.3,
				1.2
			],
			"unit": {
				"vi": "triệu/năm",
				"en": "million/yr"
			},
			"note": {
				"vi": ".com rẻ hơn, .vn/.com.vn uy tín trong nước hơn.",
				"en": ".com is cheaper, .vn/.com.vn reads more established locally."
			}
		},
		{
			"id": "hosting",
			"name": {
				"vi": "Hosting / máy chủ",
				"en": "Hosting / server"
			},
			"range": [
				0.6,
				6
			],
			"unit": {
				"vi": "triệu/năm",
				"en": "million/yr"
			},
			"note": {
				"vi": "Web nhỏ dùng hosting nhẹ; hệ thống nhiều người dùng cần VPS/cloud riêng.",
				"en": "Small sites run on light hosting; busy systems need their own VPS/cloud."
			}
		},
		{
			"id": "maintenance",
			"name": {
				"vi": "Bảo trì kỹ thuật",
				"en": "Technical maintenance"
			},
			"range": [
				0.3,
				0.8
			],
			"unit": {
				"vi": "triệu/tháng",
				"en": "million/mo"
			},
			"note": {
				"vi": "Sao lưu, vá bảo mật, theo dõi vận hành; MER bảo trì dài hạn sau bàn giao.",
				"en": "Backups, security patches, uptime watching; MER maintains long-term after handover."
			}
		},
		{
			"id": "content-seo",
			"name": {
				"vi": "Nội dung & SEO vận hành",
				"en": "Content & SEO operation"
			},
			"range": [
				2.5,
				10
			],
			"unit": {
				"vi": "triệu/tháng",
				"en": "million/mo"
			},
			"note": {
				"vi": "Tùy số bài/sản phẩm mỗi tháng; tự làm được nếu có người phụ trách.",
				"en": "Depends on articles/products per month; doable in-house with an owner."
			}
		}
	],
	"paymentStages": [
		{
			"title": {
				"vi": "Khảo sát & chốt Figma",
				"en": "Survey & Figma sign-off"
			},
			"body": {
				"vi": "Thống nhất phạm vi, Figma và báo giá văn bản trước khi code; không chốt giá miệng.",
				"en": "Scope, Figma and a written quote are agreed before coding; no verbal-only prices."
			}
		},
		{
			"title": {
				"vi": "Bản chạy thử để nghiệm thu",
				"en": "Working build for review"
			},
			"body": {
				"vi": "Bạn dùng thử bản thật theo từng hạng mục đã thống nhất, góp ý trên sản phẩm chạy được.",
				"en": "You try the real build against the agreed items and comment on a working product."
			}
		},
		{
			"title": {
				"vi": "Bàn giao & bảo trì",
				"en": "Handover & maintenance"
			},
			"body": {
				"vi": "Thanh toán chia theo các mốc bàn giao này, tỷ lệ cụ thể ghi trong hợp đồng hai bên cùng thống nhất — không bắt buộc một khuôn cố định.",
				"en": "Payment is split across these delivery milestones, with the exact split agreed in the contract — no fixed mold imposed."
			}
		}
	]
};
