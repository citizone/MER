// Chính sách & bảo hành MER Platform, song ngữ vi/en. Nguyên tắc rõ
// ràng; điều kiện cụ thể theo thỏa thuận từng dự án.

export interface Policy {
	slug: string;
	name: { vi: string; en: string };
	summary: { vi: string; en: string };
	updated: string;
	sections: {
		heading: { vi: string; en: string };
		paragraphs: { vi: string[]; en: string[] };
		bullets?: { vi: string[]; en: string[] };
	}[];
}

export const POLICIES: Policy[] = [
	{
		slug: "bao-mat-thong-tin",
		name: { vi: "Bảo mật thông tin", en: "Privacy Policy" },
		summary: {
			vi: "Cách MER thu thập, sử dụng và bảo vệ thông tin của khách hàng trong quá trình tư vấn, triển khai và vận hành website.",
			en: "How MER collects, uses, and protects customer information during consultation, implementation, and website operations.",
		},
		updated: "2026-12-11",
		sections: [
			{
				heading: { vi: "Nguyên tắc chung", en: "General principles" },
				paragraphs: {
					vi: [
						"MER tôn trọng quyền riêng tư của khách hàng và chỉ xử lý thông tin trong phạm vi cần thiết để tư vấn, triển khai, vận hành và hỗ trợ sản phẩm. Dữ liệu của khách hàng thuộc về khách hàng; MER không bán dữ liệu và không sử dụng dữ liệu của khách hàng cho mục đích ngoài phạm vi đã thỏa thuận.",
						"Chính sách này áp dụng cho website giới thiệu MER Platform, biểu mẫu liên hệ và quá trình trao đổi, triển khai dự án. Nội dung chi tiết về dữ liệu của từng dự án được ghi nhận trong thỏa thuận hoặc hợp đồng tương ứng.",
					],
					en: [
						"MER respects customer privacy and processes information only to the extent necessary to provide consultation, implementation, operations, and product support. Customer data belongs to the customer; MER does not sell data and does not use customer data for purposes outside the agreed scope.",
						"This policy applies to the MER Platform website, the contact form, and project discussions and implementation. Detailed arrangements for each project's data are recorded in the corresponding agreement or contract.",
					],
				},
			},
			{
				heading: { vi: "Thông tin MER thu thập", en: "Information MER collects" },
				paragraphs: {
					vi: [
						"Khi khách hàng liên hệ qua biểu mẫu tại /lien-he hoặc qua email phuc.pham.dev@gmail.com, MER có thể nhận được thông tin do khách hàng chủ động cung cấp. Trong quá trình triển khai, MER có thể xử lý dữ liệu nghiệp vụ mà khách hàng đưa vào hệ thống theo đúng phạm vi dự án.",
					],
					en: [
						"When customers contact MER through the form at /lien-he or by email at phuc.pham.dev@gmail.com, MER may receive information that customers actively provide. During implementation, MER may process business data that customers enter into the system within the agreed project scope.",
					],
				},
				bullets: {
					vi: [
						"Họ tên, email và nội dung trao đổi khi khách hàng gửi yêu cầu liên hệ.",
						"Thông tin về nhu cầu, loại hình dự án và tài liệu khách hàng cung cấp để phục vụ tư vấn, báo giá và triển khai.",
						"Dữ liệu vận hành website do khách hàng quản lý trong hệ thống, chẳng hạn nội dung, sản phẩm, đơn hàng hoặc thông tin khách hàng của chính khách hàng.",
						"Thông tin kỹ thuật cơ bản phục vụ vận hành, bảo mật và chẩn đoán lỗi, trong phạm vi cần thiết.",
					],
					en: [
						"Name, email address, and message content when customers submit a contact request.",
						"Information about needs, project type, and documents customers provide for consultation, quotation, and implementation.",
						"Website operational data managed by customers in the system, such as content, products, orders, or information about the customers' own customers.",
						"Basic technical information needed for operations, security, and troubleshooting, to the extent necessary.",
					],
				},
			},
			{
				heading: { vi: "Mục đích sử dụng thông tin", en: "How information is used" },
				paragraphs: {
					vi: [
						"MER sử dụng thông tin để phản hồi yêu cầu, tư vấn giải pháp, triển khai và bàn giao website, hỗ trợ kỹ thuật, bảo trì, sao lưu dữ liệu và cải thiện chất lượng sản phẩm. MER không sử dụng dữ liệu nghiệp vụ của khách hàng để quảng cáo cho bên thứ ba.",
					],
					en: [
						"MER uses information to respond to requests, advise on solutions, implement and hand over websites, provide technical support and maintenance, back up data, and improve product quality. MER does not use customers' business data to advertise for third parties.",
					],
				},
			},
			{
				heading: { vi: "Chia sẻ thông tin với bên thứ ba", en: "Sharing information with third parties" },
				paragraphs: {
					vi: [
						"MER chỉ chia sẻ thông tin khi cần thiết để vận hành dịch vụ đã thỏa thuận, chẳng hạn với nhà cung cấp hạ tầng hoặc dịch vụ tích hợp mà dự án sử dụng, hoặc khi có yêu cầu hợp pháp từ cơ quan có thẩm quyền. Phạm vi chia sẻ được giới hạn ở mức cần thiết cho mục đích tương ứng.",
						"Khi khách hàng chủ động kết nối các dịch vụ bên ngoài vào website của mình, việc xử lý dữ liệu của các dịch vụ đó tuân theo chính sách của nhà cung cấp tương ứng. MER sẽ trao đổi rõ với khách hàng về các kết nối này trong quá trình triển khai.",
					],
					en: [
						"MER shares information only when necessary to operate the agreed service, for example with infrastructure providers or integrated services used by the project, or when legally required by a competent authority. Sharing is limited to what is necessary for the relevant purpose.",
						"When customers choose to connect external services to their website, data processing by those services is governed by the respective providers' policies. MER discusses such connections clearly with customers during implementation.",
					],
				},
			},
			{
				heading: { vi: "Bảo vệ và lưu trữ thông tin", en: "Protecting and retaining information" },
				paragraphs: {
					vi: [
						"MER áp dụng các biện pháp kỹ thuật và quản trị phù hợp để hạn chế truy cập trái phép, bao gồm phân quyền tài khoản quản trị, bảo vệ thông tin đăng nhập và sao lưu dữ liệu định kỳ. Khách hàng cũng có trách nhiệm bảo vệ tài khoản quản trị của mình và thông báo kịp thời khi phát hiện dấu hiệu bất thường.",
						"Thông tin được lưu trữ trong thời gian cần thiết cho mục đích đã thỏa thuận. Khi khách hàng dừng sử dụng, MER hỗ trợ xuất dữ liệu của khách hàng theo thỏa thuận của dự án trước khi xử lý việc xóa hoặc ngừng lưu trữ dữ liệu liên quan.",
					],
					en: [
						"MER applies appropriate technical and administrative measures to limit unauthorized access, including administrator account permissions, protection of sign-in credentials, and periodic data backups. Customers are also responsible for protecting their administrator accounts and promptly reporting any signs of unusual activity.",
						"Information is retained for as long as necessary for the agreed purposes. When customers stop using the service, MER supports exporting their data in accordance with the project agreement before deleting or ceasing to retain the related data.",
					],
				},
			},
			{
				heading: { vi: "Quyền của khách hàng và liên hệ", en: "Customer rights and contact" },
				paragraphs: {
					vi: [
						"Khách hàng có thể yêu cầu MER giải thích về thông tin đang được xử lý, đề nghị chỉnh sửa thông tin liên hệ không chính xác, hoặc trao đổi về việc xuất và xóa dữ liệu theo thỏa thuận của dự án. MER sẽ phối hợp xử lý các yêu cầu hợp lý trong phạm vi trách nhiệm của mình.",
						"Mọi câu hỏi về bảo mật thông tin, vui lòng gửi qua biểu mẫu tại /lien-he hoặc email phuc.pham.dev@gmail.com. Khi cần trao đổi sâu về dự án, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn.",
					],
					en: [
						"Customers may ask MER to explain what information is being processed, request corrections to inaccurate contact information, or discuss data export and deletion under the project agreement. MER will cooperate in handling reasonable requests within its scope of responsibility.",
						"For any questions about privacy, please use the form at /lien-he or email phuc.pham.dev@gmail.com. When a deeper project discussion is needed, both sides can arrange to meet in person in Saigon.",
					],
				},
			},
		],
	},
	{
		slug: "dieu-khoan-su-dung",
		name: { vi: "Điều khoản sử dụng", en: "Terms of Use" },
		summary: {
			vi: "Nguyên tắc sử dụng MER Platform, phạm vi dịch vụ, trách nhiệm của hai bên và cách MER phát triển sản phẩm theo từng đợt.",
			en: "Principles for using MER Platform, the scope of service, both parties' responsibilities, and how MER develops the product in stages.",
		},
		updated: "2026-12-11",
		sections: [
			{
				heading: { vi: "Phạm vi áp dụng", en: "Scope of application" },
				paragraphs: {
					vi: [
						"Điều khoản này áp dụng cho website giới thiệu MER Platform và các sản phẩm, dịch vụ do MER cung cấp cho khách hàng. MER Platform là nền tảng gồm phần lõi bắt buộc (CORE), các gói tính năng theo ngành và giao diện frontend riêng theo thiết kế Figma của từng khách hàng, giúp xây dựng nhiều loại website mà không phải xây lại hệ thống quản trị.",
						"Phạm vi cụ thể của từng dự án, bao gồm tính năng, tiến độ, chi phí và điều kiện bàn giao, được xác nhận trong thỏa thuận hoặc hợp đồng riêng. Khi có khác biệt, nội dung đã ký kết cho dự án được ưu tiên áp dụng.",
					],
					en: [
						"These terms apply to the MER Platform website and the products and services MER provides to customers. MER Platform is a platform built on a mandatory core (CORE), industry feature packs, and a dedicated frontend based on each customer's Figma design, making it possible to build many types of websites without rebuilding the admin system.",
						"The specific scope of each project, including features, timeline, costs, and handover conditions, is confirmed in a separate agreement or contract. In case of any difference, the signed project terms take precedence.",
					],
				},
			},
			{
				heading: { vi: "Sản phẩm đang hoàn thiện và ra mắt theo đợt", en: "A product being completed and released in stages" },
				paragraphs: {
					vi: [
						"MER là sản phẩm đang được hoàn thiện và ra mắt theo từng đợt. Tính năng, giao diện và tài liệu hướng dẫn có thể được bổ sung, điều chỉnh trong quá trình phát triển nhằm nâng cao chất lượng và độ ổn định.",
						"MER sẽ trao đổi rõ với khách hàng về trạng thái của từng tính năng tại thời điểm tư vấn và triển khai, phân biệt tính năng đã sẵn sàng, tính năng đang phát triển và tính năng dự kiến trong tương lai, để khách hàng quyết định dựa trên thông tin chính xác.",
					],
					en: [
						"MER is a product that is being completed and released in stages. Features, interfaces, and guidance materials may be added or adjusted during development to improve quality and stability.",
						"MER discusses clearly with customers the status of each feature at the time of consultation and implementation, distinguishing between features that are ready, features under development, and features planned for the future, so customers can decide based on accurate information.",
					],
				},
			},
			{
				heading: { vi: "Tài khoản và trách nhiệm của khách hàng", en: "Accounts and customer responsibilities" },
				paragraphs: {
					vi: [
						"Khách hàng chịu trách nhiệm bảo mật thông tin đăng nhập tài khoản quản trị, phân quyền cho nhân sự của mình và chịu trách nhiệm về nội dung, dữ liệu do mình đăng tải hoặc đưa vào hệ thống. Nội dung trên website của khách hàng phải tuân thủ pháp luật và không xâm phạm quyền của bên thứ ba.",
					],
					en: [
						"Customers are responsible for keeping administrator sign-in credentials secure, assigning permissions to their own staff, and taking responsibility for the content and data they publish or enter into the system. Content on customers' websites must comply with the law and must not infringe the rights of third parties.",
					],
				},
				bullets: {
					vi: [
						"Cung cấp thông tin, tài liệu và phản hồi cần thiết để MER triển khai đúng nhu cầu.",
						"Kiểm tra và xác nhận các hạng mục bàn giao theo thỏa thuận của dự án.",
						"Không sử dụng hệ thống cho mục đích trái pháp luật, gây hại cho người khác hoặc làm ảnh hưởng đến hoạt động của hệ thống.",
						"Thông báo kịp thời cho MER khi phát hiện lỗi, sự cố bảo mật hoặc nhu cầu thay đổi phạm vi.",
					],
					en: [
						"Provide the information, materials, and feedback MER needs to implement the project as required.",
						"Review and confirm handover items in accordance with the project agreement.",
						"Do not use the system for unlawful purposes, to harm others, or in ways that affect system operations.",
						"Promptly notify MER upon discovering errors, security incidents, or a need to change the scope.",
					],
				},
			},
			{
				heading: { vi: "Trách nhiệm của MER", en: "MER's responsibilities" },
				paragraphs: {
					vi: [
						"MER chịu trách nhiệm triển khai đúng phạm vi đã thỏa thuận, bảo vệ dữ liệu của khách hàng theo chính sách bảo mật, hỗ trợ kỹ thuật và bảo trì theo điều kiện của từng dự án. MER không can thiệp vào nội dung kinh doanh của khách hàng ngoài phạm vi được yêu cầu và thỏa thuận.",
						"Khi có sự cố ảnh hưởng đến vận hành, MER sẽ phối hợp kiểm tra, khắc phục và thông báo cho khách hàng về tình trạng xử lý trong phạm vi trách nhiệm của mình. Các cam kết cụ thể về mức độ dịch vụ, nếu có, được ghi nhận trong thỏa thuận của từng dự án.",
					],
					en: [
						"MER is responsible for implementing the agreed scope, protecting customer data in accordance with the privacy policy, and providing technical support and maintenance under the terms of each project. MER does not intervene in customers' business content beyond the requested and agreed scope.",
						"When an incident affects operations, MER will work to investigate and resolve it and will keep customers informed about progress within its scope of responsibility. Any specific service-level commitments, if applicable, are recorded in each project's agreement.",
					],
				},
			},
			{
				heading: { vi: "Quyền sở hữu và dữ liệu", en: "Ownership and data" },
				paragraphs: {
					vi: [
						"Dữ liệu, nội dung và thông tin kinh doanh của khách hàng thuộc về khách hàng. Khi khách hàng dừng sử dụng, MER hỗ trợ xuất dữ liệu theo thỏa thuận để khách hàng tiếp tục quản lý và sử dụng dữ liệu của mình.",
						"Nền tảng MER, phần lõi CORE và các thành phần dùng chung thuộc quyền của MER và được cung cấp cho khách hàng sử dụng theo phạm vi dự án. Giao diện frontend riêng theo thiết kế Figma của khách hàng và nội dung do khách hàng cung cấp được xử lý theo thỏa thuận bàn giao của từng dự án.",
					],
					en: [
						"Customers' data, content, and business information belong to the customers. When customers stop using the service, MER supports exporting their data as agreed so they can continue to manage and use it.",
						"The MER platform, the CORE, and shared components belong to MER and are provided for customer use within the project scope. The dedicated frontend based on the customer's Figma design and content provided by the customer are handled in accordance with each project's handover agreement.",
					],
				},
			},
			{
				heading: { vi: "Thay đổi điều khoản và liên hệ", en: "Changes to these terms and contact" },
				paragraphs: {
					vi: [
						"MER có thể cập nhật điều khoản này khi sản phẩm và dịch vụ phát triển. Phiên bản mới nhất được đăng trên website kèm ngày cập nhật; các dự án đang triển khai tiếp tục tuân theo thỏa thuận đã ký, trừ khi hai bên thống nhất áp dụng nội dung mới.",
						"Mọi câu hỏi về điều khoản sử dụng, vui lòng gửi qua biểu mẫu tại /lien-he hoặc email phuc.pham.dev@gmail.com. Khi cần, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn để trao đổi chi tiết.",
					],
					en: [
						"MER may update these terms as the product and services evolve. The latest version is published on the website with its update date; projects already underway continue under their signed agreements unless both sides agree to apply the new terms.",
						"For any questions about these terms, please use the form at /lien-he or email phuc.pham.dev@gmail.com. When needed, both sides can arrange to meet in person in Saigon for a detailed discussion.",
					],
				},
			},
		],
	},
	{
		slug: "bao-hanh-ho-tro",
		name: { vi: "Bảo hành & hỗ trợ kỹ thuật", en: "Warranty & Technical Support" },
		summary: {
			vi: "Phạm vi bảo hành, cách MER tiếp nhận và xử lý yêu cầu hỗ trợ, cùng định hướng bảo trì dài hạn cho website của khách hàng.",
			en: "The scope of warranty, how MER receives and handles support requests, and the long-term maintenance approach for customer websites.",
		},
		updated: "2026-12-11",
		sections: [
			{
				heading: { vi: "Nguyên tắc bảo hành", en: "Warranty principles" },
				paragraphs: {
					vi: [
						"MER bảo hành các hạng mục do MER triển khai theo phạm vi đã bàn giao và thỏa thuận của từng dự án. Mục tiêu của bảo hành là bảo đảm website vận hành đúng chức năng đã thống nhất và khách hàng được hỗ trợ khi phát sinh lỗi thuộc trách nhiệm của MER.",
						"Thời hạn và điều kiện bảo hành cụ thể được ghi nhận trong thỏa thuận hoặc hợp đồng của từng dự án, phù hợp với quy mô và tính chất của dự án đó.",
					],
					en: [
						"MER provides warranty coverage for items implemented by MER within the handed-over scope and each project's agreement. The purpose of the warranty is to ensure the website operates with the agreed functionality and that customers receive support when issues within MER's responsibility arise.",
						"The specific warranty period and conditions are recorded in each project's agreement or contract, appropriate to the scale and nature of that project.",
					],
				},
			},
			{
				heading: { vi: "Phạm vi được bảo hành", en: "What the warranty covers" },
				paragraphs: {
					vi: [
						"Trong phạm vi bảo hành, MER kiểm tra và khắc phục các lỗi phát sinh từ quá trình triển khai của MER, đồng thời hướng dẫn khách hàng sử dụng đúng các chức năng đã bàn giao.",
					],
					en: [
						"Within the warranty scope, MER investigates and fixes issues arising from MER's implementation work and guides customers in correctly using the handed-over features.",
					],
				},
				bullets: {
					vi: [
						"Lỗi chức năng so với phạm vi và mô tả đã thống nhất khi bàn giao.",
						"Lỗi hiển thị hoặc vận hành phát sinh từ mã nguồn, cấu hình do MER triển khai.",
						"Hỗ trợ kiểm tra khi website hoạt động không ổn định do nguyên nhân thuộc hệ thống MER quản lý.",
						"Hướng dẫn sử dụng và giải đáp thắc mắc về các chức năng đã bàn giao.",
					],
					en: [
						"Functional defects compared with the scope and descriptions agreed at handover.",
						"Display or operational issues arising from code or configuration implemented by MER.",
						"Investigation support when the website is unstable due to causes within systems managed by MER.",
						"Usage guidance and answers to questions about handed-over features.",
					],
				},
			},
			{
				heading: { vi: "Trường hợp ngoài phạm vi bảo hành", en: "Cases outside the warranty scope" },
				paragraphs: {
					vi: [
						"Một số trường hợp nằm ngoài phạm vi bảo hành và sẽ được MER tư vấn phương án xử lý riêng theo thỏa thuận. Việc phân loại dựa trên nguyên nhân thực tế của sự cố, được hai bên trao đổi minh bạch trước khi triển khai xử lý phát sinh.",
					],
					en: [
						"Some cases fall outside the warranty scope and MER will advise on a separate handling approach by agreement. Classification is based on the actual cause of the issue, discussed transparently between both sides before any additional work is carried out.",
					],
				},
				bullets: {
					vi: [
						"Yêu cầu thêm tính năng mới hoặc thay đổi phạm vi so với thỏa thuận ban đầu.",
						"Lỗi phát sinh do khách hàng hoặc bên thứ ba tự ý chỉnh sửa hệ thống ngoài hướng dẫn của MER.",
						"Sự cố từ dịch vụ, hạ tầng hoặc nội dung do khách hàng tự quản lý ngoài phạm vi MER phụ trách.",
						"Thiệt hại do việc sử dụng sai hướng dẫn, lộ thông tin đăng nhập hoặc nguyên nhân bất khả kháng.",
					],
					en: [
						"Requests for new features or scope changes compared with the original agreement.",
						"Issues caused by customers or third parties modifying the system on their own, outside MER's guidance.",
						"Incidents originating from services, infrastructure, or content managed by customers outside MER's scope of responsibility.",
						"Damage caused by misuse, disclosure of sign-in credentials, or force majeure events.",
					],
				},
			},
			{
				heading: { vi: "Cách gửi yêu cầu hỗ trợ", en: "How to request support" },
				paragraphs: {
					vi: [
						"Khách hàng gửi yêu cầu hỗ trợ qua email phuc.pham.dev@gmail.com hoặc biểu mẫu tại /lien-he, kèm mô tả hiện tượng, trang hoặc chức năng liên quan và hình ảnh minh họa nếu có. Thông tin càng rõ ràng, MER càng kiểm tra và xử lý chính xác.",
						"Với các vấn đề cần trao đổi sâu, hai bên có thể hẹn trao đổi trực tiếp, bao gồm gặp mặt tại Sài Gòn khi phù hợp. MER sẽ xác nhận đã tiếp nhận yêu cầu và cập nhật tình trạng xử lý cho khách hàng.",
					],
					en: [
						"Customers can send support requests by email to phuc.pham.dev@gmail.com or through the form at /lien-he, including a description of the issue, the related page or feature, and illustrative screenshots if available. The clearer the information, the more accurately MER can investigate and resolve it.",
						"For matters that need deeper discussion, both sides can arrange a direct conversation, including meeting in person in Saigon when appropriate. MER will confirm receipt of the request and keep customers updated on its progress.",
					],
				},
			},
			{
				heading: { vi: "Bảo trì dài hạn", en: "Long-term maintenance" },
				paragraphs: {
					vi: [
						"MER định hướng đồng hành bảo trì dài hạn cùng khách hàng: theo dõi vận hành, cập nhật nền tảng theo từng đợt phát triển, sao lưu dữ liệu định kỳ và tư vấn nâng cấp khi nhu cầu kinh doanh thay đổi. Vì frontend riêng theo Figma được xây trên backend CORE dùng chung, việc cập nhật và mở rộng tính năng không đòi hỏi xây lại toàn bộ website.",
						"Nội dung và điều kiện bảo trì cụ thể được thỏa thuận theo từng dự án, dựa trên quy mô website và mức độ hỗ trợ khách hàng mong muốn.",
					],
					en: [
						"MER aims to provide long-term maintenance alongside its customers: monitoring operations, updating the platform as it develops in stages, backing up data periodically, and advising on upgrades as business needs change. Because the dedicated Figma-based frontend is built on the shared CORE backend, updating and extending features does not require rebuilding the entire website.",
						"The specific maintenance content and conditions are agreed per project, based on the website's scale and the level of support the customer wants.",
					],
				},
			},
			{
				heading: { vi: "Cập nhật sản phẩm trong thời gian hỗ trợ", en: "Product updates during the support period" },
				paragraphs: {
					vi: [
						"MER là sản phẩm đang hoàn thiện và ra mắt theo đợt, vì vậy trong thời gian hỗ trợ, hệ thống có thể nhận các bản cập nhật nhằm sửa lỗi, tăng độ ổn định và bổ sung tính năng. MER ưu tiên các cập nhật không làm gián đoạn dữ liệu và quy trình vận hành của khách hàng, đồng thời trao đổi trước về những thay đổi ảnh hưởng đáng kể đến cách sử dụng.",
					],
					en: [
						"MER is a product being completed and released in stages, so during the support period the system may receive updates that fix issues, improve stability, and add features. MER prioritizes updates that do not disrupt customer data or operational workflows and discusses in advance any changes that significantly affect how the system is used.",
					],
				},
			},
		],
	},
	{
		slug: "thanh-toan-hoan-tien",
		name: { vi: "Thanh toán & hoàn tiền", en: "Payment & Refunds" },
		summary: {
			vi: "Nguyên tắc báo giá, thanh toán theo tiến độ và xử lý hoàn tiền công bằng theo thỏa thuận của từng dự án.",
			en: "Principles for quotation, milestone-based payment, and fair refund handling under each project's agreement.",
		},
		updated: "2026-12-11",
		sections: [
			{
				heading: { vi: "Báo giá và xác nhận phạm vi", en: "Quotation and scope confirmation" },
				paragraphs: {
					vi: [
						"Mỗi dự án MER được báo giá dựa trên phạm vi thực tế: loại hình website, gói tính năng theo ngành, mức độ tùy biến, thiết kế frontend theo Figma và nhu cầu vận hành, bảo trì. MER trao đổi rõ phạm vi, hạng mục bàn giao và điều kiện thanh toán trước khi khách hàng quyết định triển khai.",
						"Chi phí cụ thể chỉ được xác nhận trong báo giá hoặc thỏa thuận của từng dự án. Website giới thiệu không niêm yết mức phí cố định vì mỗi dự án có quy mô và yêu cầu khác nhau.",
					],
					en: [
						"Each MER project is quoted based on its actual scope: website type, industry feature pack, level of customization, Figma-based frontend design, and operational and maintenance needs. MER discusses the scope, handover items, and payment terms clearly before customers decide to proceed.",
						"Specific costs are confirmed only in each project's quotation or agreement. The website does not list fixed fees because every project differs in scale and requirements.",
					],
				},
			},
			{
				heading: { vi: "Thanh toán theo tiến độ", en: "Milestone-based payment" },
				paragraphs: {
					vi: [
						"MER áp dụng nguyên tắc thanh toán gắn với tiến độ và kết quả bàn giao của dự án. Các mốc thanh toán, phương thức thanh toán và điều kiện nghiệm thu từng giai đoạn được ghi nhận trong thỏa thuận hoặc hợp đồng để hai bên cùng theo dõi minh bạch.",
					],
					en: [
						"MER follows the principle that payment is tied to project progress and handover results. Payment milestones, payment methods, and acceptance conditions for each stage are recorded in the agreement or contract so both sides can track them transparently.",
					],
				},
				bullets: {
					vi: [
						"Khách hàng chỉ thanh toán cho các giai đoạn và hạng mục đã được xác nhận trong thỏa thuận.",
						"Hạng mục phát sinh ngoài phạm vi ban đầu chỉ triển khai sau khi hai bên thống nhất chi phí và tiến độ.",
						"Chi phí dịch vụ bên thứ ba do dự án sử dụng, nếu có, được trao đổi rõ trước khi phát sinh.",
					],
					en: [
						"Customers pay only for stages and items confirmed in the agreement.",
						"Items arising outside the original scope are implemented only after both sides agree on cost and timeline.",
						"Third-party service costs used by the project, if any, are discussed clearly before they are incurred.",
					],
				},
			},
			{
				heading: { vi: "Nguyên tắc hoàn tiền", en: "Refund principles" },
				paragraphs: {
					vi: [
						"MER xử lý hoàn tiền dựa trên nguyên tắc công bằng và khối lượng công việc thực tế đã thực hiện. Khi dự án dừng lại hoặc không thể tiếp tục, hai bên cùng rà soát tiến độ, hạng mục đã bàn giao và chi phí đã phát sinh để thống nhất phương án xử lý phần thanh toán liên quan.",
						"Điều kiện, phạm vi và cách thức hoàn tiền cụ thể được xác định theo thỏa thuận của từng dự án và tình trạng thực tế tại thời điểm xử lý, thay vì áp dụng một công thức cứng cho mọi trường hợp.",
					],
					en: [
						"MER handles refunds based on fairness and the actual amount of work completed. When a project stops or cannot continue, both sides review progress, handed-over items, and costs already incurred to agree on how to handle the related payments.",
						"The specific refund conditions, scope, and method are determined by each project's agreement and the actual situation at the time of handling, rather than by applying a rigid formula to every case.",
					],
				},
			},
			{
				heading: { vi: "Trường hợp được xem xét hoàn tiền", en: "Cases considered for refunds" },
				paragraphs: {
					vi: [
						"MER xem xét hoàn tiền trong các trường hợp hợp lý, trên cơ sở thỏa thuận đã ký và bằng chứng về tiến độ dự án. Mỗi trường hợp được trao đổi trực tiếp với khách hàng để đạt được phương án thống nhất.",
					],
					en: [
						"MER considers refunds in reasonable cases, based on the signed agreement and evidence of project progress. Each case is discussed directly with the customer to reach a mutually agreed solution.",
					],
				},
				bullets: {
					vi: [
						"Khách hàng đã thanh toán cho hạng mục chưa được triển khai và hai bên thống nhất dừng hạng mục đó.",
						"MER không thể thực hiện hạng mục đã cam kết và hai bên không thống nhất được phương án thay thế.",
						"Thanh toán bị trùng hoặc sai lệch so với thỏa thuận và được hai bên xác nhận.",
					],
					en: [
						"The customer has paid for an item that has not yet been implemented and both sides agree to stop that item.",
						"MER is unable to deliver a committed item and both sides cannot agree on an alternative approach.",
						"A payment was duplicated or differs from the agreement and is confirmed by both sides.",
					],
				},
			},
			{
				heading: { vi: "Trường hợp không hoàn tiền", en: "Cases where refunds do not apply" },
				paragraphs: {
					vi: [
						"Các hạng mục đã triển khai, nghiệm thu và bàn giao đúng thỏa thuận, cùng chi phí bên thứ ba đã phát sinh theo xác nhận của khách hàng, không thuộc phạm vi hoàn tiền. Khi khách hàng thay đổi nhu cầu sau khi hạng mục đã hoàn thành, MER sẽ tư vấn phương án điều chỉnh hoặc nâng cấp phù hợp thay vì hoàn lại chi phí của phần việc đã thực hiện.",
					],
					en: [
						"Items that have been implemented, accepted, and handed over in accordance with the agreement, together with third-party costs already incurred with the customer's confirmation, are not eligible for refunds. When customers change their needs after an item is completed, MER will advise on suitable adjustment or upgrade options instead of refunding the cost of work already performed.",
					],
				},
			},
			{
				heading: { vi: "Cách gửi yêu cầu và trao đổi", en: "How to submit a request and discuss" },
				paragraphs: {
					vi: [
						"Yêu cầu liên quan đến thanh toán hoặc hoàn tiền được gửi qua email phuc.pham.dev@gmail.com hoặc biểu mẫu tại /lien-he, kèm thông tin dự án và nội dung cần trao đổi. MER sẽ cùng khách hàng rà soát thỏa thuận, tiến độ và chứng từ liên quan để thống nhất phương án xử lý.",
						"Khi cần, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn để trao đổi và xác nhận phương án bằng văn bản.",
					],
					en: [
						"Requests related to payment or refunds can be sent by email to phuc.pham.dev@gmail.com or through the form at /lien-he, together with project information and the matters to be discussed. MER will review the agreement, progress, and related records with the customer to agree on a handling approach.",
						"When needed, both sides can arrange to meet in person in Saigon to discuss and confirm the approach in writing.",
					],
				},
			},
		],
	},
	{
		slug: "an-toan-sao-luu-du-lieu",
		name: { vi: "An toàn & sao lưu dữ liệu", en: "Data Safety & Backups" },
		summary: {
			vi: "Cách MER bảo vệ, sao lưu và hỗ trợ khôi phục, xuất dữ liệu, với nguyên tắc dữ liệu của khách hàng thuộc về khách hàng.",
			en: "How MER protects, backs up, and supports restoring and exporting data, based on the principle that customer data belongs to the customer.",
		},
		updated: "2026-12-11",
		sections: [
			{
				heading: { vi: "Nguyên tắc cốt lõi", en: "Core principles" },
				paragraphs: {
					vi: [
						"Dữ liệu của khách hàng thuộc về khách hàng. MER có trách nhiệm bảo vệ dữ liệu trong phạm vi hệ thống mình quản lý, sao lưu định kỳ và hỗ trợ khách hàng truy cập, xuất dữ liệu của mình theo thỏa thuận của dự án.",
						"An toàn dữ liệu là trách nhiệm chung: MER phụ trách nền tảng, cấu hình và quy trình sao lưu thuộc phạm vi quản lý; khách hàng phụ trách tài khoản quản trị, phân quyền nhân sự và tính chính xác của dữ liệu do mình nhập vào.",
					],
					en: [
						"Customer data belongs to the customer. MER is responsible for protecting data within the systems it manages, backing it up periodically, and supporting customers in accessing and exporting their data in accordance with the project agreement.",
						"Data safety is a shared responsibility: MER is responsible for the platform, configuration, and backup processes within its management scope; customers are responsible for administrator accounts, staff permissions, and the accuracy of data they enter.",
					],
				},
			},
			{
				heading: { vi: "Biện pháp bảo vệ dữ liệu", en: "Data protection measures" },
				paragraphs: {
					vi: [
						"MER xây dựng hệ thống với các rào kiểm tra dữ liệu đầu vào, phân quyền truy cập theo vai trò và ghi nhận hoạt động quản trị quan trọng, nhằm hạn chế thao tác sai và truy cập trái phép. Các biện pháp cụ thể được áp dụng phù hợp với quy mô và tính chất của từng dự án.",
					],
					en: [
						"MER builds its system with input validation, role-based access permissions, and logging of important administrative activity to limit incorrect operations and unauthorized access. Specific measures are applied appropriately to each project's scale and nature.",
					],
				},
				bullets: {
					vi: [
						"Phân quyền tài khoản quản trị theo vai trò và nhu cầu công việc.",
						"Kiểm tra, xác thực dữ liệu đầu vào để hạn chế dữ liệu sai lệch và hành vi tấn công phổ biến.",
						"Bảo vệ thông tin đăng nhập và thông tin nhạy cảm trong hệ thống theo nguyên tắc hạn chế tối đa việc lộ dữ liệu.",
						"Theo dõi hoạt động hệ thống để phát hiện dấu hiệu bất thường và phối hợp xử lý kịp thời.",
					],
					en: [
						"Administrator account permissions assigned by role and work needs.",
						"Input checking and validation to limit incorrect data and common attack behavior.",
						"Protection of sign-in credentials and sensitive information in the system, based on minimizing data exposure.",
						"System activity monitoring to detect signs of unusual behavior and coordinate timely handling.",
					],
				},
			},
			{
				heading: { vi: "Sao lưu định kỳ", en: "Periodic backups" },
				paragraphs: {
					vi: [
						"MER thực hiện sao lưu dữ liệu định kỳ đối với các hệ thống thuộc phạm vi quản lý, để có cơ sở khôi phục khi xảy ra sự cố. Cách thức sao lưu, phạm vi dữ liệu được sao lưu và thời gian lưu giữ bản sao lưu được xác định theo thỏa thuận và điều kiện vận hành của từng dự án.",
						"Khách hàng nên chủ động xuất và lưu giữ thêm các dữ liệu quan trọng của mình theo nhu cầu quản trị nội bộ. MER sẵn sàng hướng dẫn cách xuất dữ liệu trong phạm vi chức năng của hệ thống.",
					],
					en: [
						"MER backs up data periodically for systems within its management scope, providing a basis for recovery when incidents occur. The backup method, the scope of data backed up, and how long backups are retained are determined by each project's agreement and operating conditions.",
						"Customers are encouraged to proactively export and keep additional copies of their important data for internal management needs. MER is ready to guide customers on exporting data within the system's available features.",
					],
				},
			},
			{
				heading: { vi: "Khôi phục khi xảy ra sự cố", en: "Recovery when incidents occur" },
				paragraphs: {
					vi: [
						"Khi xảy ra sự cố ảnh hưởng đến dữ liệu hoặc vận hành, MER ưu tiên kiểm tra nguyên nhân, khôi phục hệ thống từ bản sao lưu phù hợp và thông báo cho khách hàng về tình trạng xử lý. Phạm vi dữ liệu khôi phục được phụ thuộc vào bản sao lưu khả dụng và tình trạng thực tế của sự cố.",
						"Sau sự cố, MER cùng khách hàng rà soát nguyên nhân và điều chỉnh cấu hình, quy trình hoặc phân quyền cần thiết để hạn chế tái diễn.",
					],
					en: [
						"When an incident affects data or operations, MER prioritizes investigating the cause, restoring the system from an appropriate backup, and informing customers about progress. The scope of data that can be recovered depends on the available backups and the actual circumstances of the incident.",
						"After an incident, MER reviews the cause with the customer and adjusts configuration, processes, or permissions as needed to reduce the risk of recurrence.",
					],
				},
			},
			{
				heading: { vi: "Xuất dữ liệu khi dừng sử dụng", en: "Exporting data when stopping use" },
				paragraphs: {
					vi: [
						"Khi khách hàng dừng sử dụng dịch vụ hoặc chuyển sang giải pháp khác, MER hỗ trợ xuất dữ liệu của khách hàng theo thỏa thuận của dự án, trong phạm vi dữ liệu và định dạng mà hệ thống hỗ trợ. Hai bên thống nhất thời điểm bàn giao dữ liệu và việc xử lý dữ liệu còn lại trên hệ thống sau khi bàn giao.",
						"MER không giữ dữ liệu của khách hàng làm điều kiện ràng buộc việc tiếp tục sử dụng dịch vụ. Việc xuất dữ liệu được thực hiện minh bạch, đúng phạm vi đã thỏa thuận.",
					],
					en: [
						"When customers stop using the service or move to another solution, MER supports exporting their data in accordance with the project agreement, within the data scope and formats the system supports. Both sides agree on the timing of data handover and how remaining data on the system will be handled afterward.",
						"MER does not hold customer data as a condition for continuing to use the service. Data export is carried out transparently and within the agreed scope.",
					],
				},
			},
			{
				heading: { vi: "Trách nhiệm của khách hàng và liên hệ", en: "Customer responsibilities and contact" },
				paragraphs: {
					vi: [
						"Khách hàng cần bảo mật tài khoản quản trị, chỉ cấp quyền cho nhân sự cần thiết, thu hồi quyền khi nhân sự thay đổi và thông báo ngay cho MER khi phát hiện dấu hiệu truy cập bất thường. Việc chia sẻ tài khoản dùng chung làm tăng rủi ro và hạn chế khả năng truy vết khi có sự cố.",
						"Mọi câu hỏi về an toàn và sao lưu dữ liệu, vui lòng gửi qua biểu mẫu tại /lien-he hoặc email phuc.pham.dev@gmail.com. Khi cần, hai bên có thể hẹn gặp trực tiếp tại Sài Gòn để trao đổi chi tiết về dự án.",
					],
					en: [
						"Customers should keep administrator accounts secure, grant access only to staff who need it, revoke access when staff change, and notify MER immediately upon detecting signs of unusual access. Sharing accounts increases risk and limits the ability to trace activity when incidents occur.",
						"For any questions about data safety and backups, please use the form at /lien-he or email phuc.pham.dev@gmail.com. When needed, both sides can arrange to meet in person in Saigon to discuss the project in detail.",
					],
				},
			},
		],
	},
	{
		slug: "trien-khai-ban-giao",
		name: { vi: "Triển khai & bàn giao website", en: "Website Implementation & Handover" },
		summary: {
			vi: "Quy trình MER tư vấn, triển khai frontend Figma riêng trên backend CORE, nghiệm thu, bàn giao và đồng hành vận hành sau bàn giao.",
			en: "How MER advises, implements a dedicated Figma frontend on the CORE backend, and handles acceptance, handover, and post-handover operations support.",
		},
		updated: "2026-12-11",
		sections: [
			{
				heading: { vi: "Tư vấn và xác định phạm vi", en: "Consultation and scope definition" },
				paragraphs: {
					vi: [
						"Quá trình bắt đầu bằng việc trao đổi nhu cầu qua biểu mẫu tại /lien-he, email phuc.pham.dev@gmail.com hoặc gặp trực tiếp tại Sài Gòn. MER tìm hiểu loại hình dự án, mục tiêu kinh doanh, tính năng cần thiết và định hướng thiết kế để đề xuất gói giải pháp phù hợp trên nền tảng MER.",
						"Phạm vi triển khai, hạng mục bàn giao, tiến độ dự kiến và chi phí được xác nhận trong thỏa thuận hoặc hợp đồng trước khi bắt đầu. MER trao đổi rõ tính năng nào đã sẵn sàng, tính năng nào đang phát triển theo đợt để khách hàng nắm đúng kỳ vọng.",
					],
					en: [
						"The process begins with discussing needs through the form at /lien-he, by email at phuc.pham.dev@gmail.com, or in person in Saigon. MER learns about the project type, business goals, required features, and design direction to propose a suitable solution package on the MER platform.",
						"The implementation scope, handover items, expected timeline, and costs are confirmed in an agreement or contract before work begins. MER discusses clearly which features are ready and which are being developed in stages so customers have accurate expectations.",
					],
				},
			},
			{
				heading: { vi: "Frontend riêng theo Figma, backend CORE dùng chung", en: "Dedicated Figma frontend, shared CORE backend" },
				paragraphs: {
					vi: [
						"Mỗi website khách hàng có giao diện frontend riêng theo thiết kế Figma của khách hàng, thể hiện đúng thương hiệu và trải nghiệm mong muốn. Phần quản trị và nghiệp vụ phía sau sử dụng backend CORE bắt buộc cùng các gói tính năng theo ngành của MER, giúp website có hệ thống quản trị chuyên nghiệp mà không phải xây lại từ đầu.",
						"Cách làm này giúp dự án triển khai tập trung vào nhu cầu riêng của khách hàng, đồng thời vẫn thừa hưởng các cập nhật, sửa lỗi và tính năng mới của nền tảng trong quá trình MER hoàn thiện và ra mắt theo đợt.",
					],
					en: [
						"Each customer website has a dedicated frontend based on the customer's Figma design, reflecting the brand and desired experience. The admin and business logic behind it use MER's mandatory CORE backend together with industry feature packs, giving the website a professional admin system without rebuilding it from scratch.",
						"This approach keeps implementation focused on the customer's specific needs while still benefiting from platform updates, fixes, and new features as MER is completed and released in stages.",
					],
				},
			},
			{
				heading: { vi: "Quy trình triển khai", en: "Implementation process" },
				paragraphs: {
					vi: [
						"MER triển khai theo các bước rõ ràng, có trao đổi và xác nhận với khách hàng ở những mốc quan trọng. Tiến độ thực tế phụ thuộc vào phạm vi dự án, mức độ sẵn sàng của nội dung, thiết kế và phản hồi từ phía khách hàng.",
					],
					en: [
						"MER implements projects through clear steps, with discussion and customer confirmation at important milestones. Actual progress depends on the project scope, the readiness of content and design, and feedback from the customer.",
					],
				},
				bullets: {
					vi: [
						"Thống nhất phạm vi, thiết kế Figma và dữ liệu, nội dung ban đầu cần chuẩn bị.",
						"Cấu hình nền tảng, gói tính năng theo ngành và các tùy biến thuộc phạm vi dự án.",
						"Xây dựng frontend riêng, kết nối dữ liệu thật từ hệ thống và kiểm tra chức năng.",
						"Khách hàng xem, góp ý và xác nhận các hạng mục theo từng mốc đã thỏa thuận.",
						"Hoàn thiện, kiểm tra tổng thể và chuẩn bị bàn giao, đưa website vào vận hành.",
					],
					en: [
						"Agree on the scope, Figma design, and the initial data and content to be prepared.",
						"Configure the platform, industry feature pack, and customizations within the project scope.",
						"Build the dedicated frontend, connect it to real data from the system, and test functionality.",
						"The customer reviews, provides feedback, and confirms items at each agreed milestone.",
						"Finalize, run overall checks, and prepare for handover and go-live.",
					],
				},
			},
			{
				heading: { vi: "Nghiệm thu và bàn giao", en: "Acceptance and handover" },
				paragraphs: {
					vi: [
						"Khi hoàn thành, hai bên cùng kiểm tra các hạng mục theo phạm vi đã thỏa thuận, ghi nhận các điểm cần chỉnh sửa thuộc phạm vi dự án và xác nhận bàn giao. MER hướng dẫn khách hàng sử dụng hệ thống quản trị, phân quyền tài khoản và các thao tác vận hành cơ bản.",
						"Nội dung bàn giao cụ thể, bao gồm tài khoản quản trị, tài liệu hướng dẫn và dữ liệu ban đầu, được xác nhận trong thỏa thuận của từng dự án. Dữ liệu và nội dung của khách hàng thuộc về khách hàng ngay từ khi đưa vào hệ thống.",
					],
					en: [
						"Upon completion, both sides review the items against the agreed scope, record any adjustments needed within the project scope, and confirm handover. MER guides customers in using the admin system, assigning account permissions, and performing basic operational tasks.",
						"The specific handover contents, including administrator accounts, guidance materials, and initial data, are confirmed in each project's agreement. Customer data and content belong to the customer from the moment they are entered into the system.",
					],
				},
			},
			{
				heading: { vi: "Thay đổi phạm vi trong quá trình triển khai", en: "Scope changes during implementation" },
				paragraphs: {
					vi: [
						"Nhu cầu mới phát sinh trong quá trình triển khai được MER ghi nhận, đánh giá ảnh hưởng đến tiến độ và chi phí, rồi trao đổi để hai bên thống nhất trước khi thực hiện. Cách làm này giúp dự án minh bạch và tránh phát sinh ngoài kiểm soát cho cả hai phía.",
						"Các tính năng thuộc lộ trình phát triển theo đợt của MER sẽ được thông tin rõ trạng thái; khách hàng có thể lựa chọn triển khai ngay phần đã sẵn sàng và bổ sung tính năng mới khi nền tảng ra mắt các đợt tiếp theo.",
					],
					en: [
						"New needs arising during implementation are recorded by MER, assessed for their impact on timeline and cost, and discussed so both sides can agree before work proceeds. This keeps the project transparent and avoids uncontrolled additions for both parties.",
						"Features on MER's staged development roadmap are communicated with a clear status; customers can choose to implement what is ready now and add new features as the platform releases further stages.",
					],
				},
			},
			{
				heading: { vi: "Sau bàn giao: bảo trì và đồng hành dài hạn", en: "After handover: maintenance and long-term partnership" },
				paragraphs: {
					vi: [
						"Sau bàn giao, MER tiếp tục hỗ trợ kỹ thuật, bảo hành theo thỏa thuận và định hướng bảo trì dài hạn: theo dõi vận hành, sao lưu dữ liệu định kỳ, cập nhật nền tảng và tư vấn nâng cấp khi nhu cầu thay đổi. Khách hàng liên hệ qua email phuc.pham.dev@gmail.com hoặc biểu mẫu tại /lien-he, và có thể hẹn gặp trực tiếp tại Sài Gòn khi cần trao đổi sâu.",
						"Nếu khách hàng dừng sử dụng, MER hỗ trợ xuất dữ liệu theo thỏa thuận để khách hàng tiếp tục quản lý dữ liệu của mình một cách chủ động.",
					],
					en: [
						"After handover, MER continues to provide technical support and warranty coverage as agreed, with a long-term maintenance approach: monitoring operations, backing up data periodically, updating the platform, and advising on upgrades as needs change. Customers can contact MER by email at phuc.pham.dev@gmail.com or through the form at /lien-he, and can arrange to meet in person in Saigon when a deeper discussion is needed.",
						"If customers stop using the service, MER supports exporting their data as agreed so they can continue managing it independently.",
					],
				},
			},
		],
	},
];
