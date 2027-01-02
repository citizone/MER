/**
 * Shipped value-story copy seed for the mer-platform "site-copy" items
 * (vi + en): exactly the bilingual text apps/web/components/site/value-content.ts renders at seed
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
export const SITE_COPY_VALUE_DEFAULT_DATA: Readonly<
	Record<"vi" | "en", { version: number; copy: Record<string, unknown> }>
> = {
	"vi": {
		"version": 1,
		"copy": {
			"valueCopy": {
				"seoTitle": "Vì sao đáng đầu tư với team dev MER | MER Platform",
				"seoDescription": "Chi phí ẩn của làm rẻ rồi làm lại, bạn nhận được gì ở từng mức đầu tư từ 3 triệu đến vài tỷ, bằng chứng 24 dự án thật, {{moduleCount}} module, demo admin xem thật — giải thích dễ hiểu cho chủ doanh nghiệp.",
				"heroKicker": "Không bán website · Bán sự yên tâm vận hành",
				"heroTitle": "Bạn không trả tiền cho vài trang web. Bạn trả tiền để doanh nghiệp chạy nhẹ hơn mỗi ngày.",
				"heroLead": "Trang này giải thích thẳng, bằng ngôn ngữ đời thường: tiền của bạn đi đâu, nhận lại gì ở từng mức đầu tư, MER đã làm được gì thật, và vì sao bạn có thể kiểm chứng trước khi quyết định."
			},
			"hiddenCosts": [
				{
					"title": "Làm rẻ trước, làm lại sau — trả tiền hai lần",
					"pain": "Website làm vội vài triệu thường chỉ đẹp lúc bàn giao. Vài tháng sau muốn thêm bán hàng, thêm chi nhánh, thêm báo cáo là phải đập đi làm lại từ đầu, mất cả tiền lẫn thời gian chờ.",
					"mer": "MER xây trên nền CORE + module theo ngành: hôm nay làm website giới thiệu, mai gắn thêm bán hàng, kho, POS, CRM vào cùng một hệ thống, không xây lại backend/admin.",
					"benefit": "Mỗi đồng đầu tư cộng dồn thành tài sản, thay vì bị xóa sổ khi doanh nghiệp lớn lên.",
					"example": "Ví dụ: quán cà phê 1 chi nhánh hôm nay, mở thêm 3 chi nhánh năm sau chỉ cần bật thêm module kho/POS, dữ liệu cũ giữ nguyên."
				},
				{
					"title": "Mất dữ liệu, bị khóa chặt vào một nơi",
					"pain": "Nhiều nơi giữ luôn tài khoản, mã nguồn và dữ liệu khách hàng. Muốn đổi nhà cung cấp là mất lịch sử đơn hàng, danh sách khách, hoặc phải năn nỉ xin lại chính dữ liệu của mình.",
					"mer": "MER bàn giao rõ ràng phạm vi, dữ liệu nằm trong hệ thống của bạn, frontend/backend tách bạch, có bảo trì dài hạn sau bàn giao thay vì 'xong là hết trách nhiệm'.",
					"benefit": "Dữ liệu khách hàng và đơn hàng — tài sản quý nhất của doanh nghiệp — luôn thuộc về bạn.",
					"example": "Ví dụ: shop thời trang đổi đội vận hành vẫn giữ nguyên 3 năm lịch sử mua hàng để chăm sóc khách cũ."
				},
				{
					"title": "Web chậm, lỗi vặt — khách lặng lẽ bỏ đi",
					"pain": "Trang tải chậm, nút đặt hàng lỗi trên điện thoại, giá hiển thị sai: khách không phàn nàn, họ chỉ mua ở nơi khác. Bạn mất doanh thu mà không biết mất ở đâu.",
					"mer": "Frontend code tay theo Figma riêng của bạn (không WordPress chắp vá), backend kiểm tra đầu vào/đầu ra chặt, QA test trước bàn giao, tìm kiếm tiếng Việt có dấu/không dấu đều ra đúng.",
					"benefit": "Khách vào là thấy đúng sản phẩm, bấm là đặt được — mỗi lượt truy cập có cơ hội thành đơn hàng thật.",
					"example": "Ví dụ: khách gõ 'dien thoai' hay 'Điện thoại' đều ra đúng sản phẩm, không bỏ đi vì tìm không thấy."
				},
				{
					"title": "Nhân viên làm tay, chủ không nhìn thấy số",
					"pain": "Đơn hàng ghi sổ, tồn kho hỏi nhau qua tin nhắn, cuối tháng mới biết lãi lỗ. Chủ doanh nghiệp quyết định bằng cảm tính vì không có số liệu kịp thời.",
					"mer": "Admin quản trị thật theo từng module — đơn hàng, kho, khách hàng, báo cáo, biểu đồ — số liệu lấy từ cơ sở dữ liệu thật, không phải số giả để trưng bày.",
					"benefit": "Mở điện thoại là thấy hôm nay bán bao nhiêu, hàng nào sắp hết, chi nhánh nào đang yếu — quyết định bằng số thật.",
					"example": "Ví dụ: chuỗi bán lẻ thấy ngay mặt hàng tồn kho lâu ở chi nhánh này để chuyển sang chi nhánh đang cần."
				}
			],
			"investmentLevels": [
				{
					"range": "3–45 triệu VNĐ",
					"name": "Hiện diện chuyên nghiệp, làm đúng từ đầu",
					"gets": [
						"Website giới thiệu code tay theo Figma riêng, không dùng mẫu chắp vá",
						"Trang dịch vụ/sản phẩm, bài viết, liên hệ/Zalo/Messenger rõ ràng",
						"Nền móng sẵn để sau này gắn bán hàng, đặt lịch, quản trị mà không làm lại"
					],
					"example": "Hợp với: nhà hàng, salon, showroom, thương hiệu mới cần khách tin ngay từ lần xem đầu.",
					"nextStep": "Xem bảng giá tham khảo"
				},
				{
					"range": "30–150 triệu VNĐ",
					"name": "Bán hàng và vận hành trên một hệ thống",
					"gets": [
						"Bán hàng trực tuyến: sản phẩm, giỏ hàng, thanh toán, vận chuyển",
						"Admin quản lý đơn, kho, khách hàng bằng dữ liệu thật",
						"Song ngữ Việt/Anh, SEO chuẩn Google, tìm kiếm không dấu"
					],
					"example": "Hợp với: shop thời trang, mỹ phẩm, thực phẩm muốn thoát cảnh chốt đơn qua tin nhắn rời rạc.",
					"nextStep": "Ước tính chi phí của bạn"
				},
				{
					"range": "150 triệu – 1,2 tỷ VNĐ",
					"name": "Nền tảng riêng theo mô hình kinh doanh của bạn",
					"gets": [
						"Nhiều chi nhánh/kho, phân quyền nhân viên, báo cáo theo thời gian thực",
						"Module chọn thêm theo ngành: POS, CRM, đặt lịch, thành viên…",
						"Frontend riêng theo Figma cho từng thương hiệu/kênh bán"
					],
					"example": "Hợp với: chuỗi bán lẻ, phòng khám, bất động sản cần hệ thống lớn dần cùng doanh nghiệp.",
					"nextStep": "Đặt lịch tư vấn lộ trình"
				},
				{
					"range": "80 triệu – 2 tỷ VNĐ",
					"name": "ERP quản trị toàn diện, thay nhiều phần mềm rời rạc",
					"gets": [
						"{{moduleCount}} module đã có sẵn: bán hàng, kho, nhân sự, kế toán, chăm sóc khách…",
						"Quy trình phê duyệt, phân quyền, nhật ký kiểm tra rõ ràng",
						"Bảo trì dài hạn, nâng cấp module theo nhu cầu, không xây lại từ đầu"
					],
					"example": "Hợp với: doanh nghiệp muốn một hệ thống duy nhất thay cho Excel + nhiều phần mềm không nối nhau.",
					"nextStep": "Vào xem demo admin thật"
				}
			],
			"proofStats": [
				{
					"label": "dự án thật đã làm cho khách"
				},
				{
					"label": "module nghiệp vụ đã xây dựng"
				},
				{
					"label": "màn hình/chức năng (route) trong hệ thống"
				},
				{
					"label": "vai trò đủ trong team: Design · Dev · QA"
				}
			],
			"proofCards": [
				{
					"title": "Xem dự án thật, không xem ảnh mẫu",
					"body": "24 dự án thật thuộc nhiều ngành: bán lẻ, F&B, y tế, bất động sản, nội thất… Mỗi dự án bấm vào xem chi tiết được, không phải hình minh họa cho đẹp.",
					"cta": "Xem 24 dự án thật"
				},
				{
					"title": "Vào tận admin xem thật trước khi tin",
					"body": "Đừng tin lời giới thiệu. Hãy bấm vào demo admin, tự mở dashboard, danh sách đơn hàng, báo cáo — đó là hệ thống thật đang chạy, không phải bản vẽ trình diễn.",
					"cta": "Vào demo admin"
				},
				{
					"title": "Quy trình rõ ràng: Design → Dev → QA",
					"body": "Thiết kế Figma thống nhất trước, code tay Frontend/Backend tách bạch, QA kiểm thử rồi mới bàn giao. Bạn biết mình nhận gì trước khi trả tiền cho phần còn lại.",
					"cta": "Xem cách MER làm việc"
				},
				{
					"title": "Bảo trì dài hạn, gặp trực tiếp ở Sài Gòn",
					"body": "Bàn giao không phải là kết thúc. MER bảo trì dài hạn, nâng cấp theo nhu cầu. Team ở Sài Gòn — cần bàn sâu về phạm vi và ngân sách, gặp trực tiếp được.",
					"cta": "Đặt lịch gặp/tư vấn"
				}
			],
			"compareRows": [
				{
					"criterion": "Chi phí ban đầu",
					"template": "Thấp nhất",
					"freelance": "Trung bình, khó đoán",
					"mer": "Minh bạch theo khoảng, báo giá sau khảo sát"
				},
				{
					"criterion": "Đúng mô hình kinh doanh của bạn",
					"template": "Bạn phải theo mẫu có sẵn",
					"freelance": "Tùy tay nghề từng người",
					"mer": "Code tay theo Figma + module theo ngành"
				},
				{
					"criterion": "Khi doanh nghiệp lớn lên",
					"template": "Thường phải làm lại",
					"freelance": "Phụ thuộc người cũ còn làm không",
					"mer": "Gắn thêm module, không xây lại nền"
				},
				{
					"criterion": "Kiểm thử & chất lượng",
					"template": "Tự bạn kiểm tra",
					"freelance": "Hiếm khi có QA riêng",
					"mer": "Design/Dev/QA đủ vai trò"
				},
				{
					"criterion": "Sau bàn giao",
					"template": "Tự xoay xở",
					"freelance": "Khó tìm lại khi cần sửa",
					"mer": "Bảo trì dài hạn, gặp trực tiếp Sài Gòn"
				},
				{
					"criterion": "Dữ liệu của bạn",
					"template": "Nằm trên nền tảng của họ",
					"freelance": "Thường nằm ở tài khoản của họ",
					"mer": "Trong hệ thống của bạn, bàn giao rõ ràng"
				}
			],
			"compareHeads": {
				"criterion": "Tiêu chí",
				"template": "Mẫu có sẵn / nền tảng đóng gói",
				"freelance": "Thuê lẻ từng người",
				"mer": "Team dev MER"
			},
			"checklist": [
				{
					"question": "Có xem được sản phẩm thật đang chạy không?",
					"why": "Ảnh chụp màn hình ai cũng làm đẹp được; hệ thống thật mới chứng minh năng lực.",
					"merAnswer": "MER: demo admin vào xem thật + 24 dự án thật bấm xem chi tiết."
				},
				{
					"question": "Báo giá có ghi rõ nhận được gì, không nhận gì không?",
					"why": "Giá rẻ mà phạm vi mập mờ là nguồn gốc của phát sinh và tranh cãi.",
					"merAnswer": "MER: khoảng giá tham khảo công khai, báo giá chính xác sau khảo sát + Figma thống nhất."
				},
				{
					"question": "Ai thiết kế, ai code, ai kiểm thử?",
					"why": "Một người làm tất cả thường bỏ qua kiểm thử — lỗi sẽ do khách của bạn phát hiện.",
					"merAnswer": "MER: đủ Design/Dev/QA, Frontend/Backend tách bạch, không WordPress."
				},
				{
					"question": "Sau bàn giao, ai bảo trì và trong bao lâu?",
					"why": "Website là tài sản vận hành nhiều năm, không phải món hàng mua đứt.",
					"merAnswer": "MER: bảo trì dài hạn sau bàn giao, nâng cấp module theo nhu cầu."
				},
				{
					"question": "Dữ liệu và hệ thống có thuộc về bạn không?",
					"why": "Bị khóa dữ liệu nghĩa là bạn không thật sự sở hữu doanh nghiệp số của mình.",
					"merAnswer": "MER: dữ liệu trong hệ thống của bạn, phạm vi bàn giao ghi rõ."
				},
				{
					"question": "Gặp trực tiếp để bàn việc lớn được không?",
					"why": "Quyết định đầu tư lớn cần nhìn mặt, hỏi thẳng, chốt rõ — không chỉ qua tin nhắn.",
					"merAnswer": "MER: team ở Sài Gòn, đặt lịch gặp trực tiếp được."
				}
			],
			"moneyFaq": [
				{
					"q": "Ngân sách của tôi nhỏ, có nên bắt đầu không?",
					"a": "Nên bắt đầu đúng quy mô. Mức 3–45 triệu đã có website chuyên nghiệp trên nền móng mở rộng được. Quan trọng là đừng mua rẻ đến mức phải làm lại — bắt đầu nhỏ nhưng đúng nền thì mỗi bước sau đều cộng dồn."
				},
				{
					"q": "Vì sao không báo một giá cố định ngay từ đầu?",
					"a": "Vì cùng một câu 'làm web bán hàng' có thể là shop vài chục sản phẩm hoặc chuỗi nhiều chi nhánh có kho/POS/đối soát. Báo rẻ trước khi khảo sát thường là cắt ngầm phạm vi. MER công khai khoảng giá tham khảo, khảo sát + chốt Figma rồi báo giá chính xác một lần, ghi rõ bàn giao."
				},
				{
					"q": "Làm với MER có đắt hơn mẫu có sẵn không?",
					"a": "Ban đầu thường cao hơn — vì bạn trả cho thiết kế riêng, code tay, QA và nền tảng mở rộng được. Hãy so tổng chi phí 2–3 năm: mẫu rẻ + làm lại + mất dữ liệu + nhân viên làm tay thường đắt hơn đầu tư đúng một lần."
				},
				{
					"q": "Tôi chưa chắc chắn, kiểm chứng bằng cách nào trước khi chi tiền?",
					"a": "Ba bước không tốn tiền: xem 24 dự án thật, vào demo admin tự thao tác, dùng công cụ ước tính để thấy khoảng ngân sách của mình. Sau đó đặt lịch tư vấn (gặp trực tiếp ở Sài Gòn nếu muốn) để chốt phạm vi."
				},
				{
					"q": "Sau bàn giao phát sinh nhu cầu mới thì sao?",
					"a": "Đó là lý do MER xây theo module: cần thêm bán hàng, kho, CRM hay báo cáo thì gắn thêm vào hệ thống hiện có, dữ liệu cũ giữ nguyên, không xây lại backend/admin. Bảo trì dài hạn đi kèm để hệ thống luôn chạy ổn."
				}
			],
			"valueSections": {
				"whyKicker": "Vì sao đáng tiền",
				"whyTitle": "Chi phí ẩn của 'làm rẻ' thường đắt hơn đầu tư đúng",
				"whyLead": "Bốn cái bẫy tiền bạc phổ biến nhất — và cách MER gỡ từng cái.",
				"levelsKicker": "Minh bạch từng mức đầu tư",
				"levelsTitle": "Bạn nhận được gì theo từng mức đầu tư",
				"levelsLead": "Từ 3 triệu đến vài tỷ: mỗi mức ghi rõ nhận gì, hợp với ai. Khoảng giá tham khảo, báo giá chính xác sau khảo sát và chốt Figma.",
				"proofKicker": "Bằng chứng thật",
				"proofTitle": "Đã làm được gì — tự kiểm chứng, đừng tin lời nói",
				"compareKicker": "So sánh giá trị",
				"compareTitle": "Ba cách làm website/hệ thống, nhìn thẳng vào tổng chi phí",
				"checkKicker": "Checklist chọn team dev",
				"checkTitle": "Sáu câu hỏi nên hỏi bất kỳ team dev nào — kể cả MER",
				"faqKicker": "Nỗi lo tiền bạc",
				"faqTitle": "Câu hỏi về tiền, trả lời thẳng",
				"ctaTitle": "Bước tiếp theo không tốn tiền: tự kiểm chứng trước",
				"ctaLead": "Ước tính ngân sách, vào demo admin xem thật, hoặc đặt lịch gặp team ở Sài Gòn. Quyết định sau khi đã thấy tận mắt.",
				"ctaEstimate": "Ước tính chi phí",
				"ctaDemo": "Vào demo admin thật",
				"ctaBook": "Đặt lịch tư vấn",
				"ctaPricing": "Xem bảng giá",
				"painLabel": "Vấn đề khó",
				"merLabel": "MER giải quyết",
				"benefitLabel": "Lợi ích bạn nhận"
			}
		}
	},
	"en": {
		"version": 1,
		"copy": {
			"valueCopy": {
				"seoTitle": "Why investing with the MER dev team is worth it | MER Platform",
				"seoDescription": "The hidden cost of building cheap then rebuilding, what you get at each investment level from VND 3 million to several billion, proof from 35 real projects and {{moduleCount}} modules, and a real admin demo — explained plainly for business owners.",
				"heroKicker": "Not selling a website · Selling peace of mind",
				"heroTitle": "You are not paying for a few web pages. You are paying for a business that runs lighter every day.",
				"heroLead": "This page explains it straight, in everyday language: where your money goes, what you get at each investment level, what MER has really built, and how you can verify it before deciding."
			},
			"hiddenCosts": [
				{
					"title": "Cheap first, rebuild later — paying twice",
					"pain": "A rushed few-million website often only looks good at handover. Months later, adding online sales, a branch or reports means tearing it down and starting over — losing money and months of waiting.",
					"mer": "MER builds on a CORE + industry-module foundation: start with a brochure site today, attach sales, inventory, POS and CRM to the same system tomorrow — no backend/admin rebuild.",
					"benefit": "Every dong invested compounds into an asset instead of being written off as you grow.",
					"example": "Example: a one-branch café today opens three more next year by switching on inventory/POS modules — existing data stays intact."
				},
				{
					"title": "Losing your data, locked into one vendor",
					"pain": "Many vendors keep the accounts, source code and customer data. Switching means losing order history and customer lists — or begging for your own data back.",
					"mer": "MER hands over a clear scope, your data lives in your system, frontend/backend are cleanly separated, and long-term maintenance continues after handover instead of 'done means gone'.",
					"benefit": "Customer and order data — your business's most valuable asset — always belongs to you.",
					"example": "Example: a fashion shop changing its operations team still keeps three years of purchase history to care for returning customers."
				},
				{
					"title": "Slow pages and small bugs — customers quietly leave",
					"pain": "Slow loading, a broken order button on mobile, wrong prices shown: customers don't complain, they just buy elsewhere. You lose revenue without knowing where.",
					"mer": "Hand-coded frontend from your own Figma (no patched-together WordPress), strict input/output validation, QA testing before handover, and Vietnamese search that works with or without diacritics.",
					"benefit": "Visitors see the right product and can actually order — every visit has a real chance to become revenue.",
					"example": "Example: typing 'dien thoai' or 'Điện thoại' both find the right product, so shoppers don't leave empty-handed."
				},
				{
					"title": "Staff doing manual work, owner flying blind",
					"pain": "Orders in a notebook, stock checked over chat, profit known only at month-end. Decisions run on gut feeling because numbers arrive too late.",
					"mer": "A real admin per module — orders, inventory, customers, reports, charts — with numbers from the real database, never fake display data.",
					"benefit": "Open your phone and see today's sales, what's running low, which branch is weak — decide on real numbers.",
					"example": "Example: a retail chain spots slow stock at one branch and moves it to the branch that needs it."
				}
			],
			"investmentLevels": [
				{
					"range": "VND 3–45 million",
					"name": "Professional presence, done right from day one",
					"gets": [
						"Brochure website hand-coded from your own Figma, no patched template",
						"Service/product pages, articles, clear contact/Zalo/Messenger",
						"A foundation ready to attach sales, booking and admin later without a rebuild"
					],
					"example": "Fits: restaurants, salons, showrooms and new brands that need trust at first glance.",
					"nextStep": "See reference pricing"
				},
				{
					"range": "VND 30–150 million",
					"name": "Selling and operating on one system",
					"gets": [
						"Online selling: products, cart, payments, shipping",
						"Admin for orders, inventory and customers on real data",
						"Vietnamese/English, Google-standard SEO, diacritic-free search"
					],
					"example": "Fits: fashion, beauty and food shops escaping scattered chat-based ordering.",
					"nextStep": "Estimate your cost"
				},
				{
					"range": "VND 150 million – 1.2 billion",
					"name": "A platform shaped around your business model",
					"gets": [
						"Multi-branch/warehouse, staff permissions, real-time reporting",
						"Add-on industry modules: POS, CRM, booking, membership…",
						"A dedicated Figma frontend per brand or sales channel"
					],
					"example": "Fits: retail chains, clinics and real estate that need a system growing with the business.",
					"nextStep": "Book a roadmap consultation"
				},
				{
					"range": "VND 80 million – 2 billion",
					"name": "Full ERP management, replacing scattered software",
					"gets": [
						"73 ready modules: sales, inventory, HR, accounting, customer care…",
						"Approval workflows, permissions and clear audit trails",
						"Long-term maintenance and module upgrades without starting over"
					],
					"example": "Fits: businesses wanting one system instead of Excel plus disconnected tools.",
					"nextStep": "Open the real admin demo"
				}
			],
			"proofStats": [
				{
					"label": "real client projects delivered"
				},
				{
					"label": "business modules built"
				},
				{
					"label": "screens/features (routes) in the system"
				},
				{
					"label": "roles in-house: Design · Dev · QA"
				}
			],
			"proofCards": [
				{
					"title": "See real projects, not stock mockups",
					"body": "35 real projects across retail, F&B, healthcare, real estate, interiors and more. Each one opens to real detail — not decorative mockups.",
					"cta": "View the 24 real projects"
				},
				{
					"title": "Step inside the real admin before you trust",
					"body": "Don't take our word for it. Open the admin demo and explore the dashboard, order lists and reports yourself — it's the real running system, not a presentation drawing.",
					"cta": "Open the admin demo"
				},
				{
					"title": "A clear process: Design → Dev → QA",
					"body": "Figma design agreed first, hand-coded frontend/backend kept cleanly separate, QA testing before handover. You know what you'll receive before paying for the rest.",
					"cta": "See how MER works"
				},
				{
					"title": "Long-term maintenance, meet in person in Saigon",
					"body": "Handover is not the end. MER maintains long-term and upgrades as you grow. The team is in Saigon — for deeper scope and budget talks, we can meet in person.",
					"cta": "Book a meeting/consultation"
				}
			],
			"compareRows": [
				{
					"criterion": "Upfront cost",
					"template": "Lowest",
					"freelance": "Medium, hard to predict",
					"mer": "Transparent ranges, quoted after survey"
				},
				{
					"criterion": "Fits your business model",
					"template": "You adapt to the template",
					"freelance": "Depends on the individual",
					"mer": "Hand-coded from Figma + industry modules"
				},
				{
					"criterion": "When you grow",
					"template": "Usually a rebuild",
					"freelance": "Depends if they're still around",
					"mer": "Attach modules, keep the foundation"
				},
				{
					"criterion": "Testing & quality",
					"template": "You check it yourself",
					"freelance": "Rarely a dedicated QA",
					"mer": "Full Design/Dev/QA roles"
				},
				{
					"criterion": "After handover",
					"template": "You're on your own",
					"freelance": "Hard to reach for fixes",
					"mer": "Long-term maintenance, meet in Saigon"
				},
				{
					"criterion": "Your data",
					"template": "Lives on their platform",
					"freelance": "Often in their accounts",
					"mer": "In your system, clearly handed over"
				}
			],
			"compareHeads": {
				"criterion": "Criterion",
				"template": "Ready template / packaged platform",
				"freelance": "Hiring individuals piecemeal",
				"mer": "MER dev team"
			},
			"checklist": [
				{
					"question": "Can you see a real running product?",
					"why": "Screenshots can flatter anyone; a live system proves capability.",
					"merAnswer": "MER: a real admin demo + 35 real projects with detail pages."
				},
				{
					"question": "Does the quote state what's included and excluded?",
					"why": "A cheap price with fuzzy scope is where extras and disputes are born.",
					"merAnswer": "MER: public reference ranges, exact quote after survey + agreed Figma."
				},
				{
					"question": "Who designs, who codes, who tests?",
					"why": "One person doing everything usually skips testing — your customers find the bugs.",
					"merAnswer": "MER: full Design/Dev/QA, clean frontend/backend split, no WordPress."
				},
				{
					"question": "After handover, who maintains it and for how long?",
					"why": "A website is a multi-year operating asset, not a one-off purchase.",
					"merAnswer": "MER: long-term maintenance after handover, module upgrades as needed."
				},
				{
					"question": "Do the data and system belong to you?",
					"why": "Locked-in data means you don't truly own your digital business.",
					"merAnswer": "MER: data in your system, handover scope in writing."
				},
				{
					"question": "Can you meet in person for big decisions?",
					"why": "Big investment decisions deserve face-to-face, direct questions, clear commitments.",
					"merAnswer": "MER: based in Saigon, in-person meetings available."
				}
			],
			"moneyFaq": [
				{
					"q": "My budget is small — should I even start?",
					"a": "Start at the right scale. VND 3–45 million already gets a professional website on an expandable foundation. What matters is not buying so cheap you must rebuild — start small on the right foundation and every next step compounds."
				},
				{
					"q": "Why not one fixed price from the start?",
					"a": "Because 'build me a shop website' can mean a small store or a multi-branch chain with inventory/POS/reconciliation. Quoting cheap before surveying usually means silently cutting scope. MER publishes reference ranges, then surveys and agrees the Figma to quote exactly once, with clear deliverables."
				},
				{
					"q": "Is MER more expensive than a ready template?",
					"a": "Upfront, usually yes — you pay for custom design, hand-coding, QA and an expandable platform. Compare the 2–3 year total: cheap template + rebuild + lost data + manual staff work usually costs more than investing right once."
				},
				{
					"q": "I'm not sure yet — how can I verify before spending?",
					"a": "Three free steps: view the 24 real projects, operate the admin demo yourself, and use the estimator to see your budget range. Then book a consultation (in person in Saigon if you like) to agree scope."
				},
				{
					"q": "What if new needs appear after handover?",
					"a": "That's why MER builds modularly: need sales, inventory, CRM or reports later? Attach them to the existing system, keep your data, no backend/admin rebuild. Long-term maintenance keeps it running smoothly."
				}
			],
			"valueSections": {
				"whyKicker": "Why it's worth it",
				"whyTitle": "The hidden cost of 'cheap' usually exceeds investing right",
				"whyLead": "The four most common money traps — and how MER removes each one.",
				"levelsKicker": "Transparent at every level",
				"levelsTitle": "What you get at each investment level",
				"levelsLead": "From VND 3 million to several billion: each level states what you get and who it fits. Reference ranges; exact quote after survey and agreed Figma.",
				"proofKicker": "Real proof",
				"proofTitle": "What we've built — verify it yourself, don't take our word",
				"compareKicker": "Value comparison",
				"compareTitle": "Three ways to build, looking honestly at total cost",
				"checkKicker": "Dev-team checklist",
				"checkTitle": "Six questions to ask any dev team — including MER",
				"faqKicker": "Money worries",
				"faqTitle": "Money questions, answered straight",
				"ctaTitle": "Your next step is free: verify first",
				"ctaLead": "Estimate your budget, step into the real admin demo, or book a meeting in Saigon. Decide after seeing it with your own eyes.",
				"ctaEstimate": "Estimate my cost",
				"ctaDemo": "Open the real admin demo",
				"ctaBook": "Book a consultation",
				"ctaPricing": "See pricing",
				"painLabel": "The painful problem",
				"merLabel": "How MER solves it",
				"benefitLabel": "Benefit you get"
			}
		}
	}
};

