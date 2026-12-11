/**
 * Real delivered projects shown on /du-an. Only verifiable work is
 * listed here — no invented clients or numbers. Additional portfolio
 * entries live on Fiverr (linked from the projects page).
 */
import type { Localized } from "./content";

export interface SiteProject {
	slug: string;
	name: Localized;
	type: Localized;
	industrySlug?: string;
	year: string;
	started?: string;
	summary: Localized;
	scope: { vi: string[]; en: string[] };
	tech: string[];
	highlights: { vi: string[]; en: string[] };
	body: { vi: string[]; en: string[] };
	link?: string;
	/** Live site verified unreachable — show a status note, no dead href. */
	linkUnavailable?: boolean;
	kind?: "website" | "app" | "branding" | "figma";
	storeIos?: string;
	storeAndroid?: string;
}

export const FIVERR_PORTFOLIO_URL =
	"https://www.fiverr.com/users/baongocmall/portfolio";

export const PROJECTS: SiteProject[] = [
  {
    slug: "ottima-cheese",
    name: { vi: "Ottima Cheese", en: "Ottima Cheese" },
    type: { vi: "Website & nhận diện thương hiệu", en: "Website & branding" },
    industrySlug: "fnb-dich-vu",
    year: "2020",
    started: "02/2020",
    summary: {
      vi: "Website cho thương hiệu phô mai tươi kiểu Ý tại Việt Nam, giới thiệu burrata, mozzarella, ricotta và stracciatella tới cả khách lẻ lẫn đối tác nhà hàng. Dự án kết hợp câu chuyện thương hiệu, công thức nấu ăn và bán hàng trực tuyến trong một trải nghiệm thống nhất.",
      en: "A website for an Italian-style fresh cheese brand in Vietnam, presenting burrata, mozzarella, ricotta and stracciatella to both retail customers and restaurant partners. The project brings brand storytelling, recipes and online sales together in one consistent experience.",
    },
    scope: {
      vi: ["Thiết kế giao diện và định hướng hình ảnh thương hiệu", "Xây dựng website giới thiệu sản phẩm phô mai tươi", "Tích hợp bán hàng cho khách lẻ và khách doanh nghiệp", "Trang công thức và câu chuyện thương hiệu"],
      en: ["Interface design and brand visual direction", "Website presenting the fresh cheese range", "Online sales for retail and business customers", "Recipe pages and brand story content"],
    },
    tech: ["HTML5", "CSS3", "JavaScript", "jQuery", "Bootstrap", "WordPress", "WooCommerce", "PHP", "Laravel", "MySQL", "Figma", "Adobe XD"],
    highlights: {
      vi: ["Dẫn dắt cả thiết kế lẫn phát triển", "Phục vụ song song hai nhóm khách B2B và B2C", "Nội dung công thức hỗ trợ cách dùng sản phẩm", "Nhận diện nhất quán từ website tới hình ảnh sản phẩm"],
      en: ["Led both design and development", "Serves B2B and B2C audiences side by side", "Recipe content supports product usage", "Consistent identity from website to product imagery"],
    },
    body: {
      vi: [
        "Ottima Cheese cần một kênh trực tuyến vừa kể được câu chuyện phô mai tươi làm theo phong cách Ý, vừa bán hàng rõ ràng cho hai nhóm khách rất khác nhau: người mua lẻ tại nhà và các bếp nhà hàng, khách sạn. Giao diện được xây quanh hình ảnh sản phẩm, thông tin từng loại phô mai và cách bảo quản, sử dụng để khách mới cũng dễ chọn đúng loại mình cần.",
        "Bên cạnh danh mục sản phẩm, website có phần công thức và câu chuyện thương hiệu giúp nội dung không chỉ dừng ở bán hàng. Cấu trúc quản trị quen thuộc giúp đội ngũ tự cập nhật sản phẩm, bài viết và thông tin liên hệ mà không phụ thuộc vào lập trình viên cho các thay đổi thường ngày.",
      ],
      en: [
        "Ottima Cheese needed an online channel that could tell the story of Italian-style fresh cheese while selling clearly to two very different audiences: home buyers and professional kitchens. The interface is built around product imagery, details for each cheese and guidance on storage and use, so first-time buyers can choose with confidence.",
        "Beyond the product catalogue, recipe and brand story sections keep the site from being purely transactional. A familiar admin structure lets the team update products, articles and contact details without depending on a developer for everyday changes.",
      ],
    },
    link: "https://ottimacheese.com",
  },
  {
    slug: "sofa-company",
    link: "https://sofacompany.com/da-dk",
    name: { vi: "SofaCompany", en: "SofaCompany" },
    type: { vi: "Thương mại điện tử & nhận diện", en: "E-commerce & identity" },
    industrySlug: "noi-that-gia-dung",
    year: "2020",
    started: "07/2020",
    summary: {
      vi: "Cửa hàng trực tuyến cho thương hiệu sofa Đan Mạch, nơi khách tùy chỉnh kích thước và chất liệu trước khi đặt mua. Dự án đồng thời xây dựng nhận diện và bộ hướng dẫn phong cách thương hiệu.",
      en: "An online store for a Danish sofa brand where customers customise size and materials before ordering. The project also established the brand identity and style guides.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng sofa trực tuyến", "Tùy chọn kích thước và chất liệu theo từng mẫu", "Nhận diện thương hiệu và hướng dẫn phong cách", "Luồng mua hàng từ chọn mẫu tới thanh toán"],
      en: ["Online sofa store design", "Size and material options for each model", "Brand identity and style guides", "Purchase flow from model selection to checkout"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Tùy chỉnh sản phẩm ngay trên trang chi tiết", "Hình ảnh lớn làm nổi bật chất liệu và phom dáng", "Bộ quy chuẩn thương hiệu dùng thống nhất", "Trải nghiệm mua sofa tại nhà rõ ràng, ít bước"],
      en: ["Product customisation on the detail page", "Large imagery highlighting materials and silhouette", "A unified brand style system", "A clear, low-step at-home sofa buying flow"],
    },
    body: {
      vi: [
        "Mua sofa trực tuyến khó ở chỗ khách không ngồi thử được, nên website tập trung vào hình ảnh, thông số kích thước và lựa chọn chất liệu trình bày ngay cạnh từng mẫu. Khách có thể hình dung chiếc sofa trong không gian của mình trước khi quyết định, thay vì phải trao đổi qua lại nhiều lần.",
        "Song song với cửa hàng, dự án chuẩn hoá nhận diện và hướng dẫn phong cách để mọi ấn phẩm sau này giữ cùng một ngôn ngữ hình ảnh. Cách làm này giúp thương hiệu trông nhất quán từ website tới tài liệu bán hàng và mạng xã hội.",
      ],
      en: [
        "Buying a sofa online is hard because customers cannot sit on it first, so the website focuses on imagery, dimensions and material choices presented right beside each model. Shoppers can picture the sofa in their own space before deciding, instead of exchanging many messages back and forth.",
        "Alongside the store, the project standardised the identity and style guides so future materials share one visual language. This keeps the brand consistent from the website through to sales documents and social channels.",
      ],
    },
  },
  {
    slug: "blingerie",
    link: "https://blingerie.vn/",
    name: { vi: "Blingerie", en: "Blingerie" },
    type: { vi: "Thương mại điện tử thời trang", en: "Fashion e-commerce" },
    industrySlug: "thoi-trang",
    year: "2021",
    started: "01/2021",
    summary: {
      vi: "Cửa hàng trực tuyến thời trang nữ và đồ lót với phong cách nữ tính, sang trọng. Dự án gồm danh mục sản phẩm, thanh toán, nhận diện thương hiệu và tối ưu trải nghiệm mua sắm.",
      en: "An online store for women's fashion and lingerie with a feminine, elegant character. The project covers the product catalogue, checkout, brand identity and shopping experience.",
    },
    scope: {
      vi: ["Thiết kế giao diện cửa hàng thời trang nữ", "Danh mục sản phẩm theo nhóm và bộ sưu tập", "Giỏ hàng và thanh toán trực tuyến", "Nhận diện thương hiệu và trải nghiệm người dùng"],
      en: ["Women's fashion store interface design", "Product catalogue by category and collection", "Cart and online checkout", "Brand identity and user experience"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Phong cách nữ tính, sang trọng xuyên suốt", "Danh mục dễ duyệt theo nhu cầu mua sắm", "Thanh toán gọn, giảm bước thừa", "Hình ảnh sản phẩm là trung tâm trang bán hàng"],
      en: ["A feminine, elegant style throughout", "Catalogue easy to browse by shopping need", "Streamlined checkout with fewer steps", "Product imagery at the centre of selling pages"],
    },
    body: {
      vi: [
        "Blingerie hướng tới khách hàng nữ coi trọng cảm xúc khi mua sắm, nên giao diện dùng tông màu mềm, khoảng trắng thoáng và hình ảnh sản phẩm lớn. Danh mục được chia rõ theo nhóm hàng để khách tìm đúng món cần mua mà không phải lướt qua quá nhiều lựa chọn không liên quan.",
        "Phần thanh toán và giỏ hàng được rút gọn để hành trình từ xem sản phẩm tới đặt hàng liền mạch trên cả điện thoại. Nhận diện thương hiệu đi cùng website giúp cửa hàng có cá tính riêng thay vì trông giống một mẫu giao diện bán hàng thông thường.",
      ],
      en: [
        "Blingerie speaks to women who value feeling as part of shopping, so the interface uses soft tones, generous white space and large product imagery. Categories are clearly grouped so shoppers find what they need without scrolling through unrelated choices.",
        "Cart and checkout are streamlined so the journey from product view to order stays smooth on phones as well. The accompanying brand identity gives the store its own character instead of looking like a generic shop template.",
      ],
    },
  },
  {
    slug: "heart-of-darkness",
    link: "https://heartofdarknessbrewery.com/",
    name: { vi: "Heart of Darkness", en: "Heart of Darkness" },
    type: { vi: "Website thương hiệu & bán hàng", en: "Brand website & store" },
    industrySlug: "fnb-dich-vu",
    year: "2023",
    started: "08/2023",
    summary: {
      vi: "Website cho thương hiệu bia thủ công Việt Nam, kết hợp bán bia và sản phẩm với thông tin taproom và sự kiện. Nội dung được xây quanh cá tính thương hiệu mạnh và trải nghiệm tại quán.",
      en: "A website for a Vietnamese craft beer brand, combining beer and merchandise sales with taproom and event information. Content is built around a strong brand character and the in-venue experience.",
    },
    scope: {
      vi: ["Thiết kế website thương hiệu bia thủ công", "Bán bia và sản phẩm trực tuyến", "Giới thiệu taproom và lịch sự kiện", "Nội dung câu chuyện và dòng sản phẩm"],
      en: ["Craft beer brand website design", "Online beer and merchandise sales", "Taproom introduction and event listings", "Brand story and product line content"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Cá tính thương hiệu rõ trong từng trang", "Bán hàng và sự kiện trong cùng một website", "Taproom được giới thiệu như điểm đến trải nghiệm", "Dễ cập nhật dòng bia và chương trình mới"],
      en: ["Distinct brand character on every page", "Sales and events within one website", "Taproom presented as an experience destination", "Easy updates for new beers and programmes"],
    },
    body: {
      vi: [
        "Với bia thủ công, khách hàng mua cả hương vị lẫn câu chuyện đằng sau mỗi mẻ bia. Website vì vậy đặt phần giới thiệu dòng sản phẩm, phong cách nấu và không khí taproom lên trước, để người mới hiểu thương hiệu trước khi chọn mua.",
        "Khu vực bán hàng và lịch sự kiện dùng chung một hệ thống quản trị, giúp đội ngũ đăng chương trình mới, cập nhật sản phẩm và thông tin quán tại một nơi. Cách tổ chức này giữ website luôn mới mà không cần can thiệp kỹ thuật cho nội dung thường ngày.",
      ],
      en: [
        "With craft beer, customers buy both flavour and the story behind each brew. The website therefore leads with product lines, brewing style and taproom atmosphere, so newcomers understand the brand before choosing what to buy.",
        "The store and event listings share one admin system, letting the team publish new programmes, products and venue information in a single place. This keeps the site fresh without technical help for everyday content.",
      ],
    },
  },
  {
    slug: "nespresso-vietnam",
    link: "https://www.nespresso.vn/vi/",
    name: { vi: "Nespresso Vietnam", en: "Nespresso Vietnam" },
    type: { vi: "Thương mại điện tử cao cấp", en: "Premium e-commerce" },
    industrySlug: "dien-thoai-dien-may",
    year: "2021",
    started: "03/2021",
    summary: {
      vi: "Cửa hàng trực tuyến tại Việt Nam cho máy pha cà phê, viên nén và phụ kiện với trải nghiệm cao cấp. Dự án gồm đăng ký thành viên và giao hàng định kỳ cho khách dùng thường xuyên.",
      en: "An online store in Vietnam for coffee machines, capsules and accessories with a premium experience. The project includes membership registration and recurring delivery for regular customers.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng máy pha và viên nén cà phê", "Danh mục phụ kiện đi kèm", "Đăng ký tài khoản thành viên", "Đặt giao định kỳ cho khách thường xuyên"],
      en: ["Store design for coffee machines and capsules", "Companion accessories catalogue", "Member account registration", "Recurring delivery orders for regular customers"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Trải nghiệm mua sắm đậm chất cao cấp", "Máy, viên nén và phụ kiện trong một hành trình", "Tài khoản thành viên gắn với lịch sử mua hàng", "Giao định kỳ giúp khách không lo hết viên nén"],
      en: ["A distinctly premium shopping experience", "Machines, capsules and accessories in one journey", "Member accounts tied to purchase history", "Recurring delivery so capsules never run out"],
    },
    body: {
      vi: [
        "Khách hàng cà phê viên nén thường mua lặp lại theo thói quen, nên website được thiết kế để việc chọn máy, chọn vị cà phê và mua bổ sung diễn ra nhanh, rõ ràng. Hình ảnh và bố cục giữ cảm giác cao cấp xứng với định vị thương hiệu, đồng thời vẫn dễ thao tác trên điện thoại.",
        "Tính năng đăng ký thành viên và giao định kỳ biến lần mua đầu thành mối quan hệ dài hạn: khách đặt lịch nhận viên nén đều đặn, còn đội ngũ vận hành có thông tin rõ ràng để chuẩn bị đơn. Đây là phần giúp cửa hàng phục vụ tốt cả khách mới lẫn khách quen.",
      ],
      en: [
        "Capsule coffee customers buy repeatedly out of habit, so the website makes choosing a machine, picking flavours and reordering fast and clear. Imagery and layout keep the premium feel the brand stands for while remaining easy to use on phones.",
        "Membership and recurring delivery turn a first purchase into a long-term relationship: customers schedule regular capsule deliveries and the operations team gets clear information to prepare orders. This helps the store serve new and returning customers equally well.",
      ],
    },
  },
  {
    slug: "victoria-healthcare",
    link: "https://www.victoriavn.com/",
    name: { vi: "Victoria Healthcare", en: "Victoria Healthcare" },
    type: { vi: "Website y tế & đặt lịch khám", en: "Healthcare website & booking" },
    industrySlug: "nen-tang-tuy-bien",
    year: "2021",
    started: "08/2021",
    summary: {
      vi: "Website cho hệ thống phòng khám, giới thiệu dịch vụ và đội ngũ bác sĩ kèm đặt lịch khám trực tuyến. Nội dung sức khỏe giúp bệnh nhân tìm hiểu trước khi đến khám.",
      en: "A website for a clinic system presenting services and doctors with online appointment booking. Health content helps patients learn before their visit.",
    },
    scope: {
      vi: ["Thiết kế website phòng khám", "Giới thiệu dịch vụ và đội ngũ bác sĩ", "Đặt lịch khám trực tuyến", "Nội dung kiến thức sức khỏe"],
      en: ["Clinic website design", "Services and doctor profiles", "Online appointment booking", "Health knowledge content"],
    },
    tech: ["WordPress", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Đặt lịch khám rõ ràng, ít bước", "Hồ sơ bác sĩ giúp bệnh nhân yên tâm lựa chọn", "Dịch vụ trình bày theo nhu cầu khám", "Bài viết sức khỏe hỗ trợ tư vấn ban đầu"],
      en: ["Clear, low-step appointment booking", "Doctor profiles that build patient confidence", "Services organised by care need", "Health articles supporting initial guidance"],
    },
    body: {
      vi: [
        "Bệnh nhân thường tìm hiểu kỹ trước khi chọn nơi khám, nên website đặt thông tin dịch vụ, chuyên khoa và bác sĩ ở vị trí dễ thấy. Mỗi nội dung được viết ngắn gọn, tránh thuật ngữ khó hiểu để người đọc nắm được mình cần khám gì và chuẩn bị ra sao.",
        "Luồng đặt lịch được thiết kế để hoàn thành nhanh trên điện thoại, giảm cuộc gọi qua lại cho cả bệnh nhân lẫn lễ tân. Phần bài viết sức khỏe bổ sung giá trị lâu dài, giúp phòng khám hiện diện hữu ích ngay cả khi bệnh nhân chưa cần đặt lịch.",
      ],
      en: [
        "Patients research carefully before choosing where to be treated, so the website puts services, specialties and doctors in prominent positions. Content is written concisely, avoiding difficult terminology so readers understand what care they need and how to prepare.",
        "The booking flow is designed to complete quickly on phones, reducing back-and-forth calls for patients and reception alike. Health articles add lasting value, keeping the clinic helpfully present even when a patient is not yet ready to book.",
      ],
    },
  },
  {
    slug: "efi-esbjerg",
    link: "https://www.efi-esbjerg.dk/",
    name: { vi: "EFI Esbjerg", en: "EFI Esbjerg" },
    type: { vi: "Thương mại điện tử hàng hải", en: "Marine e-commerce" },
    industrySlug: "ban-le-erp",
    year: "2023",
    started: "06/2023",
    summary: {
      vi: "Cửa hàng phụ kiện thuyền và thiết bị hàng hải tại Esbjerg, Đan Mạch, với tìm kiếm và lọc sản phẩm mạnh. Danh mục lớn được tổ chức để khách tìm đúng thiết bị nhanh chóng.",
      en: "A boat accessories and marine equipment store in Esbjerg, Denmark, with strong product search and filtering. The large catalogue is organised so customers find the right equipment quickly.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng thiết bị hàng hải", "Danh mục phụ kiện thuyền theo nhóm", "Tìm kiếm và lọc sản phẩm", "Trang chi tiết thông số thiết bị"],
      en: ["Marine equipment store design", "Boat accessories catalogue by category", "Product search and filtering", "Equipment specification detail pages"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Lọc sản phẩm theo nhu cầu sử dụng thực tế", "Danh mục lớn vẫn dễ duyệt", "Thông số kỹ thuật trình bày rõ ràng", "Tìm kiếm nhanh cho khách biết mã thiết bị"],
      en: ["Filtering by real-world use case", "Large catalogue that stays easy to browse", "Technical specifications presented clearly", "Fast search for customers who know part codes"],
    },
    body: {
      vi: [
        "Thiết bị hàng hải có rất nhiều chủng loại và thông số, nên thách thức chính là giúp khách thu hẹp lựa chọn mà không bị ngợp. Bộ lọc và tìm kiếm được đặt làm trung tâm trải nghiệm, đi kèm danh mục chia nhóm theo công năng trên thuyền.",
        "Trang chi tiết tập trung vào thông số và tính tương thích, những yếu tố quyết định khi mua phụ kiện thuyền. Cấu trúc này phục vụ tốt cả chủ thuyền mua lẻ lẫn khách chuyên nghiệp cần tra cứu nhanh.",
      ],
      en: [
        "Marine equipment spans many types and specifications, so the main challenge is helping customers narrow choices without feeling overwhelmed. Filters and search sit at the centre of the experience, alongside categories grouped by on-board function.",
        "Detail pages focus on specifications and compatibility, the deciding factors when buying boat accessories. This structure serves both private boat owners and professional customers who need fast lookups.",
      ],
    },
  },
  {
    slug: "dream-shop",
    link: "https://dream.shop/",
    name: { vi: "Dream.shop", en: "Dream.shop" },
    type: { vi: "Thương mại điện tử thời trang", en: "Fashion e-commerce" },
    industrySlug: "thoi-trang",
    year: "2023",
    started: "06/2023",
    summary: {
      vi: "Cửa hàng thời trang đa thương hiệu với danh mục phong phú và trải nghiệm mua sắm hiện đại. Giỏ hàng và thanh toán được thiết kế gọn để khách hoàn tất đơn nhanh.",
      en: "A multi-brand fashion store with a rich catalogue and a modern shopping experience. Cart and checkout are designed to be streamlined so customers complete orders quickly.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng thời trang đa thương hiệu", "Danh mục sản phẩm theo thương hiệu và nhóm hàng", "Giỏ hàng và thanh toán trực tuyến", "Trải nghiệm mua sắm trên di động"],
      en: ["Multi-brand fashion store design", "Catalogue by brand and category", "Cart and online checkout", "Mobile shopping experience"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Nhiều thương hiệu trong một cửa hàng thống nhất", "Duyệt sản phẩm nhanh, hình ảnh nổi bật", "Thanh toán gọn trên mọi thiết bị", "Phong cách hiện đại, trẻ trung"],
      en: ["Many brands within one unified store", "Fast browsing with standout imagery", "Streamlined checkout on every device", "A modern, youthful style"],
    },
    body: {
      vi: [
        "Cửa hàng đa thương hiệu cần cân bằng giữa cá tính từng nhãn hàng và một trải nghiệm mua chung không rối. Danh mục được tổ chức theo thương hiệu và nhóm sản phẩm, giúp khách vừa khám phá cái mới vừa quay lại đúng nhãn mình yêu thích.",
        "Giỏ hàng và thanh toán giữ số bước ở mức tối thiểu, đặc biệt trên điện thoại nơi phần lớn khách thời trang mua sắm. Giao diện hiện đại, nhiều hình ảnh giúp sản phẩm tự bán mình mà không cần quá nhiều chữ.",
      ],
      en: [
        "A multi-brand store must balance each label's character with one uncluttered shopping experience. The catalogue is organised by brand and product group, so customers can discover new labels and return to favourites with equal ease.",
        "Cart and checkout keep steps to a minimum, especially on phones where most fashion shoppers buy. A modern, image-led interface lets products sell themselves without heavy copy.",
      ],
    },
  },
  {
    slug: "sencibio",
    name: { vi: "Sencibio", en: "Sencibio" },
    type: { vi: "Thương mại điện tử mỹ phẩm", en: "Beauty e-commerce" },
    industrySlug: "my-pham-lam-dep",
    year: "2025",
    started: "12/2025",
    summary: {
      vi: "Cửa hàng mỹ phẩm và chăm sóc da với định hướng thiên nhiên, kèm tư vấn da cho khách hàng. Nhận diện và trải nghiệm được xây để tạo cảm giác nhẹ nhàng, đáng tin cậy.",
      en: "A cosmetics and skincare store with a natural orientation, including skin consultation for customers. Identity and experience are built to feel gentle and trustworthy.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng mỹ phẩm chăm sóc da", "Nhận diện thương hiệu thiên nhiên", "Tư vấn da và gợi ý sản phẩm phù hợp", "Trải nghiệm mua sắm và nội dung chăm sóc da"],
      en: ["Skincare store design", "Natural brand identity", "Skin consultation and suitable product guidance", "Shopping experience and skincare content"],
    },
    tech: ["React", "Next.js", "Node.js", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Định hướng thiên nhiên rõ trong nhận diện", "Tư vấn da giúp chọn đúng sản phẩm", "Giao diện nhẹ nhàng, dễ tin cậy", "Nội dung chăm sóc da hỗ trợ quyết định mua"],
      en: ["Clear natural orientation in the identity", "Skin consultation for choosing the right products", "A gentle, trustworthy interface", "Skincare content supporting purchase decisions"],
    },
    body: {
      vi: [
        "Mua mỹ phẩm chăm sóc da thường bắt đầu bằng băn khoăn da mình thuộc loại nào và nên dùng gì. Sencibio vì vậy đặt tư vấn da cạnh danh mục sản phẩm, để khách được gợi ý theo tình trạng da thay vì tự đoán giữa nhiều lựa chọn.",
        "Nhận diện thiên nhiên được thể hiện qua màu sắc, hình ảnh và giọng điệu nội dung nhất quán trên toàn website. Trải nghiệm mua hàng giữ nhịp nhẹ nhàng, rõ thông tin thành phần và cách dùng để khách yên tâm sử dụng lâu dài.",
      ],
      en: [
        "Buying skincare usually starts with uncertainty about skin type and what to use. Sencibio therefore places skin consultation beside the catalogue, so customers get guidance based on their skin condition instead of guessing among many options.",
        "The natural identity is expressed through consistent colour, imagery and tone across the site. The shopping experience stays calm, with clear ingredient and usage information so customers feel confident using products long term.",
      ],
    },
  },
  {
    slug: "batdongsan68",
    link: "https://batdongsan68.vn/",
    name: { vi: "Batdongsan68", en: "Batdongsan68" },
    type: { vi: "Cổng thông tin bất động sản", en: "Real estate portal" },
    industrySlug: "bat-dong-san",
    year: "2023",
    started: "04/2023",
    summary: {
      vi: "Cổng bất động sản tại Việt Nam cho đăng tin mua bán và cho thuê, tìm kiếm theo khu vực, loại hình và giá. Nền tảng phục vụ cả người đăng tin lẫn người tìm nhà.",
      en: "A real estate portal in Vietnam for sale and rental listings, searchable by area, property type and price. The platform serves both listers and home seekers.",
    },
    scope: {
      vi: ["Thiết kế cổng đăng tin bất động sản", "Đăng tin mua bán và cho thuê", "Tìm kiếm theo khu vực, loại hình, giá", "Trang chi tiết tin đăng và liên hệ"],
      en: ["Real estate listing portal design", "Sale and rental listing submission", "Search by area, type and price", "Listing detail and contact pages"],
    },
    tech: ["WordPress", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Bộ lọc theo đúng cách người tìm nhà nghĩ", "Đăng tin rõ ràng cho môi giới và chủ nhà", "Tin đăng trình bày giá và vị trí nổi bật", "Duyệt danh sách nhanh trên di động"],
      en: ["Filters matching how home seekers think", "Clear listing submission for agents and owners", "Listings highlighting price and location", "Fast list browsing on mobile"],
    },
    body: {
      vi: [
        "Người tìm bất động sản luôn bắt đầu từ khu vực, loại hình và ngân sách, nên ba tiêu chí này trở thành trục tìm kiếm chính của Batdongsan68. Kết quả được trình bày để so sánh nhanh giá, diện tích và vị trí mà không cần mở từng tin.",
        "Phía người đăng tin, biểu mẫu được chia bước rõ ràng để môi giới và chủ nhà đăng bài đầy đủ thông tin. Cấu trúc cổng thông tin giúp nội dung mới xuất hiện đều đặn, giữ danh sách luôn tươi cho người tìm kiếm.",
      ],
      en: [
        "Property seekers always start from area, type and budget, so these three criteria form the main search axis of Batdongsan68. Results are presented for quick comparison of price, size and location without opening every listing.",
        "For listers, the submission form is broken into clear steps so agents and owners publish complete information. The portal structure keeps new content flowing, so listings stay fresh for seekers.",
      ],
    },
  },
  {
    slug: "trang-sakia",
    name: { vi: "TrangSakia", en: "TrangSakia" },
    type: { vi: "Tái định vị & thương mại điện tử", en: "Rebranding & e-commerce" },
    industrySlug: "salon-spa",
    year: "2024",
    started: "02/2024",
    summary: {
      vi: "Tái định vị thương hiệu và xây dựng cửa hàng trực tuyến cho lĩnh vực nail và mi, gồm khóa học, dịch vụ và sản phẩm. Website mới hợp nhất ba mảng kinh doanh trong một trải nghiệm.",
      en: "Brand repositioning and an online store for the nail and lash field, covering courses, services and products. The new website unifies three business lines in one experience.",
    },
    scope: {
      vi: ["Tái định vị nhận diện thương hiệu", "Cửa hàng sản phẩm nail và mi", "Giới thiệu khóa học đào tạo", "Đặt dịch vụ làm đẹp trực tuyến"],
      en: ["Brand identity repositioning", "Nail and lash product store", "Training course presentation", "Online beauty service booking"],
    },
    tech: ["React", "Next.js", "Node.js", "MongoDB", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Ba mảng kinh doanh trong một website", "Nhận diện mới rõ cá tính nghề làm đẹp", "Khóa học và dịch vụ dễ đăng ký", "Sản phẩm bán kèm hệ sinh thái thương hiệu"],
      en: ["Three business lines in one website", "New identity with clear beauty-industry character", "Easy course and service registration", "Products sold within the brand ecosystem"],
    },
    body: {
      vi: [
        "TrangSakia hoạt động đồng thời ở đào tạo, dịch vụ và bán sản phẩm, nên website phải phục vụ học viên, khách làm đẹp và người mua đồ nghề mà không gây rối cho nhau. Cấu trúc trang tách rõ ba hành trình nhưng giữ chung một nhận diện sau tái định vị.",
        "Phần khóa học trình bày lộ trình và nội dung học để học viên cân nhắc đăng ký, trong khi dịch vụ và sản phẩm hướng tới đặt lịch, mua hàng nhanh. Nền tảng hiện đại giúp website tải nhanh và dễ mở rộng khi thêm khóa học hay dòng sản phẩm mới.",
      ],
      en: [
        "TrangSakia operates in training, services and product sales at once, so the website must serve students, beauty clients and supply buyers without confusing them. Page structure separates the three journeys while keeping one identity after the rebrand.",
        "Course pages present curriculum and learning paths for enrolment decisions, while services and products focus on quick booking and buying. A modern platform keeps the site fast and easy to extend with new courses or product lines.",
      ],
    },
  },
  {
    slug: "wifiprovn",
    link: "https://wifiprovn.com/",
    name: { vi: "WifiProVN", en: "WifiProVN" },
    type: { vi: "Thương mại điện tử thiết bị mạng", en: "Network equipment e-commerce" },
    industrySlug: "dien-thoai-dien-may",
    year: "2025",
    started: "10/2025",
    summary: {
      vi: "Cửa hàng hạ tầng mạng LAN, WiFi và camera tại Việt Nam: router/switch, access point, WiFi mesh gia đình, thiết bị 4G-5G, camera và giải pháp WiFi doanh nghiệp kèm thi công, bảo hành.",
      en: "A LAN, WiFi and camera infrastructure store in Vietnam: routers/switches, access points, home mesh WiFi, 4G-5G devices, cameras and business WiFi solutions with installation and warranty.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng thiết bị mạng", "Danh mục router và access point", "Tư vấn giải pháp cho nhà ở và doanh nghiệp", "Nội dung hướng dẫn chọn thiết bị"],
      en: ["Network equipment store design", "Router and access point catalogue", "Solution advice for homes and businesses", "Equipment selection guidance content"],
    },
    tech: ["React", "Next.js", "Node.js", "MongoDB", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Chia rõ nhu cầu nhà ở và doanh nghiệp", "Tư vấn giải pháp đi kèm bán thiết bị", "Thông số trình bày dễ hiểu cho người không chuyên", "Nền tảng hiện đại, tải nhanh"],
      en: ["Clear split between home and business needs", "Solution advice alongside equipment sales", "Specifications explained for non-specialists", "A modern, fast-loading platform"],
    },
    body: {
      vi: [
        "Khách mua thiết bị WiFi thường không chắc mình cần router mạnh hơn hay thêm access point. WifiProVN vì vậy tổ chức sản phẩm theo tình huống sử dụng — nhà ở, văn phòng, mặt bằng kinh doanh — và kèm tư vấn giải pháp thay vì chỉ liệt kê thông số khô khan.",
        "Trang sản phẩm giải thích thông số bằng ngôn ngữ dễ hiểu, giúp khách tự tin chọn thiết bị phù hợp diện tích và số người dùng. Cách tiếp cận này giảm mua sai, đồng thời xây uy tín chuyên môn cho cửa hàng.",
      ],
      en: [
        "WiFi equipment buyers are often unsure whether they need a stronger router or additional access points. WifiProVN therefore organises products by use scenario — homes, offices, business premises — with solution advice instead of dry specification lists alone.",
        "Product pages explain specifications in plain language, helping customers choose equipment suited to their area and user count. This reduces wrong purchases while building the store's professional credibility.",
      ],
    },
  },
  {
    slug: "mer-erp-platform",
    name: { vi: "MerCMS / MER Platform", en: "MerCMS / MER Platform" },
    type: { vi: "Nền tảng CMS/ERP & thương mại điện tử", en: "CMS/ERP & e-commerce platform" },
    industrySlug: "nen-tang-tuy-bien",
    year: "2026",
    started: "01/2026",
    summary: {
      vi: "Nền tảng CMS/ERP và thương mại điện tử với 59 module, 1.371 route API, gồm quản trị, POS, bán đa kênh và thanh toán. MER xây theo công thức lõi bắt buộc cộng gói ngành và frontend riêng theo Figma, song ngữ Việt–Anh.",
      en: "A CMS/ERP and e-commerce platform with 59 modules and 1,371 API routes, covering administration, POS, multi-channel sales and payments. MER is built as a mandatory core plus industry packs and a bespoke Figma frontend, in Vietnamese and English.",
    },
    scope: {
      vi: ["Nền tảng quản trị nội dung, sự kiện và vận hành", "59 module nghiệp vụ và 1.371 route API", "Admin, POS, bán đa kênh và thanh toán", "Lõi bắt buộc, gói ngành và frontend theo Figma"],
      en: ["Content, event and operations administration platform", "59 business modules and 1,371 API routes", "Admin, POS, multi-channel sales and payments", "Mandatory core, industry packs and Figma-based frontend"],
    },
    tech: ["React", "Next.js", "Node.js", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Một nền tảng dựng nhiều loại website khách hàng", "Song ngữ Việt–Anh xuyên suốt hệ thống", "Thêm, cập nhật, gỡ module không xây lại admin", "Giới thiệu công khai tại mercms.shop"],
      en: ["One platform for building many kinds of client websites", "Vietnamese–English bilingual throughout the system", "Add, update or remove modules without rebuilding admin", "Publicly presented at mercms.shop"],
    },
    body: {
      vi: [
        "MER ra đời từ nhu cầu không phải xây lại backend và trang quản trị cho mỗi dự án khách hàng. Nền tảng gồm lõi bắt buộc dùng chung, các gói ngành cho từng loại hình kinh doanh và lớp tùy biến, trong khi frontend được thiết kế riêng theo Figma của từng khách để mỗi website vẫn có cá tính riêng.",
        "Hệ thống hiện có 59 module và 1.371 route API, bao phủ quản trị nội dung, sự kiện, bán hàng tại quầy, đa kênh và thanh toán, với giao diện song ngữ Việt–Anh. Website mercms.shop giới thiệu nền tảng, các giải pháp theo ngành và danh mục module để khách hàng tham khảo trước khi triển khai.",
      ],
      en: [
        "MER grew out of the need to stop rebuilding the backend and admin for every client project. The platform combines a shared mandatory core, industry packs for each business type and a customisation layer, while the frontend is designed per client in Figma so every website keeps its own character.",
        "The system currently has 59 modules and 1,371 API routes covering content and event administration, point of sale, multi-channel selling and payments, with a Vietnamese–English bilingual interface. The mercms.shop website presents the platform, industry solutions and module catalogue for customers to explore before deployment.",
      ],
    },
    link: "https://mercms.shop",
  },
  {
    slug: "noi-that-tam-dan",
    name: { vi: "Nội thất Tâm Đan", en: "Noi That Tam Dan" },
    type: { vi: "Website trưng bày & bán nội thất", en: "Furniture showcase & store" },
    industrySlug: "noi-that-gia-dung",
    year: "2026",
    started: "01/2026",
    summary: {
      vi: "Website cho thương hiệu đồ gỗ nội thất Việt Nam, trưng bày và bán sản phẩm kèm tư vấn thiết kế không gian sống. Nội dung hướng khách từ xem mẫu tới trao đổi phương án cho ngôi nhà của mình.",
      en: "A website for a Vietnamese wooden furniture brand, showcasing and selling products with living-space design advice. Content guides customers from browsing pieces to discussing a plan for their home.",
    },
    scope: {
      vi: ["Thiết kế website trưng bày nội thất gỗ", "Danh mục sản phẩm theo không gian sống", "Bán hàng và tiếp nhận yêu cầu tư vấn", "Nội dung gợi ý bố trí không gian"],
      en: ["Wooden furniture showcase website design", "Product catalogue by living space", "Sales and consultation request handling", "Space arrangement inspiration content"],
    },
    tech: ["React", "Next.js", "Node.js", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Sản phẩm gỗ trình bày theo từng không gian", "Tư vấn thiết kế đi cùng bán hàng", "Hình ảnh ấm, gần với nhà ở Việt", "Dễ liên hệ trao đổi phương án riêng"],
      en: ["Wooden products presented by room", "Design advice alongside sales", "Warm imagery close to Vietnamese homes", "Easy contact for bespoke discussions"],
    },
    body: {
      vi: [
        "Đồ gỗ nội thất là khoản mua cân nhắc kỹ, khách thường xem mẫu, hình dung trong nhà mình rồi mới liên hệ. Website vì vậy trưng bày sản phẩm theo không gian sống — phòng khách, phòng ngủ, phòng ăn — để khách ghép được tổng thể thay vì xem từng món rời rạc.",
        "Phần tư vấn thiết kế giúp khách trao đổi kích thước, chất liệu và phong cách trước khi đặt hàng. Cách kết hợp trưng bày, bán hàng và tư vấn biến website thành điểm khởi đầu của quá trình hoàn thiện ngôi nhà, không chỉ là nơi niêm yết giá.",
      ],
      en: [
        "Wooden furniture is a considered purchase: customers browse pieces, picture them at home, then make contact. The website therefore showcases products by living space — living room, bedroom, dining room — so shoppers compose a whole rather than viewing isolated items.",
        "Design consultation lets customers discuss dimensions, materials and style before ordering. Combining showcase, sales and advice turns the website into the starting point for completing a home, not merely a price list.",
      ],
    },
  },
  {
    slug: "odms-badudstyr",
    link: "https://www.odms-baadudstyr.dk/",
    name: { vi: "ODMS Bådudstyr", en: "ODMS Bådudstyr" },
    type: { vi: "Thương mại điện tử hàng hải", en: "Marine e-commerce" },
    industrySlug: "ban-le-erp",
    year: "2022",
    started: "05/2022",
    summary: {
      vi: "Cửa hàng phụ kiện thuyền tại Đan Mạch với danh mục thương hiệu hàng hải phong phú. Hệ thống quản lý tồn kho và giá nhà cung cấp hỗ trợ vận hành bán lẻ chuyên ngành.",
      en: "A boat accessories store in Denmark with a rich catalogue of marine brands. Inventory and supplier price management support specialised retail operations.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng phụ kiện thuyền", "Danh mục theo thương hiệu hàng hải", "Quản lý tồn kho sản phẩm", "Cập nhật giá từ nhà cung cấp"],
      en: ["Boat accessories store design", "Catalogue by marine brand", "Product inventory management", "Supplier price updates"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Danh mục thương hiệu hàng hải rõ ràng", "Tồn kho gắn với bán hàng trực tuyến", "Giá nhà cung cấp cập nhật có hệ thống", "Phục vụ khách thuyền chuyên nghiệp và bán lẻ"],
      en: ["Clear marine brand catalogue", "Inventory tied to online sales", "Systematic supplier price updates", "Serves professional and retail boating customers"],
    },
    body: {
      vi: [
        "Bán phụ kiện thuyền đòi hỏi danh mục sâu theo thương hiệu và chủng loại, vì khách thường tìm đúng hãng thiết bị đang dùng trên thuyền của mình. ODMS Bådudstyr tổ chức sản phẩm theo thương hiệu hàng hải để việc tra cứu và thay thế linh kiện diễn ra nhanh.",
        "Phía vận hành, tồn kho và giá nhà cung cấp được quản lý trong cùng hệ thống với cửa hàng trực tuyến. Điều này giúp thông tin bán ra luôn khớp thực tế kho, giảm tình trạng khách đặt món đã hết hàng.",
      ],
      en: [
        "Selling boat accessories requires a deep catalogue by brand and type, because customers often look for the exact equipment brand already on their boat. ODMS Bådudstyr organises products by marine brand so lookup and part replacement happen quickly.",
        "On the operations side, inventory and supplier prices are managed in the same system as the online store. This keeps what is sold aligned with actual stock, reducing orders for items that have run out.",
      ],
    },
  },
  {
    slug: "bite-mobile-center",
    name: { vi: "BITĖ Mobile Center", en: "BITĖ Mobile Center" },
    type: { vi: "Bán lẻ điện thoại & viễn thông", en: "Mobile retail & telecom" },
    industrySlug: "dien-thoai-dien-may",
    year: "2024",
    started: "05/2024",
    summary: {
      vi: "Cửa hàng bán lẻ điện thoại, thiết bị, phụ kiện và dịch vụ viễn thông. Website kết hợp bán sản phẩm công nghệ với thông tin dịch vụ đi kèm.",
      en: "A retail store for phones, devices, accessories and telecom services. The website combines technology product sales with accompanying service information.",
    },
    scope: {
      vi: ["Thiết kế cửa hàng điện thoại và thiết bị", "Danh mục phụ kiện đi kèm", "Giới thiệu dịch vụ viễn thông", "Trải nghiệm mua sắm công nghệ hiện đại"],
      en: ["Phone and device store design", "Companion accessories catalogue", "Telecom service presentation", "Modern technology shopping experience"],
    },
    tech: ["React", "Next.js", "Node.js", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Điện thoại, phụ kiện và dịch vụ trong một nơi", "So sánh thiết bị dễ dàng", "Giao diện công nghệ hiện đại", "Mua sắm nhanh trên di động"],
      en: ["Phones, accessories and services in one place", "Easy device comparison", "Modern technology interface", "Fast mobile shopping"],
    },
    body: {
      vi: [
        "Khách mua điện thoại thường cân nhắc cấu hình, giá và phụ kiện đi kèm cùng lúc. Website BITĖ Mobile Center trình bày thiết bị với thông số rõ ràng, gợi ý phụ kiện tương thích và thông tin dịch vụ viễn thông ngay trong hành trình mua.",
        "Việc hợp nhất bán lẻ thiết bị với dịch vụ giúp khách hoàn tất mọi nhu cầu tại một điểm đến, thay vì phải tìm nơi khác cho gói cước hay hỗ trợ sau bán. Giao diện hiện đại, tốc độ tải nhanh giữ trải nghiệm xứng với sản phẩm công nghệ được bán.",
      ],
      en: [
        "Phone buyers weigh specifications, price and accessories at the same time. The BITĖ Mobile Center website presents devices with clear specifications, compatible accessory suggestions and telecom service information within the buying journey.",
        "Unifying device retail with services lets customers complete every need at one destination instead of looking elsewhere for plans or after-sales support. A modern, fast interface keeps the experience worthy of the technology products on sale.",
      ],
    },
  },
  {
    slug: "gk-concept",
    linkUnavailable: true,
    name: { vi: "GK Concept", en: "GK Concept" },
    type: { vi: "Website nội thất cao cấp", en: "Premium furniture website" },
    industrySlug: "noi-that-gia-dung",
    year: "2023",
    started: "03/2023",
    summary: {
      vi: "Website cho thương hiệu nội thất gỗ cao cấp tại Việt Nam, trưng bày và bán sản phẩm kèm dịch vụ thiết kế – thi công. Trải nghiệm được xây quanh hình ảnh không gian và chất liệu gỗ.",
      en: "A website for a premium wooden furniture brand in Vietnam, showcasing and selling products with design-and-build services. The experience is built around spatial imagery and wood materials.",
    },
    scope: {
      vi: ["Thiết kế website nội thất gỗ cao cấp", "Trưng bày và bán sản phẩm", "Giới thiệu dịch vụ thiết kế – thi công", "Nội dung không gian và chất liệu"],
      en: ["Premium wooden furniture website design", "Product showcase and sales", "Design-and-build service presentation", "Space and material content"],
    },
    tech: ["WordPress", "WooCommerce", "PHP", "MySQL", "Figma"],
    highlights: {
      vi: ["Định vị cao cấp rõ trong hình ảnh và bố cục", "Sản phẩm gắn với không gian hoàn chỉnh", "Thiết kế – thi công là dịch vụ trọng tâm", "Chất liệu gỗ được kể như một câu chuyện"],
      en: ["Premium positioning clear in imagery and layout", "Products shown within complete spaces", "Design-and-build as a core service", "Wood material told as a story"],
    },
    body: {
      vi: [
        "Nội thất gỗ cao cấp bán bằng cảm nhận về chất liệu và không gian, nên website ưu tiên hình ảnh lớn, bố cục thoáng và ít chữ nhưng đắt giá. Sản phẩm được đặt trong bối cảnh phòng hoàn chỉnh để khách hình dung đẳng cấp của tổng thể.",
        "Bên cạnh bán sản phẩm, dịch vụ thiết kế – thi công được giới thiệu như một hành trình trọn vẹn từ ý tưởng tới bàn giao. Cách trình bày này giúp GK Concept tiếp cận khách hàng dự án, không chỉ người mua từng món đồ.",
      ],
      en: [
        "Premium wooden furniture sells through the feel of material and space, so the website prioritises large imagery, airy layout and few but weighty words. Products sit within complete room settings so customers grasp the quality of the whole.",
        "Beyond product sales, design-and-build is presented as a complete journey from idea to handover. This positioning helps GK Concept reach project clients, not only buyers of individual pieces.",
      ],
    },
  },
  {
    slug: "weconstruction",
    name: { vi: "WECONS", en: "WECONS" },
    type: { vi: "Website tổng thầu & CMS", en: "General contractor website & CMS" },
    industrySlug: "vat-lieu-xay-dung",
    year: "2026",
    started: "11/2026",
    summary: {
      vi: "Website cho tổng thầu thiết kế và thi công kiến trúc – nội thất, với hồ sơ dự án số, kiến thức chuyên ngành và tin tức. Hệ thống kèm tư vấn – dự toán chi phí tự động và báo giá xây dựng, nội – ngoại thất.",
      en: "A website for an architecture and interior design-and-build general contractor, with a digital project portfolio, industry knowledge and news. The system includes automated cost estimation advice and construction and interior–exterior quotations.",
    },
    scope: {
      vi: ["Thiết kế website tổng thầu kiến trúc – nội thất", "Hồ sơ dự án và kiến thức chuyên ngành", "Tư vấn – dự toán chi phí tự động", "Báo giá xây dựng và nội – ngoại thất, CMS tin tức"],
      en: ["Architecture and interior contractor website design", "Project portfolio and industry knowledge", "Automated cost estimation advice", "Construction and interior–exterior quotations, news CMS"],
    },
    tech: ["React", "Next.js", "Node.js", "Tailwind CSS", "Figma"],
    highlights: {
      vi: ["Dự toán chi phí tự động ngay trên website", "Báo giá xây dựng và nội – ngoại thất rõ ràng", "Tin tức có mục bài viết nổi bật riêng", "CMS giúp đội ngũ tự cập nhật nội dung"],
      en: ["Automated cost estimation right on the website", "Clear construction and interior–exterior quotations", "News with a dedicated featured articles section", "CMS for the team to update content themselves"],
    },
    body: {
      vi: [
        "Khách hàng xây dựng luôn hỏi chi phí trước tiên, nên WECONS đưa công cụ tư vấn – dự toán tự động và báo giá xây dựng, nội – ngoại thất lên website để khách có con số tham khảo ngay từ đầu. Hồ sơ dự án số và kiến thức chuyên ngành củng cố niềm tin trước khi khách liên hệ tư vấn trực tiếp.",
        "Phần tin tức với mục bài viết nổi bật giúp nội dung quan trọng không bị chìm trong danh sách chung, còn CMS cho phép đội ngũ tự đăng bài, cập nhật dự án và điều chỉnh thông tin báo giá. Toàn bộ hệ thống biến website thành kênh tư vấn và tiếp nhận yêu cầu hoạt động liên tục cho tổng thầu.",
      ],
      en: [
        "Construction clients always ask about cost first, so WECONS puts automated estimation advice and construction and interior–exterior quotations on the website, giving visitors reference figures from the start. The digital portfolio and industry knowledge build confidence before clients request direct consultation.",
        "News with a featured articles section keeps important content from sinking in the general list, while the CMS lets the team publish articles, update projects and adjust quotation information themselves. Together the system turns the website into an always-on consultation and enquiry channel for the contractor.",
      ],
    },
    link: "https://wecons.vn",
  },

  {
    slug: "picaverse",
    name: { vi: "Picaverse", en: "Picaverse" },
    type: { vi: "Ứng dụng mạng xã hội K-POP", en: "K-POP social app" },
    industrySlug: "tin-tuc-noi-dung",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Nền tảng mạng xã hội dành cho cộng đồng K-POP, nơi người hâm mộ đăng video cover, tương tác và tham gia các cơ hội audition, đào tạo vocal và dance.",
      en: "A social platform for the K-POP community where fans share cover videos, interact with one another, and explore audition and vocal and dance training opportunities.",
    },
    scope: {
      vi: [
        "Đăng video cover dance, vocal và rap",
        "Audition toàn cầu với các công ty giải trí Hàn Quốc",
        "Like, bình luận và nhắn tin trong cộng đồng",
        "Nội dung đào tạo vocal và dance",
      ],
      en: [
        "Dance, vocal, and rap cover videos",
        "Global auditions with Korean entertainment companies",
        "Likes, comments, and messaging within the community",
        "Vocal and dance training content",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Không gian thể hiện tài năng dành riêng cho người hâm mộ K-POP",
        "Kết nối nội dung cover với cơ hội audition",
        "Tương tác xã hội quanh từng video và nghệ sĩ yêu thích",
        "Hỗ trợ hành trình luyện tập vocal và dance",
      ],
      en: [
        "A dedicated space for K-POP fans to showcase their talent",
        "Cover content connected with audition opportunities",
        "Social interaction around videos and favourite artists",
        "Support for vocal and dance practice journeys",
      ],
    },
    body: {
      vi: [
        "Picaverse được phát triển như một mạng xã hội chuyên biệt cho K-POP, thay vì một nền tảng video chung chung. Người dùng có thể đăng các màn cover dance, vocal hoặc rap, theo dõi phản hồi từ cộng đồng qua lượt thích và bình luận, đồng thời nhắn tin để kết nối với những người có cùng sở thích.",
        "Bên cạnh giải trí, ứng dụng hướng tới việc mở thêm cơ hội cho tài năng trẻ thông qua các chương trình audition toàn cầu với công ty giải trí Hàn Quốc và nội dung đào tạo vocal, dance. Cách kết hợp này giúp trải nghiệm vừa mang tính cộng đồng, vừa có định hướng phát triển kỹ năng rõ ràng.",
      ],
      en: [
        "Picaverse was developed as a social network dedicated to K-POP rather than a general-purpose video platform. Users can post dance, vocal, or rap covers, follow community feedback through likes and comments, and message people who share their interests.",
        "Beyond entertainment, the app aims to open up opportunities for young talent through global auditions with Korean entertainment companies and vocal and dance training content. This combination gives the experience both a strong community feel and a clear path for skill development.",
      ],
    },
    storeIos: "https://apps.apple.com/us/app/picaverse-new-social/id6480582152",
    storeAndroid: "https://play.google.com/store/apps/details?id=mega.pcv.apps&hl=vi&gl=US",
  },
  {
    slug: "baive",
    name: { vi: "Baive", en: "Baive" },
    type: { vi: "Ứng dụng khám phá quán bar", en: "Bar discovery app" },
    industrySlug: "fnb-dich-vu",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Mạng xã hội cho người đam mê quán bar, giúp tìm quán quanh bạn, xem review và ảnh thời gian thực, đồng thời cập nhật sự kiện và ưu đãi.",
      en: "A social app for bar enthusiasts to find venues nearby, browse real-time reviews and photos, and keep up with events and offers.",
    },
    scope: {
      vi: [
        "Tìm quán bar quanh vị trí của người dùng",
        "Review và ảnh cập nhật theo thời gian thực",
        "Thông tin sự kiện tại các quán",
        "Ưu đãi dành cho khách hàng",
      ],
      en: [
        "Find bars around the user's location",
        "Real-time reviews and photos",
        "Event information from venues",
        "Offers for customers",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Khám phá địa điểm dựa trên bối cảnh xung quanh người dùng",
        "Nội dung thực tế giúp cảm nhận không khí quán trước khi đến",
        "Sự kiện và ưu đãi được gom về một nơi",
        "Trải nghiệm mang tính cộng đồng cho người yêu nightlife",
      ],
      en: [
        "Venue discovery based on what is around the user",
        "Real content that conveys a venue's atmosphere before visiting",
        "Events and offers gathered in one place",
        "A community experience for nightlife lovers",
      ],
    },
    body: {
      vi: [
        "Baive được phát triển cho những người thường xuyên tìm kiếm quán bar và trải nghiệm nightlife. Thay vì chỉ hiển thị danh sách địa điểm tĩnh, ứng dụng chú trọng review, hình ảnh thời gian thực và thông tin đang diễn ra tại quán để người dùng dễ hình dung không khí thực tế.",
        "Các sự kiện và ưu đãi được đưa vào cùng một luồng khám phá, giúp người dùng quyết định đi đâu, khi nào và với chương trình nào phù hợp. Đây là hướng tiếp cận kết hợp tìm kiếm địa điểm với mạng xã hội, tạo thêm lý do để quay lại ứng dụng thường xuyên.",
      ],
      en: [
        "Baive was developed for people who regularly look for bars and nightlife experiences. Instead of showing only a static list of venues, the app emphasises reviews, real-time photos, and what is happening at a venue so users can get a sense of the actual atmosphere.",
        "Events and offers are brought into the same discovery flow, helping users decide where to go, when, and which programme suits them. This approach combines venue search with social features, giving users more reasons to return to the app regularly.",
      ],
    },
    storeIos: "https://apps.apple.com/us/app/baive/id6737823925",
    storeAndroid: "https://play.google.com/store/apps/details?id=com.mixbaive.user&hl=vi",
  },
  {
    slug: "baive-management",
    name: { vi: "Baive Management", en: "Baive Management" },
    type: { vi: "Ứng dụng quản lý quán bar", en: "Bar management app" },
    industrySlug: "fnb-dich-vu",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Ứng dụng quản lý dành cho quán bar, hỗ trợ theo dõi tồn kho, đặt chỗ, phân tích doanh số và giám sát vận hành theo thời gian thực.",
      en: "A management app for bars, supporting inventory tracking, reservations, sales analysis, and real-time operations monitoring.",
    },
    scope: {
      vi: [
        "Quản lý tồn kho của quán",
        "Quản lý đặt chỗ",
        "Phân tích doanh số",
        "Giám sát vận hành theo thời gian thực",
      ],
      en: [
        "Venue inventory management",
        "Reservation management",
        "Sales analysis",
        "Real-time operations monitoring",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Bổ trợ cho trải nghiệm khách hàng trên Baive",
        "Dữ liệu vận hành tập trung cho đội ngũ quản lý",
        "Theo dõi tình hình quán ngay cả khi không có mặt tại chỗ",
        "Hỗ trợ ra quyết định từ số liệu doanh số",
      ],
      en: [
        "Complements the customer experience on Baive",
        "Centralised operations data for the management team",
        "Monitor the venue even when not on site",
        "Decision support based on sales figures",
      ],
    },
    body: {
      vi: [
        "Baive Management là ứng dụng phía vận hành đi cùng Baive, được phát triển để chủ quán và đội ngũ quản lý nắm bắt tình hình kinh doanh ngay trên điện thoại. Tồn kho, đặt chỗ và doanh số được đưa về một giao diện thống nhất thay vì theo dõi rời rạc.",
        "Khả năng giám sát theo thời gian thực giúp phát hiện sớm các vấn đề trong ca vận hành và điều chỉnh kịp thời. Khi kết hợp với ứng dụng dành cho khách, hệ thống tạo thành một vòng khép kín từ khám phá, đặt chỗ đến quản trị tại quán.",
      ],
      en: [
        "Baive Management is the operations companion to Baive, developed so owners and managers can follow business performance right from their phones. Inventory, reservations, and sales are brought into a single interface instead of being tracked separately.",
        "Real-time monitoring helps surface issues during a shift early so they can be addressed in time. Combined with the customer-facing app, the system forms a closed loop from discovery and booking to in-venue management.",
      ],
    },
    storeIos: "https://apps.apple.com/us/app/baive-management/id6737824029",
    storeAndroid: "https://play.google.com/store/apps/details?id=com.baive.manager&hl=vi",
  },
  {
    slug: "dispatch-kpop",
    name: {
      vi: "Dispatch KPOP Wallpaper & News",
      en: "Dispatch KPOP Wallpaper & News",
    },
    type: { vi: "Ứng dụng hình nền và tin tức K-POP", en: "K-POP wallpaper and news app" },
    industrySlug: "tin-tuc-noi-dung",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Ứng dụng Android về ảnh, video và tin tức sao K-POP, với photocard làm hình nền, snap video ngắn và card news chất lượng HD.",
      en: "An Android app for K-POP star photos, videos, and news, featuring photocard wallpapers, short snap videos, and HD card news.",
    },
    scope: {
      vi: [
        "Ảnh và video của các sao K-POP",
        "Photocard dùng làm hình nền điện thoại",
        "Snap video ngắn",
        "Tin tức dạng card news HD",
      ],
      en: [
        "Photos and videos of K-POP stars",
        "Photocards for use as phone wallpapers",
        "Short snap videos",
        "HD card-style news",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Nội dung hình ảnh là trung tâm trải nghiệm",
        "Hình nền photocard phục vụ nhu cầu sưu tầm của fan",
        "Video ngắn phù hợp thói quen xem nhanh trên di động",
        "Tin tức trình bày dạng thẻ dễ lướt và dễ đọc",
      ],
      en: [
        "Visual content at the centre of the experience",
        "Photocard wallpapers for fans who love collecting",
        "Short videos suited to quick mobile viewing",
        "News presented as cards that are easy to swipe and read",
      ],
    },
    body: {
      vi: [
        "Dispatch KPOP Wallpaper & News được phát triển cho người hâm mộ muốn cập nhật hình ảnh và tin tức về thần tượng ngay trên điện thoại Android. Ứng dụng tập trung vào ảnh, video và photocard có thể dùng làm hình nền, đáp ứng thói quen cá nhân hoá thiết bị của fan K-POP.",
        "Phần snap video ngắn và card news HD giúp việc theo dõi tin tức trở nên nhanh, trực quan và phù hợp với màn hình di động. Thay vì bài viết dài, nội dung được đóng gói thành các thẻ hình ảnh dễ lướt, giữ đúng tinh thần giải trí của sản phẩm.",
      ],
      en: [
        "Dispatch KPOP Wallpaper & News was developed for fans who want to keep up with photos and news about their idols right on their Android phones. The app focuses on photos, videos, and photocards that can be used as wallpapers, matching K-POP fans' habit of personalising their devices.",
        "Short snap videos and HD card news make following the news fast, visual, and well suited to mobile screens. Instead of long articles, content is packaged into image cards that are easy to swipe through, keeping the product's entertainment spirit.",
      ],
    },
    storeAndroid: "https://play.google.com/store/apps/details?id=com.dmobile.dispatch",
  },
  {
    slug: "ogori",
    name: { vi: "Ogori - Traceability", en: "Ogori - Traceability" },
    type: { vi: "Ứng dụng truy xuất nguồn gốc", en: "Traceability app" },
    industrySlug: "ban-le-erp",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Ứng dụng truy xuất nguồn gốc nông, lâm và thuỷ sản bằng blockchain, kết hợp nhật ký sản xuất và quét mã QR để xem thông tin nguồn gốc sản phẩm.",
      en: "A blockchain-based traceability app for agricultural, forestry, and seafood products, combining production logs with QR scanning to view product origin information.",
    },
    scope: {
      vi: [
        "Truy xuất nguồn gốc bằng blockchain",
        "Nhật ký sản xuất cho nông, lâm và thuỷ sản",
        "Quét mã QR xem nguồn gốc sản phẩm",
        "Thông tin hành trình sản phẩm minh bạch",
      ],
      en: [
        "Blockchain-based origin traceability",
        "Production logs for agricultural, forestry, and seafood products",
        "QR code scanning to view product origin",
        "Transparent product journey information",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Minh bạch nguồn gốc từ khâu sản xuất đến người tiêu dùng",
        "Nhật ký sản xuất được ghi nhận có hệ thống",
        "QR giúp tra cứu nhanh ngay tại điểm bán",
        "Phù hợp nhiều nhóm ngành nông, lâm và thuỷ sản",
      ],
      en: [
        "Origin transparency from production to the consumer",
        "Systematically recorded production logs",
        "QR codes enable quick lookup at the point of sale",
        "Suitable for agricultural, forestry, and seafood sectors",
      ],
    },
    body: {
      vi: [
        "Ogori - Traceability được phát triển để giải quyết bài toán niềm tin vào nguồn gốc thực phẩm và sản phẩm nông, lâm, thuỷ sản. Quá trình sản xuất được ghi vào nhật ký và liên kết với công nghệ blockchain, tạo nền tảng dữ liệu khó thay đổi cho việc truy xuất.",
        "Người tiêu dùng chỉ cần quét mã QR để xem thông tin nguồn gốc và hành trình của sản phẩm. Cách tiếp cận này giúp nhà sản xuất chứng minh chất lượng, đồng thời giúp đơn vị phân phối và bán lẻ có thêm căn cứ để xây dựng uy tín với khách hàng.",
      ],
      en: [
        "Ogori - Traceability was developed to address trust in the origin of food and agricultural, forestry, and seafood products. The production process is recorded in logs and linked with blockchain technology, creating a tamper-resistant data foundation for traceability.",
        "Consumers simply scan a QR code to view a product's origin and journey. This approach helps producers demonstrate quality while giving distributors and retailers further grounds to build credibility with customers.",
      ],
    },
    storeIos: "https://apps.apple.com/us/app/bukkii-happy-booking/id6739260627",
    storeAndroid: "https://play.google.com/store/apps/details?id=com.traceability.ogori",
  },
  {
    slug: "bukkii",
    name: { vi: "Bukkii - Happy Booking!", en: "Bukkii - Happy Booking!" },
    type: { vi: "Ứng dụng đặt lịch salon và spa", en: "Salon and spa booking app" },
    industrySlug: "salon-spa",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Phần mềm salon và spa trên nền tảng đám mây với đặt lịch trực tuyến tích hợp website, nhiều lịch làm việc, quản lý khách hàng, tự check-in và phân quyền nhân viên.",
      en: "Cloud-based salon and spa software with online booking integrated into websites, multiple calendars, customer management, self check-in, and staff permissions.",
    },
    scope: {
      vi: [
        "Đặt lịch trực tuyến tích hợp website",
        "Quản lý nhiều lịch làm việc",
        "Quản lý thông tin khách hàng",
        "Tự check-in và phân quyền nhân viên",
      ],
      en: [
        "Online booking integrated with websites",
        "Multiple work calendar management",
        "Customer information management",
        "Self check-in and staff permissions",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Khách đặt lịch ngay từ website của salon hoặc spa",
        "Lịch làm việc rõ ràng cho từng nhân viên và dịch vụ",
        "Giảm thao tác thủ công tại quầy lễ tân",
        "Phân quyền giúp vận hành an toàn theo vai trò",
      ],
      en: [
        "Customers book directly from the salon or spa website",
        "Clear schedules for each staff member and service",
        "Less manual work at the front desk",
        "Role-based permissions for safer operations",
      ],
    },
    body: {
      vi: [
        "Bukkii - Happy Booking! được phát triển như một phần mềm đám mây cho salon và spa, nơi việc đặt lịch là trung tâm vận hành hằng ngày. Khách hàng có thể đặt lịch trực tuyến thông qua website tích hợp, trong khi đội ngũ quản lý theo dõi nhiều lịch làm việc cùng lúc.",
        "Ứng dụng kết hợp quản lý khách hàng, tự check-in và phân quyền nhân viên để giảm tải cho lễ tân và hạn chế sai sót khi đông khách. Nhờ chạy trên nền tảng đám mây, dữ liệu lịch hẹn và khách hàng được cập nhật đồng bộ cho toàn bộ đội ngũ.",
      ],
      en: [
        "Bukkii - Happy Booking! was developed as cloud software for salons and spas, where appointment booking is at the centre of daily operations. Customers can book online through an integrated website, while managers oversee multiple work calendars at once.",
        "The app combines customer management, self check-in, and staff permissions to ease the load on reception and reduce errors during busy periods. Running in the cloud keeps appointment and customer data in sync for the whole team.",
      ],
    },
    storeIos: "https://apps.apple.com/us/app/bukkii-happy-booking/id6499178971",
    storeAndroid: "https://play.google.com/store/apps/details?id=com.spa.beyond.bukkii",
  },
  {
    slug: "bookas",
    name: { vi: "Bookas - Sách nói & Truyện", en: "Bookas - Sách nói & Truyện" },
    type: { vi: "Ứng dụng sách nói và ebook", en: "Audiobook and ebook app" },
    industrySlug: "sach-van-phong-pham",
    year: "2024",
    kind: "app",
    summary: {
      vi: "Ứng dụng sách nói và ebook tiếng Việt với hơn 1.000 đầu sách, nghe tiếp đúng chỗ đang dừng, nghe ngoại tuyến, hỗ trợ CarPlay và Android Auto cùng câu lạc bộ đọc và gói VIP.",
      en: "A Vietnamese audiobook and ebook app with more than 1,000 titles, resume-where-you-left-off playback, offline listening, CarPlay and Android Auto support, reading clubs, and a VIP plan.",
    },
    scope: {
      vi: [
        "Thư viện sách nói và ebook tiếng Việt hơn 1.000 đầu sách",
        "Nghe tiếp đúng vị trí đã dừng và nghe ngoại tuyến",
        "Hỗ trợ CarPlay và Android Auto",
        "Câu lạc bộ đọc và gói VIP",
      ],
      en: [
        "A Vietnamese audiobook and ebook library of more than 1,000 titles",
        "Resume playback where you stopped and listen offline",
        "CarPlay and Android Auto support",
        "Reading clubs and a VIP plan",
      ],
    },
    tech: ["React Native", "REST API", "iOS", "Android"],
    highlights: {
      vi: [
        "Trải nghiệm nghe liền mạch giữa các phiên và thiết bị",
        "Nghe ngoại tuyến khi di chuyển hoặc mất kết nối",
        "An toàn và tiện lợi khi nghe trên ô tô",
        "Cộng đồng đọc sách qua các câu lạc bộ",
      ],
      en: [
        "A seamless listening experience across sessions and devices",
        "Offline listening while travelling or without a connection",
        "Safe and convenient listening in the car",
        "A reading community through clubs",
      ],
    },
    body: {
      vi: [
        "Bookas - Sách nói & Truyện, tiền thân là Trạm Đọc, được phát triển cho độc giả Việt yêu thích sách nói và ebook. Thư viện hơn 1.000 đầu sách tiếng Việt được tổ chức để dễ khám phá, còn tính năng nghe tiếp đúng chỗ giúp người dùng không bị mất mạch nội dung giữa các lần nghe.",
        "Ứng dụng hỗ trợ nghe ngoại tuyến, CarPlay và Android Auto để việc đọc sách theo người dùng trong nhiều bối cảnh, từ di chuyển hằng ngày đến những chuyến đi dài. Câu lạc bộ đọc và gói VIP bổ sung thêm yếu tố cộng đồng và quyền lợi cho độc giả thường xuyên.",
      ],
      en: [
        "Bookas - Sách nói & Truyện, formerly Trạm Đọc, was developed for Vietnamese readers who enjoy audiobooks and ebooks. Its library of more than 1,000 Vietnamese titles is organised for easy discovery, and resume playback means listeners never lose their place between sessions.",
        "Offline listening, CarPlay, and Android Auto support let reading follow users across many contexts, from daily commutes to long trips. Reading clubs and a VIP plan add community and extra benefits for regular readers.",
      ],
    },
    storeIos: "https://apps.apple.com/us/app/bookas/id6478921196",
    storeAndroid: "https://play.google.com/store/apps/details?id=audiobook.book.tramdoc&hl=vi",
  },
  {
    slug: "doholic",
    linkUnavailable: true,
    name: { vi: "Doholic", en: "Doholic" },
    type: { vi: "Website thương hiệu và thương mại điện tử", en: "Brand and e-commerce website" },
    year: "2023",
    kind: "website",
    summary: {
      vi: "Website thương hiệu kết hợp thương mại điện tử cho Doholic, giới thiệu sản phẩm và hỗ trợ khách hàng tìm hiểu, lựa chọn trực tuyến.",
      en: "A brand and e-commerce website for Doholic, presenting its products and helping customers explore and choose online.",
    },
    scope: {
      vi: [
        "Giới thiệu thương hiệu và sản phẩm",
        "Trình bày danh mục sản phẩm trực tuyến",
        "Hỗ trợ khách hàng tìm hiểu trước khi mua",
        "Tối ưu nội dung cho tìm kiếm",
      ],
      en: [
        "Brand and product presentation",
        "Online product catalogue display",
        "Support for customers researching before buying",
        "Content optimised for search",
      ],
    },
    tech: ["Website", "TMĐT", "SEO"],
    highlights: {
      vi: [
        "Hình ảnh thương hiệu nhất quán trên môi trường số",
        "Sản phẩm được trình bày rõ ràng, dễ theo dõi",
        "Trải nghiệm duyệt web thuận tiện trên nhiều thiết bị",
        "Nền tảng nội dung hỗ trợ tăng trưởng kênh trực tuyến",
      ],
      en: [
        "A consistent brand image in the digital environment",
        "Products presented clearly and easy to follow",
        "Convenient browsing across devices",
        "A content foundation supporting online channel growth",
      ],
    },
    body: {
      vi: [
        "Website Doholic được phát triển như kênh hiện diện trực tuyến chính thức của thương hiệu, kết hợp giới thiệu sản phẩm với định hướng thương mại điện tử. Nội dung được sắp xếp để khách hàng dễ nắm bắt thông tin và tiếp tục hành trình mua sắm trực tuyến.",
        "Bên cạnh phần trình bày, website được chú trọng tối ưu cho tìm kiếm nhằm giúp thương hiệu tiếp cận khách hàng mới qua các truy vấn liên quan. Đây là nền tảng để Doholic duy trì hình ảnh nhất quán và phát triển kênh bán hàng số theo thời gian.",
      ],
      en: [
        "The Doholic website was developed as the brand's official online presence, combining product presentation with an e-commerce direction. Content is organised so customers can grasp information easily and continue their online shopping journey.",
        "Alongside presentation, the website emphasises search optimisation to help the brand reach new customers through relevant queries. It provides a foundation for Doholic to maintain a consistent image and grow its digital sales channel over time.",
      ],
    },
  },
  {
    slug: "totliving",
    linkUnavailable: true,
    name: { vi: "Totliving", en: "Totliving" },
    type: { vi: "Website thương hiệu và thương mại điện tử", en: "Brand and e-commerce website" },
    year: "2023",
    kind: "website",
    summary: {
      vi: "Website thương hiệu kết hợp thương mại điện tử cho Totliving, giới thiệu sản phẩm và hỗ trợ khách hàng tìm hiểu, lựa chọn trực tuyến.",
      en: "A brand and e-commerce website for Totliving, presenting its products and helping customers explore and choose online.",
    },
    scope: {
      vi: [
        "Giới thiệu thương hiệu và sản phẩm",
        "Trình bày danh mục sản phẩm trực tuyến",
        "Hỗ trợ khách hàng tìm hiểu trước khi mua",
        "Tối ưu nội dung cho tìm kiếm",
      ],
      en: [
        "Brand and product presentation",
        "Online product catalogue display",
        "Support for customers researching before buying",
        "Content optimised for search",
      ],
    },
    tech: ["Website", "TMĐT", "SEO"],
    highlights: {
      vi: [
        "Hình ảnh thương hiệu nhất quán trên môi trường số",
        "Sản phẩm được trình bày rõ ràng, dễ theo dõi",
        "Trải nghiệm duyệt web thuận tiện trên nhiều thiết bị",
        "Nền tảng nội dung hỗ trợ tăng trưởng kênh trực tuyến",
      ],
      en: [
        "A consistent brand image in the digital environment",
        "Products presented clearly and easy to follow",
        "Convenient browsing across devices",
        "A content foundation supporting online channel growth",
      ],
    },
    body: {
      vi: [
        "Website Totliving được phát triển như kênh hiện diện trực tuyến chính thức của thương hiệu, kết hợp giới thiệu sản phẩm với định hướng thương mại điện tử. Nội dung được sắp xếp để khách hàng dễ nắm bắt thông tin và tiếp tục hành trình mua sắm trực tuyến.",
        "Bên cạnh phần trình bày, website được chú trọng tối ưu cho tìm kiếm nhằm giúp thương hiệu tiếp cận khách hàng mới qua các truy vấn liên quan. Đây là nền tảng để Totliving duy trì hình ảnh nhất quán và phát triển kênh bán hàng số theo thời gian.",
      ],
      en: [
        "The Totliving website was developed as the brand's official online presence, combining product presentation with an e-commerce direction. Content is organised so customers can grasp information easily and continue their online shopping journey.",
        "Alongside presentation, the website emphasises search optimisation to help the brand reach new customers through relevant queries. It provides a foundation for Totliving to maintain a consistent image and grow its digital sales channel over time.",
      ],
    },
  },
  {
    slug: "figma-dashboard-admin",
    name: { vi: "Dashboard / Admin xanh lá", en: "Green dashboard / admin" },
    type: { vi: "Thiết kế Figma — dashboard & admin", en: "Figma design — dashboard & admin" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Hệ màn hình dashboard/admin tông xanh lá với nhiều khung đăng nhập, bảng dữ liệu, biểu đồ và màn hình quản trị nối tiếp nhau trên cùng một board Figma.", en: "A green dashboard/admin screen system with login frames, data tables, charts and management screens laid out across one Figma board." },
    scope: { vi: ["Nhiều màn hình quản trị trên một hệ thống thị giác", "Bảng dữ liệu, biểu đồ và trạng thái hệ thống", "Luồng đăng nhập và khu vực làm việc nội bộ", "Bố cục nhất quán để dev dựng admin nhanh"], en: ["Many management screens in one visual system", "Data tables, charts and system states", "Login flow and internal workspace areas", "Consistent layout for fast admin development"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Nhiều màn hình quản trị trên một hệ thống thị giác", "Bảng dữ liệu, biểu đồ và trạng thái hệ thống", "Luồng đăng nhập và khu vực làm việc nội bộ"], en: ["Many management screens in one visual system", "Data tables, charts and system states", "Login flow and internal workspace areas"] },
    body: {
      vi: ["Hệ màn hình dashboard/admin tông xanh lá với nhiều khung đăng nhập, bảng dữ liệu, biểu đồ và màn hình quản trị nối tiếp nhau trên cùng một board Figma. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["A green dashboard/admin screen system with login frames, data tables, charts and management screens laid out across one Figma board. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-landing-du-lich-bien",
    name: { vi: "Landing du lịch biển", en: "Beach travel landing page" },
    type: { vi: "Thiết kế Figma — landing page", en: "Figma design — landing page" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Landing page du lịch biển dạng trang dài, hình ảnh điểm đến chiếm ưu thế, các khối giới thiệu, bản đồ và nội dung trải nghiệm xếp dọc theo hành trình đọc.", en: "A long-form beach travel landing page led by destination imagery, with introduction blocks, a map and experience content arranged along the reading journey." },
    scope: { vi: ["Trang dài giàu hình ảnh điểm đến", "Khối giới thiệu, bản đồ và trải nghiệm", "Nhịp nội dung dẫn tới liên hệ/đặt chỗ", "Thiết kế ưu tiên cảm xúc và hình ảnh"], en: ["Image-rich long-form page", "Introduction, map and experience blocks", "Content rhythm leading to contact/booking", "Emotion- and imagery-led design"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Trang dài giàu hình ảnh điểm đến", "Khối giới thiệu, bản đồ và trải nghiệm", "Nhịp nội dung dẫn tới liên hệ/đặt chỗ"], en: ["Image-rich long-form page", "Introduction, map and experience blocks", "Content rhythm leading to contact/booking"] },
    body: {
      vi: ["Landing page du lịch biển dạng trang dài, hình ảnh điểm đến chiếm ưu thế, các khối giới thiệu, bản đồ và nội dung trải nghiệm xếp dọc theo hành trình đọc. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["A long-form beach travel landing page led by destination imagery, with introduction blocks, a map and experience content arranged along the reading journey. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-9inn-homestay",
    name: { vi: "9inn Homestay", en: "9inn Homestay" },
    type: { vi: "Thiết kế Figma — website homestay", en: "Figma design — homestay website" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Website homestay 9inn tông cam và xanh đậm, đầy đủ bản desktop và mobile: trang chủ, giới thiệu, danh sách phòng, chi tiết phòng, gallery, bài viết và liên hệ.", en: "The 9inn homestay website in orange and deep green, with full desktop and mobile versions: home, about, room list, room detail, gallery, articles and contact." },
    scope: { vi: ["Desktop và mobile thiết kế riêng từng trang", "Danh sách phòng và chi tiết phòng rõ giá/ảnh", "Gallery và bài viết kể câu chuyện không gian", "Form liên hệ/đặt phòng ở cuối hành trình"], en: ["Desktop and mobile designed page by page", "Room list and detail with clear photos/pricing", "Gallery and articles telling the space's story", "Contact/booking form at the end of the journey"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Desktop và mobile thiết kế riêng từng trang", "Danh sách phòng và chi tiết phòng rõ giá/ảnh", "Gallery và bài viết kể câu chuyện không gian"], en: ["Desktop and mobile designed page by page", "Room list and detail with clear photos/pricing", "Gallery and articles telling the space's story"] },
    body: {
      vi: ["Website homestay 9inn tông cam và xanh đậm, đầy đủ bản desktop và mobile: trang chủ, giới thiệu, danh sách phòng, chi tiết phòng, gallery, bài viết và liên hệ. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["The 9inn homestay website in orange and deep green, with full desktop and mobile versions: home, about, room list, room detail, gallery, articles and contact. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-venusgiti-resort",
    name: { vi: "Venusgiti Resort", en: "Venusgiti Resort" },
    type: { vi: "Thiết kế Figma — website resort", en: "Figma design — resort website" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Website khu nghỉ dưỡng Venusgiti nhiều trang, hình ảnh không gian và phòng nghỉ lớn, các khối tiện ích, ẩm thực và trải nghiệm được trình bày như một cuốn tạp chí du lịch.", en: "A multi-page Venusgiti resort website with large space and room imagery, where amenities, dining and experiences are presented like a travel magazine." },
    scope: { vi: ["Nhiều trang cho resort/khu nghỉ dưỡng", "Hình không gian, phòng và ẩm thực nổi bật", "Khối tiện ích và trải nghiệm rõ ràng", "Phong cách trình bày giàu cảm xúc"], en: ["Multiple pages for a resort property", "Prominent space, room and dining imagery", "Clear amenity and experience blocks", "Emotive editorial presentation"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Nhiều trang cho resort/khu nghỉ dưỡng", "Hình không gian, phòng và ẩm thực nổi bật", "Khối tiện ích và trải nghiệm rõ ràng"], en: ["Multiple pages for a resort property", "Prominent space, room and dining imagery", "Clear amenity and experience blocks"] },
    body: {
      vi: ["Website khu nghỉ dưỡng Venusgiti nhiều trang, hình ảnh không gian và phòng nghỉ lớn, các khối tiện ích, ẩm thực và trải nghiệm được trình bày như một cuốn tạp chí du lịch. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["A multi-page Venusgiti resort website with large space and room imagery, where amenities, dining and experiences are presented like a travel magazine. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-noi-that-kien-truc",
    name: { vi: "Website nội thất / kiến trúc tông đen", en: "Black-toned interior / architecture website" },
    type: { vi: "Thiết kế Figma — website nội thất", en: "Figma design — interior website" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Website nội thất/kiến trúc tông đen gồm home, giới thiệu, thiết kế, dự án, tin tức, bài viết, liên hệ và dịch vụ — hình công trình là nhân vật chính trên nền tối sang trọng.", en: "A black-toned interior/architecture website with home, about, design, projects, news, articles, contact and services — project imagery takes centre stage on an elegant dark canvas." },
    scope: { vi: ["Tám nhóm trang: home tới dịch vụ", "Gallery dự án và bài viết chuyên ngành", "Nền đen làm nổi bật hình công trình", "Cấu trúc nội dung cho SEO và tư vấn"], en: ["Eight page groups from home to services", "Project gallery and specialist articles", "Dark canvas elevating project imagery", "Content structure for SEO and consultation"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Tám nhóm trang: home tới dịch vụ", "Gallery dự án và bài viết chuyên ngành", "Nền đen làm nổi bật hình công trình"], en: ["Eight page groups from home to services", "Project gallery and specialist articles", "Dark canvas elevating project imagery"] },
    body: {
      vi: ["Website nội thất/kiến trúc tông đen gồm home, giới thiệu, thiết kế, dự án, tin tức, bài viết, liên hệ và dịch vụ — hình công trình là nhân vật chính trên nền tối sang trọng. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["A black-toned interior/architecture website with home, about, design, projects, news, articles, contact and services — project imagery takes centre stage on an elegant dark canvas. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-dlv-app",
    name: { vi: "DLV App", en: "DLV App" },
    type: { vi: "Thiết kế Figma — app mobile", en: "Figma design — mobile app" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Bộ màn hình app mobile DLV tông xanh dương: nhiều khung điện thoại thể hiện các luồng chính của ứng dụng trên cùng một board thiết kế.", en: "The DLV mobile app screen set in blue: multiple phone frames showing the app's main flows on one design board." },
    scope: { vi: ["Nhiều màn hình app trên một board", "Luồng sử dụng thể hiện theo từng khung", "Tông xanh dương nhất quán", "Sẵn sàng bàn giao cho dev mobile"], en: ["Many app screens on one board", "User flows shown frame by frame", "Consistent blue visual language", "Ready for mobile development handover"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Nhiều màn hình app trên một board", "Luồng sử dụng thể hiện theo từng khung", "Tông xanh dương nhất quán"], en: ["Many app screens on one board", "User flows shown frame by frame", "Consistent blue visual language"] },
    body: {
      vi: ["Bộ màn hình app mobile DLV tông xanh dương: nhiều khung điện thoại thể hiện các luồng chính của ứng dụng trên cùng một board thiết kế. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["The DLV mobile app screen set in blue: multiple phone frames showing the app's main flows on one design board. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-website-hai-san",
    name: { vi: "Website hải sản tông đen", en: "Black-toned seafood website" },
    type: { vi: "Thiết kế Figma — website thực phẩm", en: "Figma design — food website" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Website hải sản tông đen gồm home, giới thiệu, sản phẩm, bài viết và liên hệ; hình món ăn và nguyên liệu tươi được đặt trên nền tối để tăng cảm giác cao cấp.", en: "A black-toned seafood website with home, about, products, articles and contact; dishes and fresh ingredients sit on a dark canvas for a premium feel." },
    scope: { vi: ["Home, giới thiệu, sản phẩm, bài viết, liên hệ", "Hình món ăn là điểm nhấn thị giác", "Danh mục sản phẩm rõ ràng", "Nền tối tôn nguyên liệu tươi"], en: ["Home, about, products, articles, contact", "Food photography as the visual hero", "Clear product catalogue", "Dark canvas elevating fresh ingredients"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Home, giới thiệu, sản phẩm, bài viết, liên hệ", "Hình món ăn là điểm nhấn thị giác", "Danh mục sản phẩm rõ ràng"], en: ["Home, about, products, articles, contact", "Food photography as the visual hero", "Clear product catalogue"] },
    body: {
      vi: ["Website hải sản tông đen gồm home, giới thiệu, sản phẩm, bài viết và liên hệ; hình món ăn và nguyên liệu tươi được đặt trên nền tối để tăng cảm giác cao cấp. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["A black-toned seafood website with home, about, products, articles and contact; dishes and fresh ingredients sit on a dark canvas for a premium feel. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
  {
    slug: "figma-thanh-hung",
    name: { vi: "Thành Hưng", en: "Thanh Hung" },
    type: { vi: "Thiết kế Figma — website doanh nghiệp", en: "Figma design — business website" },
    year: "Figma",
    kind: "figma",
    summary: { vi: "Website Thành Hưng tông đỏ nhiều trang, hệ nội dung dài với hình ảnh hoạt động, khối giới thiệu và thông tin dịch vụ được tổ chức thành nhiều khung trang nối tiếp.", en: "The multi-page Thanh Hung website in red, with long-form content, activity imagery, introduction blocks and service information organised across connected page frames." },
    scope: { vi: ["Nhiều trang tông đỏ nhận diện mạnh", "Nội dung dài có cấu trúc rõ", "Hình hoạt động và khối dịch vụ", "Hệ khung trang sẵn sàng dựng frontend"], en: ["Multiple pages with strong red identity", "Structured long-form content", "Activity imagery and service blocks", "Page frames ready for frontend build"] },
    tech: ["Figma", "UI Design", "Responsive", "Design System"],
    highlights: { vi: ["Nhiều trang tông đỏ nhận diện mạnh", "Nội dung dài có cấu trúc rõ", "Hình hoạt động và khối dịch vụ"], en: ["Multiple pages with strong red identity", "Structured long-form content", "Activity imagery and service blocks"] },
    body: {
      vi: ["Website Thành Hưng tông đỏ nhiều trang, hệ nội dung dài với hình ảnh hoạt động, khối giới thiệu và thông tin dịch vụ được tổ chức thành nhiều khung trang nối tiếp. Board thiết kế thể hiện rõ cách team tổ chức hệ trang/màn hình trước khi code: bố cục, hình ảnh, nhịp nội dung và điểm kêu gọi hành động được chốt trên Figma để frontend dựng đúng, ít sửa vòng.", "Đây là bằng chứng quy trình làm việc của MER: thiết kế trước, thống nhất với khách trên bản vẽ, rồi mới code tay frontend/backend rõ ràng. Khách muốn làm dự án tương tự có thể nhắn Zalo hoặc Messenger để trao đổi trực tiếp với Leader."],
      en: ["The multi-page Thanh Hung website in red, with long-form content, activity imagery, introduction blocks and service information organised across connected page frames. The design board shows how the team organises the page/screen system before coding: layout, imagery, content rhythm and calls to action are agreed in Figma so the frontend is built right with fewer revision loops.", "This is evidence of the MER workflow: design first, agree with the client on the board, then hand-code with a clear frontend/backend split. For a similar project, message the Leader directly on Zalo or Messenger."],
    },
  },
];
