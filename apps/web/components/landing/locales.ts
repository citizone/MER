/**
 * Landing copy in the only two supported languages. The public apex
 * app has no i18next runtime, so the landing keeps a small local
 * dictionary keyed like the admin locales (mer.landing.*); Vietnamese
 * is the default and English is selected from the stored admin
 * language preference (I18N_LANGUAGE) when present.
 *
 * Copy introduces MER Platform 2.0 (mandatory CORE + industry packs +
 * bespoke Figma frontend). Every visible string on the landing page
 * lives here so vi/en parity is reviewable in one place.
 */
export const landingText = {
	vi: {
		"mer.landing.seoTitle": "MER Platform — Backend chắc, website nhanh",
		"mer.landing.seoDescription":
			"MER Platform: một nền tảng dựng mọi loại website cho khách — CORE bắt buộc, pack ngành, module chọn thêm và frontend riêng theo Figma. Backend chắc, website nhanh, không WordPress, code tay 100%.",
		"mer.landing.seoDescriptionShort":
			"MER Platform — nền tảng dựng website mọi ngành: CORE + pack ngành + frontend riêng theo Figma. Backend chắc, website nhanh.",
		"mer.landing.brandTagline": "MER Platform",
		"mer.landing.navPlatform": "Nền tảng",
		"mer.landing.navPacks": "Giải pháp",
		"mer.landing.navProcess": "Quy trình",
		"mer.landing.navArticles": "Bài viết",
		"mer.landing.navFaq": "Hỏi đáp",
		"mer.landing.navContact": "Liên hệ",
		"mer.landing.navAdmin": "Trang quản trị",
		"mer.landing.navDocs": "Tài liệu",
		"mer.landing.inboxNow": "Inbox ngay",
		"mer.landing.openMenu": "Mở menu",
		"mer.landing.closeMenu": "Đóng menu",
		"mer.landing.languageLabel": "Ngôn ngữ",
		"mer.landing.heroKicker":
			"MER Platform 2.0 — một nền tảng, hai mục tiêu",
		"mer.landing.heroTitleA": "Backend chắc,",
		"mer.landing.heroTitleB": "website nhanh",
		"mer.landing.heroLead":
			"MER là nền tảng để dựng mọi loại website cho khách — tin tức, thương mại điện tử, bất động sản, đăng tin, mỹ phẩm, bán lẻ & ERP — trên cùng một lõi CORE, không xây lại admin cho từng dự án.",
		"mer.landing.heroPoint1":
			"Frontend & Backend riêng rõ ràng qua REST API",
		"mer.landing.heroPoint2": "No WordPress — code tay 100%",
		"mer.landing.heroPoint3": "Built to scale — sẵn sàng mở rộng",
		"mer.landing.heroPosterAlt":
			"Poster MER: backend chắc, website nhanh, đội ngũ thảo luận kiến trúc frontend, API gateway, backend và database",
		"mer.landing.pillLabel": "Bạn cần website loại nào?",
		"mer.landing.pillTypeLabel": "Loại website",
		"mer.landing.pillNeedLabel": "Nhu cầu",
		"mer.landing.pillNeedNew": "Dựng website mới",
		"mer.landing.pillNeedRebuild": "Làm lại website hiện tại",
		"mer.landing.pillNeedErp": "Thêm quản trị / ERP",
		"mer.landing.pillNeedCustom": "Tùy biến theo yêu cầu riêng",
		"mer.landing.pillSubmit": "Bắt đầu ngay",
		"mer.landing.pillHint":
			"Chọn loại website, MER điền sẵn vào form liên hệ cho bạn.",
		"mer.landing.statModules": "Module có code thật",
		"mer.landing.statRoutes": "Route API REST",
		"mer.landing.statLanguages": "Ngôn ngữ: Việt & English",
		"mer.landing.statTests": "Test contract tự động",
		"mer.landing.statTestsValue": "Hàng nghìn",
		"mer.landing.introKicker": "Công thức MER Platform",
		"mer.landing.introTitle":
			"CORE bắt buộc + pack ngành + frontend riêng theo Figma",
		"mer.landing.introLead":
			"Mỗi dự án khách hàng dùng chung một lõi đã kiểm chứng, cộng thêm pack đúng ngành và giao diện riêng theo bản Figma của khách. Tùy biến bằng cấu hình và extension — không fork lõi, không xây lại backend hay admin.",
		"mer.landing.introImgAlt":
			"Poster MER: từ Figma đến ngày ra mắt, đội ngũ ăn mừng website chính thức lên sóng",
		"mer.landing.step1Title": "CORE bắt buộc",
		"mer.landing.step1Text":
			"Tài khoản, phân quyền, dữ liệu, media, SEO, song ngữ Việt/English và API chuẩn REST — phần nền mọi website đều cần, đã có sẵn và được kiểm thử.",
		"mer.landing.step2Title": "Pack ngành & module chọn thêm",
		"mer.landing.step2Text":
			"Bán lẻ, thương mại điện tử, tin tức, bất động sản, đăng tin, mỹ phẩm... chọn pack và module nghiệp vụ đúng nhu cầu; thêm, cập nhật hoặc gỡ module khi dự án lớn lên.",
		"mer.landing.step3Title": "Frontend riêng theo Figma",
		"mer.landing.step3Text":
			"Giao diện khách nhìn thấy được dựng riêng theo Figma từng khách, nối vào backend MER qua API — đẹp đúng thiết kế, nhanh và chuẩn SEO.",
		"mer.landing.formulaNote":
			"Một nền tảng phục vụ hai mục tiêu: MER Production — ERP bán lẻ mang thương hiệu MER — và nền tảng dựng website cho mọi khách hàng, mọi quy mô.",
		"mer.landing.ctaBandTitle":
			"Backend chắc, website nhanh — frontend & backend riêng rõ ràng",
		"mer.landing.ctaBandText":
			"Gặp trực tiếp tại Sài Gòn để trao đổi dự án của bạn, hoặc inbox ngay để nhận tư vấn.",
		"mer.landing.galleryKicker": "Bên trong MER",
		"mer.landing.galleryTitle":
			"Kiến trúc rõ ràng, đội ngũ đồng hành đến ngày ra mắt",
		"mer.landing.galleryLead":
			"Từ bản vẽ kiến trúc frontend — API gateway — backend — database đến khoảnh khắc website chính thức lên sóng.",
		"mer.landing.gal1":
			"Kiến trúc frontend, API gateway, backend, database",
		"mer.landing.gal2": "Website chính thức lên sóng",
		"mer.landing.gal3": "Đội ngũ MER thảo luận kiến trúc hệ thống",
		"mer.landing.gal4": "Ăn mừng ngày ra mắt cùng khách hàng",
		"mer.landing.gal5": "MER — thương hiệu nâu đất, vàng kim",
		"mer.landing.gal6": "Từ Figma đến ngày ra mắt",
		"mer.landing.gal7": "Hạ tầng máy chủ và dữ liệu",
		"mer.landing.gal8": "Sài Gòn — gặp trực tiếp tại đây",
		"mer.landing.packsKicker": "Pack ngành & giải pháp",
		"mer.landing.packsTitle": "Một nền tảng, dựng được mọi loại website",
		"mer.landing.packsLead":
			"Chọn pack theo ngành của bạn. Mỗi pack gồm module nghiệp vụ, cấu trúc dữ liệu và blueprint sẵn sàng; giao diện vẫn riêng theo Figma của bạn.",
		"mer.landing.packCta": "Trao đổi pack này",
		"mer.landing.packSelected": "Đang chọn",
		"mer.landing.pack1Title": "Bán lẻ & ERP",
		"mer.landing.pack1Text":
			"POS, kho, khách hàng CRM, đa kênh, kế toán và báo cáo lãi thật theo từng đơn — chính là MER Production.",
		"mer.landing.pack1Tag": "MER Production",
		"mer.landing.pack2Title": "Thương mại điện tử",
		"mer.landing.pack2Text":
			"Catalog, giỏ hàng, thanh toán, khuyến mãi, vận chuyển và quản trị đơn hàng trên cùng một admin.",
		"mer.landing.pack2Tag": "Bán hàng online",
		"mer.landing.pack3Title": "Tin tức & nội dung",
		"mer.landing.pack3Text":
			"Bài viết, chuyên mục, tác giả, SEO chuẩn Google và xuất bản nhanh cho tòa soạn số.",
		"mer.landing.pack3Tag": "Media & CMS",
		"mer.landing.pack4Title": "Bất động sản",
		"mer.landing.pack4Text":
			"Dự án, căn hộ, bản đồ, bộ lọc tìm kiếm và quản lý lead khách hàng quan tâm.",
		"mer.landing.pack4Tag": "Dự án & căn hộ",
		"mer.landing.pack5Title": "Đăng tin rao vặt",
		"mer.landing.pack5Text":
			"Tin đăng, danh mục, kiểm duyệt, gói đẩy tin và thanh toán cho sàn rao vặt.",
		"mer.landing.pack5Tag": "Sàn đăng tin",
		"mer.landing.pack6Title": "Mỹ phẩm & làm đẹp",
		"mer.landing.pack6Text":
			"Sản phẩm, thương hiệu, tư vấn da, đặt lịch dịch vụ và chăm sóc khách hàng thân thiết.",
		"mer.landing.pack6Tag": "Beauty commerce",
		"mer.landing.pack7Title": "F&B & dịch vụ",
		"mer.landing.pack7Text":
			"Thực đơn, đặt bàn, đặt lịch, chi nhánh và chương trình thành viên cho quán và chuỗi dịch vụ.",
		"mer.landing.pack7Tag": "Quán & chuỗi",
		"mer.landing.pack8Title": "Website theo yêu cầu riêng",
		"mer.landing.pack8Text":
			"Ngành đặc thù hoặc quy trình riêng: MER dựng module và frontend theo đúng Figma, vẫn trên lõi CORE chung.",
		"mer.landing.pack8Tag": "Tùy biến cao nhất",
		"mer.landing.processKicker": "Quy trình",
		"mer.landing.processTitle":
			"From Figma to Launch — từ Figma đến ngày ra mắt",
		"mer.landing.processLead":
			"Design, Frontend, Backend, QA trong cùng một đội — và bảo trì dài hạn sau khi ra mắt.",
		"mer.landing.proc1Title": "Design",
		"mer.landing.proc1Text":
			"Chốt Figma desktop và mobile cùng bạn: bố cục, màu sắc, trải nghiệm người dùng.",
		"mer.landing.proc2Title": "Frontend",
		"mer.landing.proc2Text":
			"Dựng giao diện riêng theo Figma, responsive thật, tốc độ và SEO chuẩn Google.",
		"mer.landing.proc3Title": "Backend",
		"mer.landing.proc3Text":
			"Kích hoạt CORE, pack ngành và module cần thiết; API REST rõ ràng, dữ liệu thật.",
		"mer.landing.proc4Title": "QA",
		"mer.landing.proc4Text":
			"Kiểm thử chức năng, bảo mật và hiệu năng bằng test tự động trước khi bàn giao.",
		"mer.landing.proc5Title": "Ra mắt",
		"mer.landing.proc5Text":
			"Đưa website lên sóng với domain, SSL, nội dung mẫu và checklist bàn giao đầy đủ.",
		"mer.landing.proc6Title": "Bảo trì dài hạn",
		"mer.landing.proc6Text":
			"Cập nhật tính năng, thêm hoặc gỡ module theo nhu cầu — không phải xây lại từ đầu.",
		"mer.landing.articlesKicker": "Bài viết & góc nhìn",
		"mer.landing.articlesTitle": "Hiểu MER Platform trong vài phút",
		"mer.landing.art1Title": "Vì sao MER nói không với WordPress?",
		"mer.landing.art1Text":
			"Code tay 100%, frontend và backend riêng rõ ràng: website nhanh hơn, bảo mật chủ động và mở rộng không bị trói vào plugin.",
		"mer.landing.art1Meta": "Kiến trúc nền tảng",
		"mer.landing.art2Title":
			"CORE + pack ngành: dựng website mới mà không xây lại admin",
		"mer.landing.art2Text":
			"Công thức giúp mỗi dự án khách hàng bắt đầu từ một lõi đã kiểm chứng thay vì một trang trắng.",
		"mer.landing.art2Meta": "Công thức MER",
		"mer.landing.art3Title":
			"Từ Figma đến ngày ra mắt: quy trình Design — Frontend — Backend — QA",
		"mer.landing.art3Text":
			"Một đội làm trọn vòng đời sản phẩm, gặp trực tiếp tại Sài Gòn và bảo trì dài hạn sau ra mắt.",
		"mer.landing.art3Meta": "Quy trình triển khai",
		"mer.landing.art4Title":
			"MER Production và MER Platform: hai mục tiêu, một nền tảng",
		"mer.landing.art4Text":
			"ERP bán lẻ mang thương hiệu MER và nền tảng dựng website cho khách dùng chung một lõi — mỗi dự án làm nền tảng mạnh thêm.",
		"mer.landing.art4Meta": "Định hướng sản phẩm",
		"mer.landing.readMore": "Đọc tiếp",
		"mer.landing.faqKicker": "Hỏi đáp",
		"mer.landing.faqTitle": "Câu hỏi thường gặp",
		"mer.landing.faqLead":
			"Chưa thấy câu trả lời? Inbox cho đội ngũ MER, chúng tôi phản hồi sớm nhất.",
		"mer.landing.faq1Q": "MER Platform là gì?",
		"mer.landing.faq1A":
			"MER Platform là nền tảng dựng mọi loại website cho khách — tin tức, thương mại điện tử, bất động sản, đăng tin, mỹ phẩm, bán lẻ & ERP — theo công thức CORE bắt buộc + pack ngành + module chọn thêm + frontend riêng theo Figma từng khách, không xây lại admin và không fork lõi.",
		"mer.landing.faq2Q": "MER có dùng WordPress không?",
		"mer.landing.faq2A":
			"Không. MER code tay 100%, frontend và backend riêng rõ ràng qua REST API. Nhờ vậy website nhanh, bảo mật chủ động, và khi cần mở rộng bạn thêm module thay vì chồng thêm plugin.",
		"mer.landing.faq3Q":
			"Website của tôi có tùy biến được theo Figma riêng không?",
		"mer.landing.faq3A":
			"Có — đó là nguyên tắc của MER. Giao diện khách nhìn thấy dựng riêng theo Figma của bạn; tùy biến sâu bằng cấu hình và extension trên lõi CORE chung, nên nâng cấp nền tảng không làm mất phần riêng của bạn.",
		"mer.landing.faq4Q": "Sau khi ra mắt, MER có bảo trì dài hạn không?",
		"mer.landing.faq4A":
			"Có. MER đồng hành bảo trì dài hạn: cập nhật tính năng, thêm hoặc gỡ module theo nhu cầu, sao lưu và giám sát vận hành. Bạn cũng có thể gặp trực tiếp đội ngũ tại Sài Gòn.",
		"mer.landing.faq5Q": "MER phù hợp với quy mô nào?",
		"mer.landing.faq5A":
			"Từ một cửa hàng hoặc website giới thiệu nhỏ đến chuỗi nhiều chi nhánh và hệ thống ERP đầy đủ. Bắt đầu với pack đúng quy mô, lớn lên thì thêm module — không phải đổi nền tảng.",
		"mer.landing.contactKicker": "Liên hệ",
		"mer.landing.contactTitle": "Inbox mình ngay — trao đổi dự án của bạn",
		"mer.landing.contactLead":
			"Để lại thông tin, đội ngũ MER sẽ liên hệ tư vấn. Gặp trực tiếp tại Sài Gòn nếu bạn muốn trao đổi tận nơi.",
		"mer.landing.contactImgAlt":
			"Đội ngũ MER ăn mừng website chính thức ra mắt",
		"mer.landing.formName": "Họ tên",
		"mer.landing.formNamePlaceholder": "Họ tên của bạn",
		"mer.landing.formEmail": "Email",
		"mer.landing.formEmailPlaceholder": "Email của bạn",
		"mer.landing.formPhone": "Số điện thoại (không bắt buộc)",
		"mer.landing.formPhonePlaceholder": "Ví dụ: 0900 000 000",
		"mer.landing.formType": "Loại website",
		"mer.landing.formSubject": "Tiêu đề",
		"mer.landing.formSubjectPlaceholder": "Ví dụ: Dựng website bán mỹ phẩm",
		"mer.landing.formMessage": "Nội dung",
		"mer.landing.formMessagePlaceholder":
			"Mô tả ngắn nhu cầu của bạn: ngành, quy mô, thời gian mong muốn...",
		"mer.landing.formSubmit": "Gửi cho đội ngũ MER",
		"mer.landing.formNote":
			"Nút gửi mở ứng dụng email của bạn với nội dung đã điền sẵn gửi tới đội ngũ MER.",
		"mer.landing.formSent":
			"Ứng dụng email của bạn đang được mở để gửi thư cho đội ngũ MER. Cảm ơn bạn đã liên hệ!",
		"mer.landing.errName": "Vui lòng nhập họ tên (ít nhất 2 ký tự).",
		"mer.landing.errEmail":
			"Email chưa đúng định dạng, ví dụ: ban@congty.vn",
		"mer.landing.errPhone":
			"Số điện thoại chỉ gồm chữ số, dấu + và khoảng trắng (9–15 chữ số).",
		"mer.landing.errMessage":
			"Vui lòng mô tả ngắn nhu cầu của bạn (ít nhất 10 ký tự).",
		"mer.landing.mailSubjectDefault": "Liên hệ từ website MER Platform",
		"mer.landing.mailBody":
			"Họ tên: {{v0}}\nEmail: {{v1}}\nSố điện thoại: {{v2}}\nLoại website: {{v3}}\n\n{{v4}}",
		"mer.landing.prefillSubject": "Tư vấn dựng website: {{v0}}",
		"mer.landing.prefillMessage":
			"Xin chào MER, tôi cần tư vấn dựng website loại: {{v0}}. Nhu cầu: {{v1}}.",
		"mer.landing.footerAbout":
			"MER Platform — backend chắc, website nhanh. Một nền tảng dựng mọi loại website cho khách: CORE bắt buộc, pack ngành, frontend riêng theo Figma. No WordPress, code tay 100%.",
		"mer.landing.footerExplore": "Khám phá",
		"mer.landing.footerSolutions": "Giải pháp",
		"mer.landing.footerContact": "Liên hệ",
		"mer.landing.footerSaigon": "Gặp trực tiếp tại Sài Gòn",
		"mer.landing.footerEmailLabel": "Email:",
		"mer.landing.footerAdminLabel": "Trang quản trị:",
		"mer.landing.footerDocsLabel": "Tài liệu:",
		"mer.landing.footerRights":
			"© {{v0}} MER Platform — Backend chắc, website nhanh.",
		"mer.landing.navHome": "Trang chủ",
		"mer.landing.navAbout": "Giới thiệu",
		"mer.landing.navProducts": "Sản phẩm",
		"mer.landing.navExamples": "Ví dụ",
		"mer.landing.breadcrumbLabel": "Đường dẫn trang",
		"mer.landing.viewAll": "Xem tất cả",
		"mer.landing.viewDetail": "Xem chi tiết",
		"mer.landing.talkNow": "Trao đổi ngay",
		"mer.landing.itemsCount": "{{v0}} mục",
		"mer.landing.productsCount": "{{v0}} sản phẩm / module",
		"mer.landing.articlesCount": "{{v0}} bài viết",
		"mer.landing.solutionsKicker": "Danh mục giải pháp",
		"mer.landing.solutionsTitle": "Mọi loại website, một nền tảng MER",
		"mer.landing.solutionsLead":
			"Chọn danh mục đúng ngành của bạn để xem pack, module và ví dụ mẫu tương ứng. Mỗi danh mục dùng chung lõi CORE, khác nhau ở pack nghiệp vụ và frontend riêng theo Figma.",
		"mer.landing.categoryProducts": "Sản phẩm / module thuộc danh mục",
		"mer.landing.categoryExamples": "Ví dụ mẫu thuộc danh mục",
		"mer.landing.categoryArticles": "Bài viết liên quan",
		"mer.landing.productsKicker": "Sản phẩm & module",
		"mer.landing.productsTitle": "Tất cả module của MER Platform",
		"mer.landing.productsLead":
			"59 module có code thật, nhóm theo danh mục giải pháp. Lọc theo danh mục, tìm kiếm không dấu, bấm vào từng module để xem tính năng và số route API thật.",
		"mer.landing.searchProducts":
			"Tìm module... ví dụ: ban hang, kho, thanh toan",
		"mer.landing.searchLabel": "Tìm kiếm sản phẩm",
		"mer.landing.filterCategory": "Danh mục",
		"mer.landing.filterAll": "Tất cả danh mục",
		"mer.landing.sortLabel": "Sắp xếp",
		"mer.landing.sortName": "Tên A–Z",
		"mer.landing.sortRoutes": "Nhiều route API nhất",
		"mer.landing.sortGroup": "Theo nhóm module",
		"mer.landing.resultsCount": "Tìm thấy {{v0}} module",
		"mer.landing.noResults":
			"Không tìm thấy module phù hợp. Thử từ khóa ngắn hơn hoặc bỏ bộ lọc danh mục.",
		"mer.landing.clearFilters": "Xóa bộ lọc",
		"mer.landing.featuresTitle": "Tính năng chính",
		"mer.landing.productInfo": "Thông tin module",
		"mer.landing.infoGroup": "Nhóm module",
		"mer.landing.infoTier": "Lớp module",
		"mer.landing.tierCore": "CORE — bắt buộc",
		"mer.landing.tierExtended": "Mở rộng",
		"mer.landing.tierIndustry": "Theo ngành",
		"mer.landing.infoRoutes": "Route API REST",
		"mer.landing.infoStatus": "Trạng thái",
		"mer.landing.statusLive": "Có code thật trong hệ thống",
		"mer.landing.infoCategories": "Danh mục giải pháp",
		"mer.landing.relatedProducts": "Module liên quan cùng danh mục",
		"mer.landing.talkAboutProduct": "Trao đổi về module này",
		"mer.landing.examplesKicker": "Ví dụ & mẫu giải pháp",
		"mer.landing.examplesTitle": "Blueprint website dựng trên MER Platform",
		"mer.landing.examplesLead":
			"Các mẫu giải pháp theo từng loại website: pack và module dùng thật trong hệ thống, frontend riêng theo Figma từng khách. Đây là mẫu blueprint để hình dung, không phải tên khách hàng.",
		"mer.landing.blueprintNote":
			"Mẫu giải pháp (blueprint) — dựng thật trên MER Platform theo Figma riêng của từng khách.",
		"mer.landing.packUsed": "Pack & hướng giải pháp",
		"mer.landing.modulesUsed": "Module sử dụng",
		"mer.landing.exampleHighlights": "Điểm nổi bật",
		"mer.landing.buildLikeThis": "Dựng website giống mẫu này",
		"mer.landing.relatedExamples": "Ví dụ mẫu khác",
		"mer.landing.articlesKicker2": "Bài viết MER",
		"mer.landing.articlesTitle2":
			"Góc nhìn về nền tảng, kỹ thuật và vận hành",
		"mer.landing.articlesLead":
			"Bài viết thật về cách MER Platform được xây dựng: backend, Figma, module, thanh toán, bảo trì — để bạn hiểu rõ trước khi bắt đầu dự án.",
		"mer.landing.articleCategories": "Danh mục bài viết",
		"mer.landing.allArticles": "Tất cả bài viết",
		"mer.landing.readingTime": "{{v0}} phút đọc",
		"mer.landing.relatedArticles": "Bài viết liên quan",
		"mer.landing.backToArticles": "Về danh sách bài viết",
		"mer.landing.searchArticles":
			"Tìm bài viết... ví dụ: wordpress, figma, thanh toan",
		"mer.landing.aboutKicker": "Giới thiệu MER",
		"mer.landing.aboutTitle":
			"Câu chuyện MER Platform: một nền tảng, hai mục tiêu",
		"mer.landing.aboutLead":
			"MER vừa là sản phẩm ERP bán lẻ mang thương hiệu MER, vừa là nền tảng để dựng mọi loại website cho khách hàng — tận dụng cùng một lõi đã kiểm chứng thay vì xây lại từ đầu cho từng dự án.",
		"mer.landing.aboutGoal1Title": "Mục tiêu 1 — MER Production",
		"mer.landing.aboutGoal1Text":
			"ERP bán lẻ tất cả trong một cho thị trường Việt Nam: POS, kho, CRM, đa kênh, kế toán, thanh toán — cạnh tranh bằng dữ liệu thật, vận hành thật và tốc độ phát triển liên tục.",
		"mer.landing.aboutGoal2Title":
			"Mục tiêu 2 — MER Platform cho khách hàng",
		"mer.landing.aboutGoal2Text":
			"Cùng quá trình xây dựng đó tạo thành platform: CORE bắt buộc + pack ngành + module chọn thêm + lớp tùy biến cao nhất + frontend riêng theo Figma. Thêm, cập nhật hoặc gỡ module theo nhu cầu mà không xây lại backend hay admin.",
		"mer.landing.aboutTeamTitle": "Một đội ngũ, đủ bốn vai trò",
		"mer.landing.aboutTeamText":
			"Design, Frontend, Backend và QA làm việc cùng nhau từ bản Figma đầu tiên đến ngày ra mắt và suốt quá trình bảo trì dài hạn. Frontend và backend riêng rõ ràng qua REST API nên giao diện đẹp đúng thiết kế mà hệ thống vẫn chắc và nhanh.",
		"mer.landing.aboutSaigonTitle": "Gặp trực tiếp tại Sài Gòn",
		"mer.landing.aboutSaigonText":
			"Trao đổi trực tiếp tại Sài Gòn để hiểu đúng nghiệp vụ, xem demo trên dữ liệu thật và chốt lộ trình rõ ràng trước khi bắt đầu.",
		"mer.landing.aboutSupportTitle": "Bảo trì dài hạn",
		"mer.landing.aboutSupportText":
			"Sau ra mắt, MER tiếp tục cập nhật module, nâng cấp lõi và hỗ trợ vận hành — website của bạn lớn lên cùng nền tảng, không bị bỏ lại với một bản code cũ.",
		"mer.landing.aboutCtaTitle": "Kể cho MER nghe về dự án của bạn",
		"mer.landing.contactPageKicker": "Liên hệ & đặt lịch tư vấn",
		"mer.landing.contactPageTitle":
			"Inbox mình ngay — trao đổi dự án của bạn",
		"mer.landing.contactInfoTitle": "Thông tin liên hệ",
		"mer.landing.contactInfoText":
			"Gửi form, email trực tiếp hoặc gặp đội ngũ MER tại Sài Gòn. Nội dung bạn chọn từ trang sản phẩm, danh mục hay ví dụ mẫu sẽ được điền sẵn vào form.",
		"mer.landing.prefillProductSubject": "Tư vấn module: {{v0}}",
		"mer.landing.prefillProductMessage":
			"Xin chào MER, tôi cần tư vấn về module {{v0}} cho dự án của mình.",
		"mer.landing.prefillExampleSubject": "Dựng website giống mẫu: {{v0}}",
		"mer.landing.prefillExampleMessage":
			"Xin chào MER, tôi muốn dựng website giống mẫu giải pháp: {{v0}}. Mong được tư vấn pack, module và lộ trình.",
		"mer.landing.prefillCategorySubject": "Tư vấn giải pháp: {{v0}}",
		"mer.landing.prefillCategoryMessage":
			"Xin chào MER, tôi cần tư vấn giải pháp {{v0}} cho dự án của mình.",
		"mer.landing.notFoundTitle": "Trang này không tồn tại",
		"mer.landing.notFoundText":
			"Đường dẫn có thể đã thay đổi. Quay về trang chủ hoặc khám phá danh mục giải pháp, sản phẩm và bài viết của MER Platform.",
		"mer.landing.footerProducts": "Sản phẩm",
		"mer.landing.footerCompany": "MER Platform",
		"mer.landing.seoAboutTitle":
			"Giới thiệu MER Platform — Một nền tảng, hai mục tiêu",
		"mer.landing.seoAboutDesc":
			"Câu chuyện MER Platform: ERP bán lẻ mang thương hiệu MER và nền tảng dựng mọi loại website cho khách — CORE + pack ngành + frontend riêng theo Figma, gặp trực tiếp tại Sài Gòn.",
		"mer.landing.seoSolutionsTitle": "Danh mục giải pháp MER Platform",
		"mer.landing.seoSolutionsDesc":
			"Danh mục giải pháp theo ngành trên MER Platform: bán lẻ ERP, thương mại điện tử, tin tức, bất động sản, đăng tin, mỹ phẩm, F&B và tùy biến riêng.",
		"mer.landing.seoProductsTitle": "Sản phẩm & module MER Platform",
		"mer.landing.seoProductsDesc":
			"Tất cả 59 module có code thật của MER Platform: tính năng, nhóm module, số route API và danh mục giải pháp tương ứng. Tìm kiếm không dấu, lọc theo danh mục.",
		"mer.landing.seoExamplesTitle": "Ví dụ mẫu giải pháp MER Platform",
		"mer.landing.seoExamplesDesc":
			"Blueprint website theo từng ngành dựng trên MER Platform: pack, module sử dụng và frontend riêng theo Figma cho tin tức, ecommerce, bất động sản, đăng tin, mỹ phẩm, bán lẻ, F&B.",
		"mer.landing.seoArticlesTitle": "Bài viết MER Platform",
		"mer.landing.seoArticlesDesc":
			"Bài viết về MER Platform: backend chắc website nhanh, không WordPress, CORE + pack ngành, từ Figma đến ra mắt, thanh toán và bảo trì dài hạn.",
		"mer.landing.seoContactTitle": "Liên hệ MER Platform — Đặt lịch tư vấn",
		"mer.landing.seoContactDesc":
			"Liên hệ đội ngũ MER để tư vấn dựng website trên MER Platform. Gặp trực tiếp tại Sài Gòn, bảo trì dài hạn.",
		"mer.landing.backToTop": "Về đầu trang",
		"mer.landing.imgAltRetailPos":
			"Quầy thu ngân cửa hàng bán lẻ: nhân viên quét hàng và tính tiền cho khách trên máy POS",
		"mer.landing.imgAltWarehouse":
			"Kho hàng lớn với dãy kệ cao, nhân viên quét mã thùng carton chuẩn bị xuất kho",
		"mer.landing.imgAltEcommercePacking":
			"Đóng gói đơn hàng thương mại điện tử bên laptop hiện biểu đồ doanh số",
		"mer.landing.imgAltQrPayment":
			"Khách quét mã QR thanh toán tại quầy cà phê, nhân viên mỉm cười xác nhận giao dịch",
		"mer.landing.imgAltCosmetics":
			"Cửa hàng mỹ phẩm: khách thử kem dưỡng trước gương, kệ sản phẩm chăm sóc da phía sau",
		"mer.landing.imgAltRealEstate":
			"Ban công căn hộ nhìn ra sông Sài Gòn và skyline thành phố lúc hoàng hôn",
		"mer.landing.imgAltNewsroom":
			"Tòa soạn tin tức: biên tập viên làm việc trước màn hình lớn hiện ảnh và bản tin",
		"mer.landing.imgAltClassifieds":
			"Người bán chụp ảnh mũ bảo hiểm bằng điện thoại để đăng tin rao vặt",
		"mer.landing.imgAltCafeFnb":
			"Quán cà phê đông khách, mã QR gọi món đặt trên bàn gỗ",
		"mer.landing.imgAltFashionBoutique":
			"Boutique thời trang: khách chọn váy trên giá treo trong không gian ấm cúng",
		"mer.landing.imgAltDelivery":
			"Shipper nhận thùng hàng từ cửa hàng, xe máy giao hàng đậu trước hiên",
		"mer.landing.imgAltMiniSupermarket":
			"Siêu thị mini: kệ hàng đầy đủ, nhân viên xếp rau quả tươi",
		"mer.landing.imgAltDesignFigma":
			"Đội ngũ duyệt bản thiết kế website trên màn hình lớn cùng bản in wireframe trên bàn",
		"mer.landing.imgAltBackendServer":
			"Phòng máy chủ: kỹ sư kiểm tra tủ rack, màn hình giám sát hệ thống bên cạnh",
		"mer.landing.imgAltErpDashboard":
			"Quản lý xem biểu đồ doanh thu và tồn kho trên laptop tại văn phòng",
		"mer.landing.imgAltHandover":
			"Đội ngũ MER bàn giao website hoàn thiện cho khách hàng bên laptop, skyline Sài Gòn phía sau",
		"mer.landing.imgAltPosterBackend":
			"Poster MER: backend chắc, website nhanh, đội ngũ thảo luận kiến trúc hệ thống",
		"mer.landing.imgAltPosterLaunch":
			"Poster MER: từ Figma đến ngày ra mắt, đội ngũ ăn mừng website chính thức lên sóng",
		"mer.landing.imgCapRetailPos": "Bán lẻ & POS tại quầy",
		"mer.landing.imgCapWarehouse": "Kho vận nhiều chi nhánh",
		"mer.landing.imgCapCosmetics": "Mỹ phẩm & làm đẹp",
		"mer.landing.imgCapCafeFnb": "Cà phê, F&B & gọi món",
		"mer.landing.imgCapNewsroom": "Tòa soạn & nội dung",
		"mer.landing.imgCapRealEstate": "Bất động sản Sài Gòn",
		"mer.landing.imgCapDesignFigma": "Thiết kế theo Figma",
		"mer.landing.imgCapHandover": "Bàn giao & đồng hành",
		"mer.landing.navGuides": "Hướng dẫn",
		"mer.landing.navPolicies": "Chính sách",
		"mer.landing.navTags": "Chủ đề",
		"mer.landing.navSaved": "Đã lưu",
		"mer.landing.guidesKicker": "Trung tâm hướng dẫn",
		"mer.landing.guidesTitle": "Hướng dẫn sử dụng MER",
		"mer.landing.guidesLead": "Bài hướng dẫn theo từng việc thật trong admin MER: bán hàng, kho, khách hàng, thanh toán, báo cáo và website. Tìm không dấu, lọc theo danh mục hoặc chủ đề.",
		"mer.landing.guideCategories": "Danh mục hướng dẫn",
		"mer.landing.guideSteps": "Các bước thực hiện",
		"mer.landing.guideGoal": "Mục tiêu",
		"mer.landing.guideNotes": "Lưu ý",
		"mer.landing.guideRelated": "Hướng dẫn liên quan",
		"mer.landing.guidesCount": "{{v0}} hướng dẫn",
		"mer.landing.policiesKicker": "Chính sách & bảo hành",
		"mer.landing.policiesTitle": "Chính sách rõ ràng, bảo hành dài hạn",
		"mer.landing.policiesLead": "Bảo mật, điều khoản, bảo hành và hỗ trợ, thanh toán và hoàn tiền, an toàn dữ liệu, triển khai và bàn giao — viết rõ nguyên tắc để bạn yên tâm đồng hành cùng MER.",
		"mer.landing.policyUpdated": "Cập nhật {{v0}}",
		"mer.landing.policyRelated": "Chính sách liên quan",
		"mer.landing.policyToc": "Mục lục",
		"mer.landing.tagsKicker": "Chủ đề",
		"mer.landing.tagsTitle": "Khám phá theo chủ đề",
		"mer.landing.tagsLead": "Mỗi chủ đề gom module, ngành nghề, ví dụ, bài viết và hướng dẫn liên quan trong một nơi.",
		"mer.landing.tagContents": "{{v0}} nội dung",
		"mer.landing.savedTitle": "Nội dung đã lưu",
		"mer.landing.savedLead": "Module, ví dụ, bài viết và hướng dẫn bạn đã đánh dấu trên trình duyệt này.",
		"mer.landing.savedEmpty": "Bạn chưa lưu nội dung nào.",
		"mer.landing.savedEmptyHint": "Bấm biểu tượng dấu trang trên thẻ module, ví dụ, bài viết hoặc hướng dẫn để lưu lại xem sau.",
		"mer.landing.viewList": "Danh sách",
		"mer.landing.viewGrid": "Lưới",
		"mer.landing.viewLabel": "Kiểu hiển thị",
		"mer.landing.searchSite": "Tìm kiếm toàn site",
		"mer.landing.searchPalettePlaceholder": "Tìm module, ngành, bài viết, hướng dẫn, chính sách…",
		"mer.landing.searchPaletteHint": "Gõ không dấu cũng được. Dùng phím lên/xuống và Enter để mở, Esc để đóng.",
		"mer.landing.searchClear": "Xóa tìm kiếm",
		"mer.landing.searchSuggestions": "Gợi ý",
		"mer.landing.sortNewest": "Mới nhất",
		"mer.landing.sortOldest": "Cũ nhất",
		"mer.landing.filterTier": "Lớp module",
		"mer.landing.tierAll": "Mọi lớp",
		"mer.landing.loadMore": "Xem thêm",
		"mer.landing.showingCount": "Đang hiện {{v0}} / {{v1}}",
		"mer.landing.compare": "So sánh",
		"mer.landing.compareTitle": "So sánh module",
		"mer.landing.compareAdd": "Thêm vào so sánh",
		"mer.landing.compareRemove": "Bỏ khỏi so sánh",
		"mer.landing.compareClear": "Xóa hết so sánh",
		"mer.landing.compareEmpty": "Chọn tối đa 3 module để so sánh cạnh nhau.",
		"mer.landing.compareOpen": "Mở bảng so sánh",
		"mer.landing.compareClose": "Đóng bảng so sánh",
		"mer.landing.favoriteAdd": "Lưu nội dung này",
		"mer.landing.favoriteRemove": "Bỏ lưu nội dung này",
		"mer.landing.recentlyViewed": "Xem gần đây",
		"mer.landing.tocTitle": "Mục lục bài viết",
		"mer.landing.shareCopy": "Sao chép liên kết",
		"mer.landing.shareCopied": "Đã sao chép liên kết",
		"mer.landing.sharePrint": "In bài",
		"mer.landing.shareLabel": "Chia sẻ",
		"mer.landing.activeFilters": "Bộ lọc đang áp dụng",
		"mer.landing.clearAllFilters": "Xóa tất cả lọc",
		"mer.landing.typeModule": "Module",
		"mer.landing.typeCategory": "Ngành nghề",
		"mer.landing.typeExample": "Ví dụ",
		"mer.landing.typeArticle": "Bài viết",
		"mer.landing.typeGuide": "Hướng dẫn",
		"mer.landing.typePolicy": "Chính sách",
		"mer.landing.guidesSeoTitle": "Hướng dẫn sử dụng MER Platform",
		"mer.landing.guidesSeoDesc": "Hướng dẫn sử dụng MER theo từng việc: bán hàng POS, kho, khách hàng, thanh toán QR và ví, báo cáo, website và phân quyền.",
		"mer.landing.policiesSeoTitle": "Chính sách & bảo hành MER Platform",
		"mer.landing.policiesSeoDesc": "Chính sách bảo mật, điều khoản sử dụng, bảo hành và hỗ trợ, thanh toán và hoàn tiền, an toàn dữ liệu, triển khai và bàn giao của MER Platform.",
		"mer.landing.tagsSeoTitle": "Chủ đề MER Platform",
		"mer.landing.tagsSeoDesc": "Khám phá module, ngành nghề, ví dụ, bài viết và hướng dẫn MER Platform theo chủ đề.",
		"mer.landing.savedSeoTitle": "Nội dung đã lưu — MER Platform",
		"mer.landing.savedSeoDesc": "Module, ví dụ, bài viết và hướng dẫn MER bạn đã lưu trên trình duyệt này.",
		"mer.landing.imgAltPharmacy": "Nhà thuốc hiện đại với kệ gỗ ấm và dược sĩ tư vấn cho khách",
		"mer.landing.imgAltElectronics": "Cửa hàng điện thoại và điện máy với quầy trưng bày sáng ấm",
		"mer.landing.imgAltBuildingMaterials": "Kho vật liệu xây dựng với gạch, xi măng và xe nâng",
		"mer.landing.imgAltFurniture": "Showroom nội thất gỗ ấm với sofa và bàn ghế gia dụng",
		"mer.landing.imgAltSalonSpa": "Salon và spa ấm cúng với ghế cắt tóc và giường gội đầu",
		"mer.landing.imgAltGarage": "Gara ô tô xe máy với xe trên cầu nâng và kỹ thuật viên",
		"mer.landing.imgAltMotherBaby": "Cửa hàng mẹ và bé với kệ đồ em bé màu ấm",
		"mer.landing.imgAltBookstore": "Nhà sách và văn phòng phẩm với kệ sách gỗ",
		"mer.landing.imgAltPetShop": "Cửa hàng thú cưng với kệ thức ăn và phụ kiện",
		"mer.landing.imgAltFlowerGift": "Tiệm hoa và quà tặng với bó hoa tươi và hộp quà",
		"mer.landing.footerGuides": "Hướng dẫn",
		"mer.landing.footerPolicies": "Chính sách & bảo hành",
		"mer.landing.searchGuides": "Tìm hướng dẫn… ví dụ: ban hang, kho, qr",
		"mer.landing.searchExamples": "Tìm ví dụ… ví dụ: gara, salon, me va be",
		"mer.landing.searchCategories": "Tìm ngành nghề… ví dụ: nha thuoc, thoi trang",
		"mer.landing.minutesShort": "{{v0}} phút",
		"mer.landing.navProjects": "Dự án",
		"mer.landing.typeProject": "Dự án",
		"mer.landing.projectsKicker": "Dự án đã làm",
		"mer.landing.projectsTitle": "Dự án MER đã triển khai",
		"mer.landing.projectsLead": "Những dự án thật đã làm: từ nền tảng ERP nhiều module đến website doanh nghiệp và báo giá trực tuyến. Bấm vào từng dự án để xem phạm vi, công nghệ và điểm nổi bật.",
		"mer.landing.searchProjects": "Tìm dự án… ví dụ: erp, xây dựng, website",
		"mer.landing.projectsSeoTitle": "Dự án đã triển khai — MER Platform",
		"mer.landing.projectsSeoDesc": "Các dự án thật của MER Platform: MER ERP 59 module, website giới thiệu mercms.shop, website xây dựng và báo giá wecons.vn cùng portfolio trên Fiverr.",
		"mer.landing.projectScope": "Phạm vi công việc",
		"mer.landing.projectTech": "Công nghệ & module",
		"mer.landing.projectHighlights": "Điểm nổi bật",
		"mer.landing.projectSimilar": "Dựng dự án tương tự",
		"mer.landing.projectVisit": "Xem trực tiếp",
		"mer.landing.projectYear": "Năm",
		"mer.landing.projectType": "Loại dự án",
		"mer.landing.filterProjectType": "Loại dự án",
		"mer.landing.allProjectTypes": "Mọi loại dự án",
		"mer.landing.fiverrPortfolio": "Xem portfolio trên Fiverr",
		"mer.landing.fiverrNote": "Ngoài các dự án dưới đây, bạn có thể xem thêm portfolio của MER trên Fiverr.",
		"mer.landing.homeProjectsKicker": "Dự án tiêu biểu",
		"mer.landing.homeProjectsTitle": "Đã làm thật, dùng thật",
		"mer.landing.homeProjectsLead": "Từ ERP vận hành đa chi nhánh đến website báo giá xây dựng — mỗi dự án đều chạy trên nền tảng chung, không xây lại từ đầu.",
		"mer.landing.viewAllProjects": "Xem tất cả dự án",
		"mer.landing.prefillProjectSubject": "Dựng dự án tương tự: {{v0}}",
		"mer.landing.prefillProjectMessage": "Chào MER, mình muốn dựng một dự án tương tự “{{v0}}”. Nhờ MER tư vấn phạm vi, thời gian và chi phí giúp mình.",
		"mer.landing.sortYear": "Mới nhất",
		"mer.landing.projectsCount": "{{v0}} dự án",
		"mer.landing.moduleArticlesKicker": "Module MER",
		"mer.landing.moduleArticlesTitle": "Bài viết về từng module MER",
		"mer.landing.moduleArticlesLead": "Mỗi module một bài phân tích: vấn đề doanh nghiệp gặp, module giải quyết ra sao, dùng cho ngành nào và triển khai thế nào trên MER Platform.",
		"mer.landing.searchModuleArticles": "Tìm bài module… ví dụ: kế toán, kho, pos",
		"mer.landing.moduleArticleCta": "Trao đổi về module này",
		"mer.landing.viewModuleDetail": "Xem chi tiết module",
		"mer.landing.articleAboutModule": "Bài viết về module này",
		"mer.landing.moduleFaq": "Câu hỏi thường gặp",
		"mer.landing.imgAltTeamLeader": "Leader cùng team Design Dev QA thảo luận tại Sài Gòn",
		"mer.landing.imgAltQaTesting": "QA kiểm thử website trên điện thoại tablet và laptop",
		"mer.landing.imgAltMaintenance": "Bàn giao và bảo trì dài hạn cùng khách hàng",
		"mer.landing.imgAltFigmaCode": "Designer và developer cùng xem thiết kế Figma để code tay",
		"mer.landing.leaderMessage": "Chào bạn, mình Leader team dev MER – chuyên nhận code tay theo thiết kế Figma (Frontend/Backend rõ ràng, không dùng WordPress). Team đủ Design, Dev, QA và hỗ trợ bảo trì dài hạn sau bàn giao. Mình ở Sài Gòn, gặp trực tiếp trao đổi được luôn, hợp ý inbox mình nha!",
		"mer.landing.leaderName": "PHAM PHUC DEV — Leader team dev MER",
		"mer.landing.chipHandCoded": "Code tay theo Figma",
		"mer.landing.chipNoWordpress": "Không WordPress",
		"mer.landing.chipDesignDevQa": "Design · Dev · QA",
		"mer.landing.chipMaintenance": "Bảo trì dài hạn",
		"mer.landing.chipSaigon": "Gặp tại Sài Gòn",
		"mer.landing.whyMerKicker": "Vì sao chọn MER",
		"mer.landing.whyMerTitle": "Ít chữ thôi, xem cách team làm",
		"mer.landing.whyMerLead": "Một đội nhỏ làm trọn từ thiết kế tới vận hành: bạn gặp trực tiếp người viết code, không qua trung gian.",
		"mer.landing.mobileCtaInbox": "Inbox ngay",
		"mer.landing.mobileCtaProjects": "Xem dự án",
		"mer.landing.moduleArticlesSeoTitle": "Bài viết module MER — phân tích từng module",
		"mer.landing.moduleArticlesSeoDesc": "59 bài phân tích từng module của MER Platform: vấn đề, tính năng, ngành phù hợp, quy trình triển khai và câu hỏi thường gặp.",
		"mer.landing.projectsStats": "{{v0}} dự án từ 2020 · nhiều ngành nghề · Việt Nam, Đan Mạch và hơn nữa",
		"mer.landing.projectStarted": "Bắt đầu {{v0}}",
		"mer.landing.seoSolutionPrefix": "Giải pháp",
		"mer.landing.seoModulePrefix": "Module",
		"mer.landing.seoTopicPrefix": "Chủ đề",
		"mer.landing.seoGuidePrefix": "Hướng dẫn",
		"mer.landing.seoArticlePrefix": "Bài viết",
		"mer.landing.imgAltCheese": "Xưởng phô mai tươi thủ công với bánh burrata trên bàn gỗ ấm",
		"mer.landing.imgAltSofa": "Showroom sofa vải tông ấm với mẫu vải màu đất",
		"mer.landing.imgAltCraftBeer": "Taproom bia thủ công với ly bia hổ phách và thùng gỗ",
		"mer.landing.imgAltCoffee": "Góc cà phê với máy pha espresso và tách cà phê nóng",
		"mer.landing.imgAltHealthcare": "Phòng khám hiện đại ấm áp, bác sĩ tư vấn cho bệnh nhân",
		"mer.landing.imgAltMarine": "Cửa hàng phụ kiện thuyền với dây thừng và thiết bị hàng hải",
		"mer.landing.imgAltNail": "Salon nail tông kem nâu với bàn làm móng sang trọng",
		"mer.landing.imgAltWifi": "Kỹ thuật viên lắp router WiFi trong văn phòng nhỏ",
		"mer.landing.seoTagDescSuffix": "Xem module, ngành nghề, ví dụ, bài viết và hướng dẫn liên quan trên MER Platform.",
	},
	en: {
		"mer.landing.seoTitle": "MER Platform — Strong backend, fast website",
		"mer.landing.seoDescription":
			"MER Platform: one platform to build any kind of client website — mandatory CORE, industry packs, optional modules and a bespoke Figma frontend. Strong backend, fast website, no WordPress, 100% hand-coded.",
		"mer.landing.seoDescriptionShort":
			"MER Platform — build websites for any industry: CORE + industry packs + a bespoke Figma frontend. Strong backend, fast website.",
		"mer.landing.brandTagline": "MER Platform",
		"mer.landing.navPlatform": "Platform",
		"mer.landing.navPacks": "Solutions",
		"mer.landing.navProcess": "Process",
		"mer.landing.navArticles": "Insights",
		"mer.landing.navFaq": "FAQ",
		"mer.landing.navContact": "Contact",
		"mer.landing.navAdmin": "Admin portal",
		"mer.landing.navDocs": "Documentation",
		"mer.landing.inboxNow": "Message us now",
		"mer.landing.openMenu": "Open menu",
		"mer.landing.closeMenu": "Close menu",
		"mer.landing.languageLabel": "Language",
		"mer.landing.heroKicker": "MER Platform 2.0 — one platform, two goals",
		"mer.landing.heroTitleA": "Strong backend,",
		"mer.landing.heroTitleB": "fast website",
		"mer.landing.heroLead":
			"MER is the platform for building any kind of client website — news, e-commerce, real estate, classifieds, beauty, retail & ERP — on one CORE, without rebuilding the admin for every project.",
		"mer.landing.heroPoint1":
			"Frontend and backend cleanly separated over a REST API",
		"mer.landing.heroPoint2": "No WordPress — 100% hand-coded",
		"mer.landing.heroPoint3": "Built to scale — ready to grow",
		"mer.landing.heroPosterAlt":
			"MER poster: strong backend, fast website, the team discussing frontend, API gateway, backend and database architecture",
		"mer.landing.pillLabel": "What kind of website do you need?",
		"mer.landing.pillTypeLabel": "Website type",
		"mer.landing.pillNeedLabel": "Your need",
		"mer.landing.pillNeedNew": "Build a new website",
		"mer.landing.pillNeedRebuild": "Rebuild an existing website",
		"mer.landing.pillNeedErp": "Add management / ERP",
		"mer.landing.pillNeedCustom": "Custom requirements",
		"mer.landing.pillSubmit": "Get started",
		"mer.landing.pillHint":
			"Pick a website type and MER pre-fills the contact form for you.",
		"mer.landing.statModules": "Modules with real code",
		"mer.landing.statRoutes": "REST API routes",
		"mer.landing.statLanguages": "Languages: Vietnamese & English",
		"mer.landing.statTests": "Automated contract tests",
		"mer.landing.statTestsValue": "Thousands",
		"mer.landing.introKicker": "The MER Platform formula",
		"mer.landing.introTitle":
			"Mandatory CORE + industry pack + a bespoke Figma frontend",
		"mer.landing.introLead":
			"Every client project shares one proven core, plus the right industry pack and a bespoke interface from the client Figma file. Customise through configuration and extensions — no forking the core, no rebuilding backend or admin.",
		"mer.landing.introImgAlt":
			"MER poster: from Figma to launch day, the team celebrating the website going live",
		"mer.landing.step1Title": "Mandatory CORE",
		"mer.landing.step1Text":
			"Accounts, permissions, data, media, SEO, Vietnamese/English bilingual support and a standard REST API — the foundation every website needs, ready and tested.",
		"mer.landing.step2Title": "Industry packs & optional modules",
		"mer.landing.step2Text":
			"Retail, e-commerce, news, real estate, classifieds, beauty... pick the pack and business modules you need; add, update or remove modules as the project grows.",
		"mer.landing.step3Title": "Bespoke Figma frontend",
		"mer.landing.step3Text":
			"The customer-facing interface is built bespoke from each client Figma file and wired to the MER backend over the API — true to the design, fast and SEO-ready.",
		"mer.landing.formulaNote":
			"One platform, two goals: MER Production — the MER-branded retail ERP — and the platform that builds websites for every client, at every scale.",
		"mer.landing.ctaBandTitle":
			"Strong backend, fast website — frontend and backend cleanly separated",
		"mer.landing.ctaBandText":
			"Meet us in person in Saigon to discuss your project, or message us now for advice.",
		"mer.landing.galleryKicker": "Inside MER",
		"mer.landing.galleryTitle":
			"Clear architecture, a team with you until launch day",
		"mer.landing.galleryLead":
			"From the frontend — API gateway — backend — database architecture board to the moment the website officially goes live.",
		"mer.landing.gal1":
			"Frontend, API gateway, backend and database architecture",
		"mer.landing.gal2": "The website officially goes live",
		"mer.landing.gal3": "The MER team discussing system architecture",
		"mer.landing.gal4": "Celebrating launch day with the client",
		"mer.landing.gal5": "MER — the earthy-brown and gold brand",
		"mer.landing.gal6": "From Figma to launch day",
		"mer.landing.gal7": "Server and data infrastructure",
		"mer.landing.gal8": "Saigon — meet us in person here",
		"mer.landing.packsKicker": "Industry packs & solutions",
		"mer.landing.packsTitle": "One platform, every kind of website",
		"mer.landing.packsLead":
			"Pick the pack for your industry. Each pack ships business modules, data structures and a ready blueprint; the interface stays bespoke to your Figma design.",
		"mer.landing.packCta": "Discuss this pack",
		"mer.landing.packSelected": "Selected",
		"mer.landing.pack1Title": "Retail & ERP",
		"mer.landing.pack1Text":
			"POS, inventory, customer CRM, omnichannel, accounting and real profit per order — this is MER Production.",
		"mer.landing.pack1Tag": "MER Production",
		"mer.landing.pack2Title": "E-commerce",
		"mer.landing.pack2Text":
			"Catalog, cart, payments, promotions, shipping and order management in one admin.",
		"mer.landing.pack2Tag": "Sell online",
		"mer.landing.pack3Title": "News & content",
		"mer.landing.pack3Text":
			"Articles, categories, authors, Google-grade SEO and fast publishing for digital newsrooms.",
		"mer.landing.pack3Tag": "Media & CMS",
		"mer.landing.pack4Title": "Real estate",
		"mer.landing.pack4Text":
			"Projects, listings, maps, search filters and lead management for interested buyers.",
		"mer.landing.pack4Tag": "Projects & listings",
		"mer.landing.pack5Title": "Classifieds",
		"mer.landing.pack5Text":
			"Listings, categories, moderation, promotion packages and payments for classifieds marketplaces.",
		"mer.landing.pack5Tag": "Listing marketplace",
		"mer.landing.pack6Title": "Beauty & cosmetics",
		"mer.landing.pack6Text":
			"Products, brands, skin consultation, service booking and loyal-customer care.",
		"mer.landing.pack6Tag": "Beauty commerce",
		"mer.landing.pack7Title": "F&B & services",
		"mer.landing.pack7Text":
			"Menus, table and appointment booking, branches and membership programmes for venues and service chains.",
		"mer.landing.pack7Tag": "Venues & chains",
		"mer.landing.pack8Title": "Fully custom website",
		"mer.landing.pack8Text":
			"A niche industry or a unique workflow: MER builds modules and a frontend to your Figma design, still on the shared CORE.",
		"mer.landing.pack8Tag": "Deepest customisation",
		"mer.landing.processKicker": "Process",
		"mer.landing.processTitle": "From Figma to Launch",
		"mer.landing.processLead":
			"Design, Frontend, Backend and QA in one team — with long-term support after launch.",
		"mer.landing.proc1Title": "Design",
		"mer.landing.proc1Text":
			"We finalise the desktop and mobile Figma design with you: layout, colours, user experience.",
		"mer.landing.proc2Title": "Frontend",
		"mer.landing.proc2Text":
			"We build the bespoke Figma interface, truly responsive, fast and Google-grade SEO.",
		"mer.landing.proc3Title": "Backend",
		"mer.landing.proc3Text":
			"We activate the CORE, industry pack and modules you need; a clear REST API, real data.",
		"mer.landing.proc4Title": "QA",
		"mer.landing.proc4Text":
			"Functional, security and performance testing with automated tests before handover.",
		"mer.landing.proc5Title": "Launch",
		"mer.landing.proc5Text":
			"We take the website live with domain, SSL, sample content and a full handover checklist.",
		"mer.landing.proc6Title": "Long-term support",
		"mer.landing.proc6Text":
			"Feature updates, adding or removing modules as needed — never rebuilding from scratch.",
		"mer.landing.articlesKicker": "Insights",
		"mer.landing.articlesTitle": "Understand MER Platform in a few minutes",
		"mer.landing.art1Title": "Why does MER say no to WordPress?",
		"mer.landing.art1Text":
			"100% hand-coded, frontend and backend cleanly separated: a faster website, proactive security and growth without plugin lock-in.",
		"mer.landing.art1Meta": "Platform architecture",
		"mer.landing.art2Title":
			"CORE + industry pack: a new website without rebuilding the admin",
		"mer.landing.art2Text":
			"The formula that lets every client project start from a proven core instead of a blank page.",
		"mer.landing.art2Meta": "The MER formula",
		"mer.landing.art3Title":
			"From Figma to launch: Design — Frontend — Backend — QA",
		"mer.landing.art3Text":
			"One team across the whole product lifecycle, meeting in person in Saigon, with long-term support after launch.",
		"mer.landing.art3Meta": "Delivery process",
		"mer.landing.art4Title":
			"MER Production and MER Platform: two goals, one platform",
		"mer.landing.art4Text":
			"The MER-branded retail ERP and the client-website platform share one core — every project makes the platform stronger.",
		"mer.landing.art4Meta": "Product direction",
		"mer.landing.readMore": "Read more",
		"mer.landing.faqKicker": "FAQ",
		"mer.landing.faqTitle": "Frequently asked questions",
		"mer.landing.faqLead":
			"No answer yet? Message the MER team and we will reply as soon as possible.",
		"mer.landing.faq1Q": "What is MER Platform?",
		"mer.landing.faq1A":
			"MER Platform builds any kind of client website — news, e-commerce, real estate, classifieds, beauty, retail & ERP — with the formula mandatory CORE + industry pack + optional modules + a bespoke Figma frontend, without rebuilding the admin or forking the core.",
		"mer.landing.faq2Q": "Does MER use WordPress?",
		"mer.landing.faq2A":
			"No. MER is 100% hand-coded, with frontend and backend cleanly separated over a REST API. The website stays fast and proactively secure, and growth means adding modules instead of stacking plugins.",
		"mer.landing.faq3Q":
			"Can my website be customised to my own Figma design?",
		"mer.landing.faq3A":
			"Yes — that is a MER principle. The customer-facing interface is built bespoke from your Figma file; deep customisation runs through configuration and extensions on the shared CORE, so platform upgrades never erase your bespoke parts.",
		"mer.landing.faq4Q": "Does MER provide long-term support after launch?",
		"mer.landing.faq4A":
			"Yes. MER provides long-term support: feature updates, adding or removing modules as needed, backups and operations monitoring. You can also meet the team in person in Saigon.",
		"mer.landing.faq5Q": "What scale is MER right for?",
		"mer.landing.faq5A":
			"From a single store or a small brochure site to multi-branch chains and a full ERP. Start with the pack that fits your scale and add modules as you grow — no platform switch.",
		"mer.landing.contactKicker": "Contact",
		"mer.landing.contactTitle":
			"Message us now — tell us about your project",
		"mer.landing.contactLead":
			"Leave your details and the MER team will get back to you. Meet us in person in Saigon if you prefer to talk face to face.",
		"mer.landing.contactImgAlt":
			"The MER team celebrating the official website launch",
		"mer.landing.formName": "Full name",
		"mer.landing.formNamePlaceholder": "Your full name",
		"mer.landing.formEmail": "Email",
		"mer.landing.formEmailPlaceholder": "Your email",
		"mer.landing.formPhone": "Phone (optional)",
		"mer.landing.formPhonePlaceholder": "Example: 0900 000 000",
		"mer.landing.formType": "Website type",
		"mer.landing.formSubject": "Subject",
		"mer.landing.formSubjectPlaceholder":
			"Example: Build a beauty e-commerce website",
		"mer.landing.formMessage": "Message",
		"mer.landing.formMessagePlaceholder":
			"Briefly describe your needs: industry, scale, desired timeline...",
		"mer.landing.formSubmit": "Send to the MER team",
		"mer.landing.formNote":
			"The send button opens your email app with the message pre-filled for the MER team.",
		"mer.landing.formSent":
			"Your email app is opening to send mail to the MER team. Thank you for contacting us!",
		"mer.landing.errName":
			"Please enter your full name (at least 2 characters).",
		"mer.landing.errEmail":
			"That email does not look right, for example: you@company.com",
		"mer.landing.errPhone":
			"Phone numbers use digits, + and spaces only (9–15 digits).",
		"mer.landing.errMessage":
			"Please briefly describe your needs (at least 10 characters).",
		"mer.landing.mailSubjectDefault":
			"Contact from the MER Platform website",
		"mer.landing.mailBody":
			"Full name: {{v0}}\nEmail: {{v1}}\nPhone: {{v2}}\nWebsite type: {{v3}}\n\n{{v4}}",
		"mer.landing.prefillSubject": "Website consultation: {{v0}}",
		"mer.landing.prefillMessage":
			"Hello MER, I would like a consultation for a {{v0}} website. My need: {{v1}}.",
		"mer.landing.footerAbout":
			"MER Platform — strong backend, fast website. One platform for any client website: mandatory CORE, industry packs, a bespoke Figma frontend. No WordPress, 100% hand-coded.",
		"mer.landing.footerExplore": "Explore",
		"mer.landing.footerSolutions": "Solutions",
		"mer.landing.footerContact": "Contact",
		"mer.landing.footerSaigon": "Meet us in person in Saigon",
		"mer.landing.footerEmailLabel": "Email:",
		"mer.landing.footerAdminLabel": "Admin portal:",
		"mer.landing.footerDocsLabel": "Documentation:",
		"mer.landing.footerRights":
			"© {{v0}} MER Platform — Strong backend, fast website.",
		"mer.landing.navHome": "Home",
		"mer.landing.navAbout": "About",
		"mer.landing.navProducts": "Products",
		"mer.landing.navExamples": "Examples",
		"mer.landing.breadcrumbLabel": "Breadcrumb",
		"mer.landing.viewAll": "View all",
		"mer.landing.viewDetail": "View details",
		"mer.landing.talkNow": "Talk to us",
		"mer.landing.itemsCount": "{{v0}} items",
		"mer.landing.productsCount": "{{v0}} products / modules",
		"mer.landing.articlesCount": "{{v0}} articles",
		"mer.landing.solutionsKicker": "Solution categories",
		"mer.landing.solutionsTitle": "Every kind of website, one MER platform",
		"mer.landing.solutionsLead":
			"Pick the category for your industry to see its pack, modules and example blueprints. Every category shares the same CORE and differs in its business pack and bespoke Figma frontend.",
		"mer.landing.categoryProducts": "Products / modules in this category",
		"mer.landing.categoryExamples": "Example blueprints in this category",
		"mer.landing.categoryArticles": "Related articles",
		"mer.landing.productsKicker": "Products & modules",
		"mer.landing.productsTitle": "Every module in MER Platform",
		"mer.landing.productsLead":
			"59 modules with real code, grouped by solution category. Filter by category, search without diacritics, and open any module to see its features and real API route count.",
		"mer.landing.searchProducts":
			"Search modules... e.g. sales, inventory, payments",
		"mer.landing.searchLabel": "Search products",
		"mer.landing.filterCategory": "Category",
		"mer.landing.filterAll": "All categories",
		"mer.landing.sortLabel": "Sort",
		"mer.landing.sortName": "Name A–Z",
		"mer.landing.sortRoutes": "Most API routes",
		"mer.landing.sortGroup": "By module group",
		"mer.landing.resultsCount": "Found {{v0}} modules",
		"mer.landing.noResults":
			"No module matches. Try a shorter keyword or clear the category filter.",
		"mer.landing.clearFilters": "Clear filters",
		"mer.landing.featuresTitle": "Key features",
		"mer.landing.productInfo": "Module information",
		"mer.landing.infoGroup": "Module group",
		"mer.landing.infoTier": "Module layer",
		"mer.landing.tierCore": "CORE — required",
		"mer.landing.tierExtended": "Extended",
		"mer.landing.tierIndustry": "Industry pack",
		"mer.landing.infoRoutes": "REST API routes",
		"mer.landing.infoStatus": "Status",
		"mer.landing.statusLive": "Real code in the system",
		"mer.landing.infoCategories": "Solution categories",
		"mer.landing.relatedProducts": "Related modules in the same category",
		"mer.landing.talkAboutProduct": "Talk about this module",
		"mer.landing.examplesKicker": "Examples & solution blueprints",
		"mer.landing.examplesTitle": "Website blueprints built on MER Platform",
		"mer.landing.examplesLead":
			"Solution blueprints for each website type: the real pack and modules used in the system, with a bespoke Figma frontend per client. These are blueprints to visualise, not client names.",
		"mer.landing.blueprintNote":
			"Solution blueprint — built for real on MER Platform with a bespoke Figma design per client.",
		"mer.landing.packUsed": "Pack & solution direction",
		"mer.landing.modulesUsed": "Modules used",
		"mer.landing.exampleHighlights": "Highlights",
		"mer.landing.buildLikeThis": "Build a website like this",
		"mer.landing.relatedExamples": "More example blueprints",
		"mer.landing.articlesKicker2": "MER articles",
		"mer.landing.articlesTitle2":
			"Views on the platform, engineering and operations",
		"mer.landing.articlesLead":
			"Real articles about how MER Platform is built: backend, Figma, modules, payments and maintenance — so you understand it before starting a project.",
		"mer.landing.articleCategories": "Article categories",
		"mer.landing.allArticles": "All articles",
		"mer.landing.readingTime": "{{v0}} min read",
		"mer.landing.relatedArticles": "Related articles",
		"mer.landing.backToArticles": "Back to all articles",
		"mer.landing.searchArticles":
			"Search articles... e.g. wordpress, figma, payments",
		"mer.landing.aboutKicker": "About MER",
		"mer.landing.aboutTitle":
			"The MER Platform story: one platform, two goals",
		"mer.landing.aboutLead":
			"MER is both a branded retail ERP product and the platform for building any kind of client website — reusing one proven core instead of rebuilding from scratch for every project.",
		"mer.landing.aboutGoal1Title": "Goal 1 — MER Production",
		"mer.landing.aboutGoal1Text":
			"An all-in-one retail ERP for Vietnam: POS, inventory, CRM, omnichannel, accounting and payments — competing on real data, real operations and continuous development speed.",
		"mer.landing.aboutGoal2Title": "Goal 2 — MER Platform for clients",
		"mer.landing.aboutGoal2Text":
			"The same build process becomes a platform: mandatory CORE + industry packs + optional modules + the highest customisation layer + a bespoke Figma frontend. Add, update or remove modules as needs change without rebuilding backend or admin.",
		"mer.landing.aboutTeamTitle": "One team, all four roles",
		"mer.landing.aboutTeamText":
			"Design, Frontend, Backend and QA work together from the first Figma file to launch day and through long-term maintenance. Frontend and backend are cleanly separated over a REST API, so the interface matches the design while the system stays strong and fast.",
		"mer.landing.aboutSaigonTitle": "Meet in person in Saigon",
		"mer.landing.aboutSaigonText":
			"Meet the team in person in Saigon to understand the business properly, see a demo on real data and agree a clear roadmap before starting.",
		"mer.landing.aboutSupportTitle": "Long-term maintenance",
		"mer.landing.aboutSupportText":
			"After launch, MER keeps updating modules, upgrading the core and supporting operations — your website grows with the platform instead of being left behind on old code.",
		"mer.landing.aboutCtaTitle": "Tell MER about your project",
		"mer.landing.contactPageKicker": "Contact & book a consultation",
		"mer.landing.contactPageTitle":
			"Message us now — tell us about your project",
		"mer.landing.contactInfoTitle": "Contact information",
		"mer.landing.contactInfoText":
			"Send the form, email us directly or meet the MER team in Saigon. Anything you picked from a product, category or example page is pre-filled into the form.",
		"mer.landing.prefillProductSubject": "Module consultation: {{v0}}",
		"mer.landing.prefillProductMessage":
			"Hello MER, I would like a consultation about the {{v0}} module for my project.",
		"mer.landing.prefillExampleSubject": "Build a website like: {{v0}}",
		"mer.landing.prefillExampleMessage":
			"Hello MER, I would like to build a website like this solution blueprint: {{v0}}. Please advise on the pack, modules and roadmap.",
		"mer.landing.prefillCategorySubject": "Solution consultation: {{v0}}",
		"mer.landing.prefillCategoryMessage":
			"Hello MER, I would like a consultation about the {{v0}} solution for my project.",
		"mer.landing.notFoundTitle": "This page does not exist",
		"mer.landing.notFoundText":
			"The link may have changed. Go back home or explore MER Platform solution categories, products and articles.",
		"mer.landing.footerProducts": "Products",
		"mer.landing.footerCompany": "MER Platform",
		"mer.landing.seoAboutTitle":
			"About MER Platform — One platform, two goals",
		"mer.landing.seoAboutDesc":
			"The MER Platform story: a branded retail ERP and the platform for building any client website — CORE + industry packs + a bespoke Figma frontend, meeting in person in Saigon.",
		"mer.landing.seoSolutionsTitle": "MER Platform solution categories",
		"mer.landing.seoSolutionsDesc":
			"Industry solution categories on MER Platform: retail ERP, e-commerce, news, real estate, classifieds, beauty, F&B and bespoke builds.",
		"mer.landing.seoProductsTitle": "MER Platform products & modules",
		"mer.landing.seoProductsDesc":
			"All 59 modules with real code in MER Platform: features, module groups, API route counts and matching solution categories. Diacritic-free search, category filters.",
		"mer.landing.seoExamplesTitle": "MER Platform example blueprints",
		"mer.landing.seoExamplesDesc":
			"Website blueprints by industry built on MER Platform: packs, modules used and bespoke Figma frontends for news, e-commerce, real estate, classifieds, beauty, retail and F&B.",
		"mer.landing.seoArticlesTitle": "MER Platform articles",
		"mer.landing.seoArticlesDesc":
			"Articles about MER Platform: strong backend fast website, no WordPress, CORE + industry packs, Figma to launch, payments and long-term maintenance.",
		"mer.landing.seoContactTitle":
			"Contact MER Platform — Book a consultation",
		"mer.landing.seoContactDesc":
			"Contact the MER team for a consultation on building your website on MER Platform. Meet in person in Saigon, long-term maintenance.",
		"mer.landing.backToTop": "Back to top",
		"mer.landing.imgAltRetailPos":
			"Retail checkout counter: staff scanning goods and taking payment on a POS terminal",
		"mer.landing.imgAltWarehouse":
			"Large warehouse with tall shelving, staff scanning carton barcodes for dispatch",
		"mer.landing.imgAltEcommercePacking":
			"Packing e-commerce orders beside a laptop showing sales charts",
		"mer.landing.imgAltQrPayment":
			"Customer scanning a QR payment code at a cafe counter while staff confirm the transaction",
		"mer.landing.imgAltCosmetics":
			"Cosmetics store: a customer testing face cream in the mirror, skincare shelves behind",
		"mer.landing.imgAltRealEstate":
			"Apartment balcony overlooking the Saigon River and city skyline at sunset",
		"mer.landing.imgAltNewsroom":
			"Newsroom: editors working in front of a large screen showing photos and headlines",
		"mer.landing.imgAltClassifieds":
			"A seller photographing a helmet with a phone to post a classified listing",
		"mer.landing.imgAltCafeFnb":
			"Busy cafe with a QR ordering code standing on a wooden table",
		"mer.landing.imgAltFashionBoutique":
			"Fashion boutique: a customer choosing a dress from the rail in a warm interior",
		"mer.landing.imgAltDelivery":
			"Delivery rider collecting a parcel from a shop, motorbike parked outside",
		"mer.landing.imgAltMiniSupermarket":
			"Mini supermarket: fully stocked shelves, staff arranging fresh produce",
		"mer.landing.imgAltDesignFigma":
			"Team reviewing a website design on a large screen with printed wireframes on the table",
		"mer.landing.imgAltBackendServer":
			"Server room: an engineer checking rack cabinets beside a monitoring screen",
		"mer.landing.imgAltErpDashboard":
			"A manager reviewing revenue and inventory charts on a laptop in the office",
		"mer.landing.imgAltHandover":
			"The MER team handing over the finished website to the client, Saigon skyline behind",
		"mer.landing.imgAltPosterBackend":
			"MER poster: strong backend, fast website, the team discussing system architecture",
		"mer.landing.imgAltPosterLaunch":
			"MER poster: from Figma to launch day, the team celebrating the website going live",
		"mer.landing.imgCapRetailPos": "Retail & counter POS",
		"mer.landing.imgCapWarehouse": "Multi-branch warehousing",
		"mer.landing.imgCapCosmetics": "Beauty & cosmetics",
		"mer.landing.imgCapCafeFnb": "Cafe, F&B & ordering",
		"mer.landing.imgCapNewsroom": "Newsroom & content",
		"mer.landing.imgCapRealEstate": "Saigon real estate",
		"mer.landing.imgCapDesignFigma": "Designed in Figma",
		"mer.landing.imgCapHandover": "Handover & long-term care",
		"mer.landing.navGuides": "Guides",
		"mer.landing.navPolicies": "Policies",
		"mer.landing.navTags": "Topics",
		"mer.landing.navSaved": "Saved",
		"mer.landing.guidesKicker": "Help centre",
		"mer.landing.guidesTitle": "Using MER, step by step",
		"mer.landing.guidesLead": "Guides organised by real work in the MER admin: sales, inventory, customers, payments, reports and your website. Search without diacritics, filter by category or topic.",
		"mer.landing.guideCategories": "Guide categories",
		"mer.landing.guideSteps": "Steps",
		"mer.landing.guideGoal": "Goal",
		"mer.landing.guideNotes": "Notes",
		"mer.landing.guideRelated": "Related guides",
		"mer.landing.guidesCount": "{{v0}} guides",
		"mer.landing.policiesKicker": "Policies & warranty",
		"mer.landing.policiesTitle": "Clear policies, long-term warranty",
		"mer.landing.policiesLead": "Privacy, terms, warranty and support, payment and refunds, data safety, implementation and handover — principles written plainly so you can partner with MER with confidence.",
		"mer.landing.policyUpdated": "Updated {{v0}}",
		"mer.landing.policyRelated": "Related policies",
		"mer.landing.policyToc": "Contents",
		"mer.landing.tagsKicker": "Topics",
		"mer.landing.tagsTitle": "Explore by topic",
		"mer.landing.tagsLead": "Each topic gathers related modules, industries, examples, articles and guides in one place.",
		"mer.landing.tagContents": "{{v0}} items",
		"mer.landing.savedTitle": "Saved items",
		"mer.landing.savedLead": "Modules, examples, articles and guides you bookmarked in this browser.",
		"mer.landing.savedEmpty": "You have not saved anything yet.",
		"mer.landing.savedEmptyHint": "Tap the bookmark icon on a module, example, article or guide card to save it for later.",
		"mer.landing.viewList": "List",
		"mer.landing.viewGrid": "Grid",
		"mer.landing.viewLabel": "View mode",
		"mer.landing.searchSite": "Search the whole site",
		"mer.landing.searchPalettePlaceholder": "Search modules, industries, articles, guides, policies…",
		"mer.landing.searchPaletteHint": "Diacritics optional. Use arrow keys and Enter to open, Esc to close.",
		"mer.landing.searchClear": "Clear search",
		"mer.landing.searchSuggestions": "Suggestions",
		"mer.landing.sortNewest": "Newest first",
		"mer.landing.sortOldest": "Oldest first",
		"mer.landing.filterTier": "Module layer",
		"mer.landing.tierAll": "All layers",
		"mer.landing.loadMore": "Load more",
		"mer.landing.showingCount": "Showing {{v0}} of {{v1}}",
		"mer.landing.compare": "Compare",
		"mer.landing.compareTitle": "Compare modules",
		"mer.landing.compareAdd": "Add to compare",
		"mer.landing.compareRemove": "Remove from comparison",
		"mer.landing.compareClear": "Clear comparison",
		"mer.landing.compareEmpty": "Pick up to 3 modules to compare side by side.",
		"mer.landing.compareOpen": "Open comparison",
		"mer.landing.compareClose": "Close comparison",
		"mer.landing.favoriteAdd": "Save this item",
		"mer.landing.favoriteRemove": "Remove from saved",
		"mer.landing.recentlyViewed": "Recently viewed",
		"mer.landing.tocTitle": "In this article",
		"mer.landing.shareCopy": "Copy link",
		"mer.landing.shareCopied": "Link copied",
		"mer.landing.sharePrint": "Print",
		"mer.landing.shareLabel": "Share",
		"mer.landing.activeFilters": "Active filters",
		"mer.landing.clearAllFilters": "Clear all filters",
		"mer.landing.typeModule": "Module",
		"mer.landing.typeCategory": "Industry",
		"mer.landing.typeExample": "Example",
		"mer.landing.typeArticle": "Article",
		"mer.landing.typeGuide": "Guide",
		"mer.landing.typePolicy": "Policy",
		"mer.landing.guidesSeoTitle": "MER Platform user guides",
		"mer.landing.guidesSeoDesc": "Step-by-step MER guides: POS sales, inventory, customers, QR and wallet payments, reports, website and permissions.",
		"mer.landing.policiesSeoTitle": "MER Platform policies & warranty",
		"mer.landing.policiesSeoDesc": "MER Platform privacy, terms, warranty and support, payment and refunds, data safety, implementation and handover policies.",
		"mer.landing.tagsSeoTitle": "MER Platform topics",
		"mer.landing.tagsSeoDesc": "Explore MER Platform modules, industries, examples, articles and guides by topic.",
		"mer.landing.savedSeoTitle": "Saved items — MER Platform",
		"mer.landing.savedSeoDesc": "MER modules, examples, articles and guides you saved in this browser.",
		"mer.landing.imgAltPharmacy": "A modern pharmacy with warm wooden shelves and a pharmacist advising a customer",
		"mer.landing.imgAltElectronics": "A phone and electronics store with warmly lit display counters",
		"mer.landing.imgAltBuildingMaterials": "A building-materials warehouse with bricks, cement and a forklift",
		"mer.landing.imgAltFurniture": "A warm wooden furniture showroom with sofas and home furnishings",
		"mer.landing.imgAltSalonSpa": "A cosy salon and spa with haircut chairs and wash beds",
		"mer.landing.imgAltGarage": "A car and motorbike garage with a vehicle on a lift and technicians",
		"mer.landing.imgAltMotherBaby": "A mother and baby store with warm-toned baby goods shelves",
		"mer.landing.imgAltBookstore": "A bookstore and stationery shop with wooden bookshelves",
		"mer.landing.imgAltPetShop": "A pet shop with food and accessory shelves",
		"mer.landing.imgAltFlowerGift": "A flower and gift shop with fresh bouquets and gift boxes",
		"mer.landing.footerGuides": "Guides",
		"mer.landing.footerPolicies": "Policies & warranty",
		"mer.landing.searchGuides": "Search guides… e.g. sales, stock, qr",
		"mer.landing.searchExamples": "Search examples… e.g. garage, salon, baby",
		"mer.landing.searchCategories": "Search industries… e.g. pharmacy, fashion",
		"mer.landing.minutesShort": "{{v0}} min",
		"mer.landing.navProjects": "Projects",
		"mer.landing.typeProject": "Project",
		"mer.landing.projectsKicker": "Selected work",
		"mer.landing.projectsTitle": "Projects MER has delivered",
		"mer.landing.projectsLead": "Real delivered work: from a multi-module ERP platform to business websites and online quotation. Open each project to see scope, technology and highlights.",
		"mer.landing.searchProjects": "Search projects… e.g. erp, construction, website",
		"mer.landing.projectsSeoTitle": "Delivered projects — MER Platform",
		"mer.landing.projectsSeoDesc": "Real MER Platform projects: the 59-module MER ERP, the mercms.shop introduction website, the wecons.vn construction and quotation website, plus the Fiverr portfolio.",
		"mer.landing.projectScope": "Scope of work",
		"mer.landing.projectTech": "Technology & modules",
		"mer.landing.projectHighlights": "Highlights",
		"mer.landing.projectSimilar": "Build a similar project",
		"mer.landing.projectVisit": "Visit live",
		"mer.landing.projectYear": "Year",
		"mer.landing.projectType": "Project type",
		"mer.landing.filterProjectType": "Project type",
		"mer.landing.allProjectTypes": "All project types",
		"mer.landing.fiverrPortfolio": "View the Fiverr portfolio",
		"mer.landing.fiverrNote": "Beyond the projects below, you can see more of MER's portfolio on Fiverr.",
		"mer.landing.homeProjectsKicker": "Selected projects",
		"mer.landing.homeProjectsTitle": "Built for real, used for real",
		"mer.landing.homeProjectsLead": "From multi-branch ERP operations to a construction quotation website — every project runs on one shared platform instead of starting from scratch.",
		"mer.landing.viewAllProjects": "View all projects",
		"mer.landing.prefillProjectSubject": "Build a similar project: {{v0}}",
		"mer.landing.prefillProjectMessage": "Hi MER, I would like to build a project similar to “{{v0}}”. Please advise on scope, timeline and cost.",
		"mer.landing.sortYear": "Newest",
		"mer.landing.projectsCount": "{{v0}} projects",
		"mer.landing.moduleArticlesKicker": "MER modules",
		"mer.landing.moduleArticlesTitle": "An article for every MER module",
		"mer.landing.moduleArticlesLead": "One analysis per module: the business problem, how the module solves it, which industries it fits and how it is deployed on MER Platform.",
		"mer.landing.searchModuleArticles": "Search module articles… e.g. accounting, inventory, pos",
		"mer.landing.moduleArticleCta": "Talk about this module",
		"mer.landing.viewModuleDetail": "View module details",
		"mer.landing.articleAboutModule": "Article about this module",
		"mer.landing.moduleFaq": "Frequently asked questions",
		"mer.landing.imgAltTeamLeader": "The leader with the Design Dev QA team discussing in Saigon",
		"mer.landing.imgAltQaTesting": "QA testing a website on phone tablet and laptop",
		"mer.landing.imgAltMaintenance": "Handover and long-term maintenance with the client",
		"mer.landing.imgAltFigmaCode": "Designer and developer reviewing a Figma design to hand-code",
		"mer.landing.leaderMessage": "Hi there, I lead the MER dev team — we hand-code from Figma designs (clear Frontend/Backend split, no WordPress). The team covers Design, Dev and QA, with long-term maintenance after handover. I am based in Saigon and happy to meet in person — if that sounds good, inbox me!",
		"mer.landing.leaderName": "PHAM PHUC DEV — MER dev team leader",
		"mer.landing.chipHandCoded": "Hand-coded from Figma",
		"mer.landing.chipNoWordpress": "No WordPress",
		"mer.landing.chipDesignDevQa": "Design · Dev · QA",
		"mer.landing.chipMaintenance": "Long-term maintenance",
		"mer.landing.chipSaigon": "Meet in Saigon",
		"mer.landing.whyMerKicker": "Why MER",
		"mer.landing.whyMerTitle": "Less text, see how the team works",
		"mer.landing.whyMerLead": "One small team from design to operations: you meet the people who write the code, with no middlemen.",
		"mer.landing.mobileCtaInbox": "Inbox now",
		"mer.landing.mobileCtaProjects": "See projects",
		"mer.landing.moduleArticlesSeoTitle": "MER module articles — one analysis per module",
		"mer.landing.moduleArticlesSeoDesc": "59 analyses of every MER Platform module: the problem, features, fitting industries, deployment process and frequently asked questions.",
		"mer.landing.projectsStats": "{{v0}} projects since 2020 · many industries · Vietnam, Denmark and beyond",
		"mer.landing.projectStarted": "Started {{v0}}",
		"mer.landing.seoSolutionPrefix": "Solutions",
		"mer.landing.seoModulePrefix": "Module",
		"mer.landing.seoTopicPrefix": "Topic",
		"mer.landing.seoGuidePrefix": "Guides",
		"mer.landing.seoArticlePrefix": "Articles",
		"mer.landing.imgAltCheese": "Artisan fresh-cheese workshop with burrata on a warm wooden table",
		"mer.landing.imgAltSofa": "Warm fabric sofa showroom with earthy fabric samples",
		"mer.landing.imgAltCraftBeer": "Craft beer taproom with an amber glass and wooden barrels",
		"mer.landing.imgAltCoffee": "Coffee corner with an espresso machine and a hot cup",
		"mer.landing.imgAltHealthcare": "Warm modern clinic with a doctor advising a patient",
		"mer.landing.imgAltMarine": "Boat accessories shop with ropes and marine equipment",
		"mer.landing.imgAltNail": "Cream and brown nail salon with elegant manicure tables",
		"mer.landing.imgAltWifi": "Technician installing a WiFi router in a small office",
		"mer.landing.seoTagDescSuffix": "Browse related modules, industries, examples, articles and guides on MER Platform.",
	},
} as const;

export type LandingLanguage = keyof typeof landingText;
export type LandingKey = keyof (typeof landingText)["vi"];
