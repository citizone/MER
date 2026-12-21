// Hướng dẫn sử dụng MER Platform, song ngữ vi/en. Nội dung viết theo
// tính năng module thật; mỗi bài gồm mục tiêu, các bước và lưu ý.

export interface GuideCategory {
	slug: string;
	name: { vi: string; en: string };
	description: { vi: string; en: string };
}

export interface Guide {
	slug: string;
	categorySlug: string;
	title: { vi: string; en: string };
	excerpt: { vi: string; en: string };
	minutes: number;
	goal: { vi: string; en: string };
	steps: { vi: string[]; en: string[] };
	notes: { vi: string[]; en: string[] };
	related: string[];
}

export const GUIDE_CATEGORIES: GuideCategory[] = [
	{
		slug: "bat-dau",
		name: { vi: "Bắt đầu", en: "Getting started" },
		description: {
			vi: "Đăng nhập, làm quen giao diện admin và các thao tác nền tảng để bắt đầu sử dụng MER Platform.",
			en: "Sign in, get familiar with the admin interface, and learn the core actions to start using MER Platform.",
		},
	},
	{
		slug: "ban-hang-pos",
		name: { vi: "Bán hàng & POS", en: "Sales & POS" },
		description: {
			vi: "Bán hàng tại quầy, xử lý đơn hàng và in hóa đơn cho khách ngay tại điểm bán.",
			en: "Sell at the counter, process orders, and print receipts for customers at the point of sale.",
		},
	},
	{
		slug: "kho-san-pham",
		name: { vi: "Kho & sản phẩm", en: "Inventory & products" },
		description: {
			vi: "Tạo sản phẩm, quản lý mã vạch và biến thể, nhập kho, kiểm kho và chuyển kho giữa các chi nhánh.",
			en: "Create products, manage barcodes and variants, receive stock, run stocktakes, and transfer inventory between branches.",
		},
	},
	{
		slug: "khach-hang-crm",
		name: { vi: "Khách hàng & CRM", en: "Customers & CRM" },
		description: {
			vi: "Khuyến mãi, tích điểm thành viên, đặt lịch dịch vụ và nhắc hẹn để chăm sóc khách hàng tốt hơn.",
			en: "Promotions, loyalty points, service bookings, and appointment reminders to take better care of customers.",
		},
	},
	{
		slug: "thanh-toan",
		name: { vi: "Thanh toán", en: "Payments" },
		description: {
			vi: "Nhận thanh toán bằng mã QR ngân hàng và ví điện tử, đồng thời đối soát giao dịch với đơn hàng.",
			en: "Accept payments by bank QR code and e-wallet, and reconcile transactions against orders.",
		},
	},
	{
		slug: "bao-cao",
		name: { vi: "Báo cáo", en: "Reports" },
		description: {
			vi: "Theo dõi doanh thu, lợi nhuận và hiệu quả kinh doanh theo thời gian, chi nhánh và đơn hàng.",
			en: "Track revenue, profit, and business performance by period, branch, and order.",
		},
	},
	{
		slug: "website-noi-dung",
		name: { vi: "Website & nội dung", en: "Website & content" },
		description: {
			vi: "Bật hoặc tắt module theo từng website, đăng bài viết và tối ưu SEO cho nội dung hiển thị ra ngoài.",
			en: "Enable or disable modules per website, publish articles, and optimize SEO for public-facing content.",
		},
	},
	{
		slug: "tai-khoan-phan-quyen",
		name: { vi: "Tài khoản & phân quyền", en: "Accounts & permissions" },
		description: {
			vi: "Thêm chi nhánh, phân quyền nhân viên theo vai trò và sao lưu hoặc xuất dữ liệu khi cần.",
			en: "Add branches, assign staff permissions by role, and back up or export data when needed.",
		},
	},
];

export const GUIDES: Guide[] = [
	{
		slug: "dang-nhap-admin-va-doi-ngon-ngu",
		categorySlug: "bat-dau",
		title: {
			vi: "Đăng nhập admin và đổi ngôn ngữ Việt / Anh",
			en: "Sign in to the admin and switch between Vietnamese and English",
		},
		excerpt: {
			vi: "Đăng nhập vào trang quản trị MER, làm quen menu module và chuyển ngôn ngữ hiển thị giữa tiếng Việt và English ngay trong phiên làm việc.",
			en: "Sign in to the MER admin, get familiar with the module menu, and switch the display language between Vietnamese and English within your session.",
		},
		minutes: 4,
		goal: {
			vi: "Vào được trang quản trị bằng tài khoản được cấp và đổi ngôn ngữ giao diện theo nhu cầu của từng nhân viên.",
			en: "Access the admin with your issued account and change the interface language to suit each staff member.",
		},
		steps: {
			vi: [
				"Mở địa chỉ trang quản trị của cửa hàng hoặc doanh nghiệp, nhập email và mật khẩu của tài khoản được cấp rồi đăng nhập.",
				"Nếu tài khoản đã tự bật xác thực hai lớp, nhập mã xác thực từ ứng dụng trên điện thoại để hoàn tất đăng nhập.",
				"Sau khi vào admin, xem Dashboard tổng quan để nắm nhanh số liệu bán hàng, đơn hàng và các cảnh báo cần xử lý trong ngày.",
				"Quan sát menu bên trái: mỗi module nghiệp vụ là một menu lớn, mở ra sẽ thấy Dashboard, danh sách và các chức năng con của module đó.",
				"Để đổi ngôn ngữ, dùng bộ chọn ngôn ngữ trên thanh công cụ của admin và chọn Tiếng Việt hoặc English.",
				"Kiểm tra lại menu và nhãn trên màn hình: toàn bộ chữ hiển thị chuyển sang ngôn ngữ đã chọn ngay trong phiên, không cần đăng nhập lại.",
				"Khi kết thúc ca làm việc, đăng xuất khỏi admin để bảo vệ tài khoản, nhất là trên máy dùng chung tại quầy.",
			],
			en: [
				"Open your store or company admin address, enter the email and password of your issued account, and sign in.",
				"If your account has two-factor authentication enabled, enter the code from your phone app to finish signing in.",
				"Once inside the admin, review the overview Dashboard for a quick view of sales figures, orders, and alerts that need attention today.",
				"Look at the left menu: each business module is a top-level menu that expands to its Dashboard, lists, and sub-features.",
				"To change the language, use the language selector in the admin toolbar and choose Vietnamese or English.",
				"Check the menu and on-screen labels: all display text switches to the selected language within the session, with no need to sign in again.",
				"At the end of your shift, sign out of the admin to protect your account, especially on shared counter computers.",
			],
		},
		notes: {
			vi: [
				"MER chỉ hiển thị hai ngôn ngữ tiếng Việt và English; dữ liệu bạn tự nhập như tên sản phẩm hay tên khách hàng vẫn giữ nguyên như lúc nhập.",
				"Không dùng chung một tài khoản cho nhiều nhân viên vì lịch sử thao tác và phân quyền được ghi theo từng tài khoản.",
				"Nếu quên mật khẩu hoặc bị khóa tài khoản, liên hệ quản trị viên của doanh nghiệp để được cấp lại quyền truy cập.",
			],
			en: [
				"MER displays only Vietnamese and English; data you enter yourself, such as product or customer names, stays exactly as entered.",
				"Do not share one account among several staff members, because activity history and permissions are recorded per account.",
				"If you forget your password or your account is locked, contact your company administrator to restore access.",
			],
		},
		related: ["tim-kiem-khong-dau", "them-chi-nhanh-va-phan-quyen-nhan-vien"],
	},
	{
		slug: "tim-kiem-khong-dau",
		categorySlug: "bat-dau",
		title: {
			vi: "Tìm kiếm không dấu trong toàn bộ admin",
			en: "Search without diacritics across the admin",
		},
		excerpt: {
			vi: "Gõ không dấu, thừa khoảng trắng hay khác hoa thường vẫn tìm đúng sản phẩm, khách hàng và đơn hàng trong MER.",
			en: "Typing without diacritics, with extra spaces, or in any letter case still finds the right products, customers, and orders in MER.",
		},
		minutes: 3,
		goal: {
			vi: "Tìm nhanh bất kỳ bản ghi nào trong admin mà không cần gõ đúng dấu tiếng Việt.",
			en: "Quickly find any record in the admin without having to type Vietnamese diacritics correctly.",
		},
		steps: {
			vi: [
				"Mở module chứa dữ liệu cần tìm, ví dụ danh sách sản phẩm, khách hàng hoặc đơn hàng.",
				"Gõ từ khóa vào ô tìm kiếm của danh sách, có thể gõ không dấu như dien thoai thay vì Điện thoại.",
				"Không cần lo hoa thường hay khoảng trắng thừa: hệ thống tự chuẩn hóa từ khóa trước khi đối chiếu.",
				"Danh sách tự lọc ngay khi bạn gõ, hiển thị các bản ghi khớp với từ khóa ở tên, mã hoặc thông tin liên quan.",
				"Kết hợp thêm bộ lọc theo chi nhánh, trạng thái hoặc khoảng thời gian để thu hẹp kết quả khi dữ liệu nhiều.",
				"Nhấn vào một dòng trong kết quả để mở trang chi tiết và xem hoặc sửa thông tin của bản ghi đó.",
				"Xóa từ khóa và bộ lọc để quay lại danh sách đầy đủ, sắp xếp mới nhất lên đầu như mặc định.",
			],
			en: [
				"Open the module that holds the data you need, such as the product, customer, or order list.",
				"Type your keyword into the list search box; you can type without diacritics, for example dien thoai instead of Điện thoại.",
				"Do not worry about letter case or extra spaces: the system normalizes your keyword before matching.",
				"The list filters as you type, showing records that match the keyword in their name, code, or related details.",
				"Combine filters by branch, status, or date range to narrow results when there is a lot of data.",
				"Click a row in the results to open its detail page and view or edit that record.",
				"Clear the keyword and filters to return to the full list, sorted newest first by default.",
			],
		},
		notes: {
			vi: [
				"Tìm kiếm không dấu áp dụng cho cả tên có dấu và tên không dấu, nên kết quả vẫn chính xác bất kể cách gõ.",
				"Khi tìm theo mã sản phẩm, mã đơn hoặc số điện thoại, hãy gõ đúng dãy ký tự để ra kết quả nhanh nhất.",
			],
			en: [
				"Diacritic-insensitive search matches names with or without accents, so results stay accurate however you type.",
				"When searching by product code, order code, or phone number, type the exact character sequence for the fastest results.",
			],
		},
		related: ["dang-nhap-admin-va-doi-ngon-ngu", "tao-san-pham-ma-vach-bien-the"],
	},
	{
		slug: "ban-hang-tai-quay-pos-in-hoa-don",
		categorySlug: "ban-hang-pos",
		title: {
			vi: "Bán hàng tại quầy POS và in hóa đơn",
			en: "Sell at the POS counter and print receipts",
		},
		excerpt: {
			vi: "Tạo đơn bán tại quầy, quét mã vạch hoặc tìm sản phẩm, nhận tiền, trừ kho tự động và in hóa đơn cho khách.",
			en: "Create a counter sale, scan barcodes or search for products, take payment, deduct stock automatically, and print the customer receipt.",
		},
		minutes: 6,
		goal: {
			vi: "Hoàn thành một đơn bán tại quầy từ lúc chọn hàng đến lúc in hóa đơn và ghi nhận doanh thu.",
			en: "Complete a counter sale from selecting items to printing the receipt and recording the revenue.",
		},
		steps: {
			vi: [
				"Mở module bán hàng và vào màn hình POS của chi nhánh đang đứng quầy.",
				"Quét mã vạch sản phẩm bằng máy quét, hoặc gõ tên không dấu vào ô tìm kiếm để thêm hàng vào đơn.",
				"Điều chỉnh số lượng từng dòng hàng, chọn đúng biến thể như màu sắc hoặc kích thước nếu sản phẩm có nhiều lựa chọn.",
				"Gắn khách hàng vào đơn bằng cách tìm theo tên hoặc số điện thoại, hoặc để khách lẻ nếu khách không cung cấp thông tin.",
				"Áp dụng khuyến mãi đang chạy hoặc điểm tích lũy của khách nếu đủ điều kiện, kiểm tra lại tổng tiền và tiền giảm.",
				"Chọn hình thức thanh toán như tiền mặt, chuyển khoản QR hoặc ví điện tử, nhập số tiền khách đưa để hệ thống tính tiền thừa.",
				"Xác nhận hoàn tất đơn: hệ thống ghi nhận doanh thu, trừ tồn kho tại chi nhánh và lưu lịch sử giao dịch.",
				"In hóa đơn cho khách từ màn hình hoàn tất đơn, hoặc gửi hóa đơn điện tử nếu khách muốn nhận qua kênh trực tuyến.",
			],
			en: [
				"Open the sales module and go to the POS screen for the branch where you are working.",
				"Scan product barcodes with the scanner, or type a name without diacritics into search to add items to the order.",
				"Adjust the quantity on each line and pick the right variant, such as color or size, when a product has options.",
				"Attach a customer to the order by searching by name or phone number, or leave it as a walk-in sale if the customer shares no details.",
				"Apply any running promotion or the customer's loyalty points if eligible, then recheck the total and discount.",
				"Choose a payment method such as cash, QR transfer, or e-wallet, and enter the amount tendered so the system calculates change.",
				"Confirm and complete the order: the system records revenue, deducts stock at the branch, and saves the transaction history.",
				"Print the receipt from the completion screen, or send an electronic receipt if the customer prefers a digital copy.",
			],
		},
		notes: {
			vi: [
				"Nếu sản phẩm hết hàng tại chi nhánh, hệ thống cảnh báo để bạn kiểm tra tồn ở chi nhánh khác hoặc tạo đơn đặt trước cho khách.",
				"Hóa đơn in lại được từ chi tiết đơn hàng trong danh sách đơn, phục vụ trường hợp khách làm mất hóa đơn giấy.",
				"Cuối ca, đối chiếu tiền mặt trong két với báo cáo bán hàng theo ca để phát hiện chênh lệch sớm.",
			],
			en: [
				"If an item is out of stock at your branch, the system warns you so you can check stock at another branch or create a pre-order for the customer.",
				"Receipts can be reprinted from the order detail in the order list, in case a customer loses the paper copy.",
				"At the end of a shift, reconcile the cash drawer against the shift sales report to catch differences early.",
			],
		},
		related: ["thanh-toan-qr-vi-dien-tu-va-doi-soat", "khuyen-mai-va-tich-diem-thanh-vien"],
	},
	{
		slug: "tao-san-pham-ma-vach-bien-the",
		categorySlug: "kho-san-pham",
		title: {
			vi: "Tạo sản phẩm với mã vạch và biến thể",
			en: "Create a product with barcodes and variants",
		},
		excerpt: {
			vi: "Thêm sản phẩm mới kèm danh mục, giá bán, mã vạch và các biến thể như màu sắc, kích thước để bán hàng và quản lý kho chính xác.",
			en: "Add a new product with category, selling price, barcode, and variants such as color and size for accurate selling and stock control.",
		},
		minutes: 7,
		goal: {
			vi: "Có một sản phẩm hoàn chỉnh trong hệ thống, quét được mã vạch tại POS và theo dõi tồn kho theo từng biến thể.",
			en: "Have a complete product in the system that scans at the POS and tracks stock per variant.",
		},
		steps: {
			vi: [
				"Mở module sản phẩm, vào danh sách sản phẩm và chọn thêm mới để mở trang chi tiết tạo sản phẩm.",
				"Nhập tên sản phẩm, chọn danh mục và thương hiệu nếu có, viết mô tả ngắn giúp nhân viên và khách dễ nhận diện.",
				"Đặt giá bán và giá vốn, chọn đơn vị tính phù hợp như cái, hộp hoặc kilogram tùy mặt hàng.",
				"Nhập mã vạch in trên bao bì, hoặc để hệ thống tự sinh mã nếu sản phẩm chưa có mã vạch sẵn.",
				"Nếu sản phẩm có nhiều lựa chọn, khai báo thuộc tính như màu sắc và kích thước để hệ thống tạo các biến thể tương ứng.",
				"Với từng biến thể, kiểm tra mã hàng, mã vạch riêng và giá bán riêng nếu các biến thể chênh lệch giá.",
				"Nhập tồn kho ban đầu cho từng chi nhánh hoặc kho, đồng thời đặt mức tồn tối thiểu để nhận cảnh báo sắp hết hàng.",
				"Lưu sản phẩm, quay lại danh sách và tìm thử bằng tên không dấu hoặc quét mã vạch để chắc chắn bán được tại POS.",
			],
			en: [
				"Open the products module, go to the product list, and choose add new to open the product creation detail page.",
				"Enter the product name, pick a category and brand if applicable, and write a short description so staff and customers can recognize it.",
				"Set the selling price and cost price, and choose a suitable unit such as piece, box, or kilogram depending on the item.",
				"Enter the barcode printed on the packaging, or let the system generate one if the product has no barcode yet.",
				"If the product has options, define attributes such as color and size so the system creates the corresponding variants.",
				"For each variant, check its SKU, its own barcode, and its own price if variants differ in price.",
				"Enter opening stock for each branch or warehouse, and set a minimum stock level to get low-stock alerts.",
				"Save the product, return to the list, and test it by searching the name without diacritics or scanning the barcode to confirm it sells at the POS.",
			],
		},
		notes: {
			vi: [
				"Mỗi biến thể nên có mã vạch riêng để quét tại quầy ra đúng màu sắc, kích thước và trừ đúng tồn kho.",
				"Đặt tên sản phẩm nhất quán theo một quy ước chung giúp tìm kiếm và báo cáo theo danh mục rõ ràng hơn.",
				"Khi ngừng kinh doanh một mặt hàng, hãy ẩn hoặc ngừng bán thay vì xóa để giữ lịch sử đơn hàng và báo cáo cũ.",
			],
			en: [
				"Each variant should have its own barcode so scanning at the counter picks the right color and size and deducts the right stock.",
				"Naming products consistently under one convention makes search and category reports much clearer.",
				"When you stop selling an item, hide or deactivate it instead of deleting it, to preserve order history and past reports.",
			],
		},
		related: ["nhap-kho-va-kiem-kho", "ban-hang-tai-quay-pos-in-hoa-don"],
	},
	{
		slug: "nhap-kho-va-kiem-kho",
		categorySlug: "kho-san-pham",
		title: {
			vi: "Nhập kho và kiểm kho định kỳ",
			en: "Receive stock and run periodic stocktakes",
		},
		excerpt: {
			vi: "Tạo phiếu nhập kho từ nhà cung cấp, cập nhật tồn và giá vốn, rồi kiểm kho để đối chiếu số liệu hệ thống với thực tế.",
			en: "Create a stock receipt from a supplier, update inventory and cost prices, then run a stocktake to compare system figures with reality.",
		},
		minutes: 8,
		goal: {
			vi: "Tồn kho trong hệ thống khớp với hàng thực tế trong kho, giá vốn được cập nhật theo từng lần nhập.",
			en: "System inventory matches the physical stock in the warehouse, with cost prices updated on every receipt.",
		},
		steps: {
			vi: [
				"Mở module kho, vào danh sách phiếu nhập và tạo phiếu nhập mới cho chi nhánh hoặc kho nhận hàng.",
				"Chọn nhà cung cấp, thêm từng sản phẩm vào phiếu bằng cách tìm tên không dấu hoặc quét mã vạch trên thùng hàng.",
				"Nhập số lượng thực nhận và giá nhập của từng dòng, đối chiếu với hóa đơn hoặc phiếu giao hàng của nhà cung cấp.",
				"Kiểm tra tổng tiền phiếu nhập, ghi chú chênh lệch nếu hàng giao thiếu, thừa hoặc hư hỏng.",
				"Xác nhận phiếu nhập để hệ thống cộng tồn kho, cập nhật giá vốn và ghi nhận công nợ nhà cung cấp nếu mua chịu.",
				"Khi đến kỳ kiểm kho, tạo phiếu kiểm kho cho kho hoặc danh mục cần đếm và in danh sách để nhân viên đếm thực tế.",
				"Nhập số lượng đếm được của từng sản phẩm, hệ thống tự tính chênh lệch thừa thiếu so với tồn trên sổ.",
				"Xem lại các dòng chênh lệch, xác nhận điều chỉnh để tồn kho khớp thực tế và lưu lại lịch sử kiểm kho.",
			],
			en: [
				"Open the inventory module, go to the stock receipt list, and create a new receipt for the receiving branch or warehouse.",
				"Select the supplier and add each product to the receipt by searching the name without diacritics or scanning barcodes on the cartons.",
				"Enter the actual received quantity and purchase price for each line, checking against the supplier invoice or delivery note.",
				"Review the receipt total and note any discrepancy if goods arrive short, over, or damaged.",
				"Confirm the receipt so the system adds stock, updates cost prices, and records supplier payable if bought on credit.",
				"When a stocktake is due, create a stocktake sheet for the warehouse or category to count and print the list for staff to count physically.",
				"Enter the counted quantity for each product; the system calculates over or short differences against book stock.",
				"Review the differing lines and confirm the adjustment so inventory matches reality, keeping the stocktake history on record.",
			],
		},
		notes: {
			vi: [
				"Chỉ xác nhận phiếu nhập khi đã đếm đủ hàng thực tế, tránh nhập theo hóa đơn rồi phải điều chỉnh nhiều lần.",
				"Nên kiểm kho vào thời điểm ít giao dịch như đầu ngày hoặc cuối ngày để số liệu đếm không bị lệch do bán hàng phát sinh.",
				"Chênh lệch kiểm kho lớn và lặp lại ở cùng mặt hàng thường là dấu hiệu thất thoát hoặc nhập sai mã, cần kiểm tra nguyên nhân.",
			],
			en: [
				"Confirm a receipt only after physically counting the goods, instead of entering from the invoice and adjusting repeatedly.",
				"Run stocktakes at quiet times such as start or end of day so counts are not skewed by ongoing sales.",
				"Large, repeated stocktake differences on the same item often signal shrinkage or wrong-code entries and deserve investigation.",
			],
		},
		related: ["tao-san-pham-ma-vach-bien-the", "chuyen-kho-giua-chi-nhanh"],
	},
	{
		slug: "chuyen-kho-giua-chi-nhanh",
		categorySlug: "kho-san-pham",
		title: {
			vi: "Chuyển kho giữa các chi nhánh",
			en: "Transfer stock between branches",
		},
		excerpt: {
			vi: "Điều chuyển hàng từ chi nhánh thừa sang chi nhánh thiếu, theo dõi trạng thái vận chuyển và xác nhận khi hàng đến nơi.",
			en: "Move goods from a branch with surplus to one running low, track the shipment status, and confirm arrival.",
		},
		minutes: 6,
		goal: {
			vi: "Hàng được chuyển đúng chi nhánh, đúng số lượng và tồn kho hai đầu luôn khớp với thực tế.",
			en: "Goods move to the right branch in the right quantity, with stock at both ends always matching reality.",
		},
		steps: {
			vi: [
				"Kiểm tra tồn kho theo chi nhánh trong module kho để xác định nơi thừa hàng và nơi đang cần bổ sung.",
				"Tạo phiếu chuyển kho mới, chọn chi nhánh hoặc kho gửi và chi nhánh hoặc kho nhận.",
				"Thêm sản phẩm và biến thể cần chuyển, nhập số lượng chuyển không vượt quá tồn khả dụng ở nơi gửi.",
				"Ghi chú lý do chuyển và thời gian dự kiến hàng đến để chi nhánh nhận chủ động sắp xếp nhân sự nhận hàng.",
				"Xác nhận xuất chuyển: hệ thống trừ tồn ở nơi gửi và ghi nhận lượng hàng đang trên đường vận chuyển.",
				"In phiếu chuyển kho kèm theo hàng để nhân viên vận chuyển và chi nhánh nhận đối chiếu khi giao nhận.",
				"Khi hàng đến, chi nhánh nhận mở phiếu chuyển, đếm thực tế và xác nhận nhận đủ hoặc ghi nhận thiếu, hư hỏng nếu có.",
				"Sau khi xác nhận nhận, hệ thống cộng tồn vào chi nhánh nhận và đóng phiếu chuyển để tra cứu về sau.",
			],
			en: [
				"Check stock by branch in the inventory module to identify where goods are surplus and where they are needed.",
				"Create a new transfer note and select the sending branch or warehouse and the receiving branch or warehouse.",
				"Add the products and variants to move, entering quantities no greater than available stock at the sending location.",
				"Note the reason for the transfer and the expected arrival time so the receiving branch can plan staff to receive it.",
				"Confirm the outbound transfer: the system deducts stock at the sender and records the quantity as in transit.",
				"Print the transfer note to travel with the goods so couriers and the receiving branch can check items on handover.",
				"When goods arrive, the receiving branch opens the transfer, counts physically, and confirms full receipt or records shortages and damage.",
				"After receipt is confirmed, the system adds stock to the receiving branch and closes the transfer for later reference.",
			],
		},
		notes: {
			vi: [
				"Hàng đang chuyển chưa tính vào tồn bán được của cả hai chi nhánh, tránh bán trùng khi hàng chưa đến nơi.",
				"Nếu số lượng nhận thực tế khác phiếu chuyển, ghi nhận chênh lệch ngay lúc nhận để xử lý với bên vận chuyển.",
			],
			en: [
				"In-transit goods do not count as sellable stock at either branch, preventing double-selling before arrival.",
				"If the received quantity differs from the transfer note, record the discrepancy at receipt so it can be resolved with the carrier.",
			],
		},
		related: ["nhap-kho-va-kiem-kho", "them-chi-nhanh-va-phan-quyen-nhan-vien"],
	},
	{
		slug: "khuyen-mai-va-tich-diem-thanh-vien",
		categorySlug: "khach-hang-crm",
		title: {
			vi: "Tạo khuyến mãi và tích điểm thành viên",
			en: "Create promotions and loyalty point rules",
		},
		excerpt: {
			vi: "Thiết lập chương trình giảm giá theo thời gian, sản phẩm hoặc giá trị đơn, kết hợp tích và đổi điểm cho khách hàng thành viên.",
			en: "Set up discount programs by period, product, or order value, combined with earning and redeeming points for member customers.",
		},
		minutes: 7,
		goal: {
			vi: "Khuyến mãi tự áp dụng đúng điều kiện khi bán hàng và điểm thành viên được tích, đổi minh bạch cho khách.",
			en: "Promotions apply automatically under the right conditions at sale time, and member points are earned and redeemed transparently.",
		},
		steps: {
			vi: [
				"Mở module khách hàng hoặc khuyến mãi, vào danh sách chương trình và tạo chương trình khuyến mãi mới.",
				"Đặt tên chương trình, chọn hình thức ưu đãi như giảm phần trăm, giảm số tiền cố định hoặc tặng kèm sản phẩm.",
				"Thiết lập điều kiện áp dụng: khoảng thời gian chạy chương trình, chi nhánh áp dụng, sản phẩm hoặc danh mục được giảm.",
				"Đặt ngưỡng kích hoạt như giá trị đơn tối thiểu hoặc số lượng mua tối thiểu, kèm giới hạn số lần dùng nếu cần.",
				"Trong phần thành viên, cấu hình tỷ lệ tích điểm theo giá trị đơn hàng và giá trị quy đổi khi khách dùng điểm trừ tiền.",
				"Lưu và kích hoạt chương trình, kiểm tra trạng thái đang chạy trong danh sách khuyến mãi.",
				"Bán thử một đơn tại POS có gắn khách hàng thành viên để chắc chắn giảm giá và điểm tích lũy tính đúng.",
				"Theo dõi hiệu quả chương trình trong báo cáo khuyến mãi: số đơn áp dụng, tổng tiền giảm và điểm đã phát hành.",
			],
			en: [
				"Open the customers or promotions module, go to the program list, and create a new promotion program.",
				"Name the program and choose the offer type, such as percentage discount, fixed amount off, or a free gift item.",
				"Set the conditions: the active period, applicable branches, and the products or categories eligible for the discount.",
				"Set activation thresholds such as minimum order value or minimum quantity, plus usage limits if needed.",
				"In the membership settings, configure the point earning rate per order value and the redemption value when customers spend points.",
				"Save and activate the program, then check that its status shows as running in the promotion list.",
				"Run a test sale at the POS with a member customer attached to confirm the discount and earned points calculate correctly.",
				"Track program performance in the promotion report: orders applied, total discount given, and points issued.",
			],
		},
		notes: {
			vi: [
				"Khi nhiều khuyến mãi cùng thỏa điều kiện, hãy kiểm tra quy tắc ưu tiên để tránh giảm chồng ngoài dự tính.",
				"Thông báo rõ điều kiện và thời hạn chương trình cho nhân viên quầy để tư vấn đúng cho khách.",
				"Điểm thành viên nên có hạn sử dụng và quy tắc làm tròn rõ ràng, công bố cho khách ngay từ đầu.",
			],
			en: [
				"When several promotions match at once, check the priority rules to avoid unintended stacked discounts.",
				"Brief counter staff clearly on program conditions and end dates so they advise customers correctly.",
				"Member points should have an expiry and clear rounding rules, communicated to customers from the start.",
			],
		},
		related: ["ban-hang-tai-quay-pos-in-hoa-don", "bao-cao-doanh-thu-va-loi-nhuan-theo-don"],
	},
	{
		slug: "dat-lich-dich-vu-va-nhac-hen",
		categorySlug: "khach-hang-crm",
		title: {
			vi: "Đặt lịch dịch vụ và nhắc hẹn khách hàng",
			en: "Book service appointments and send reminders",
		},
		excerpt: {
			vi: "Tạo lịch hẹn dịch vụ cho khách, phân công nhân viên phụ trách và gửi nhắc hẹn để giảm tình trạng khách quên lịch.",
			en: "Create service appointments for customers, assign responsible staff, and send reminders to reduce no-shows.",
		},
		minutes: 6,
		goal: {
			vi: "Lịch hẹn được quản lý tập trung theo ngày, chi nhánh và nhân viên, khách nhận nhắc hẹn đúng lúc.",
			en: "Appointments are managed centrally by day, branch, and staff member, and customers receive timely reminders.",
		},
		steps: {
			vi: [
				"Mở module lịch hẹn hoặc dịch vụ, xem lịch theo ngày của chi nhánh để biết khung giờ còn trống.",
				"Tạo lịch hẹn mới, chọn khách hàng bằng cách tìm theo tên hoặc số điện thoại, hoặc thêm khách mới nếu chưa có hồ sơ.",
				"Chọn dịch vụ khách đặt, ngày giờ hẹn và thời lượng dự kiến để hệ thống giữ khung giờ tương ứng.",
				"Phân công nhân viên phụ trách thực hiện dịch vụ, ghi chú yêu cầu riêng của khách nếu có.",
				"Lưu lịch hẹn và kiểm tra lịch hẹn xuất hiện đúng vị trí trên lịch ngày của chi nhánh.",
				"Bật nhắc hẹn tự động trước giờ hẹn theo mốc thời gian phù hợp, ví dụ trước một ngày và trước vài giờ.",
				"Khi khách đến, cập nhật trạng thái lịch hẹn thành đã đến và chuyển sang tạo đơn dịch vụ để thanh toán.",
				"Nếu khách hủy hoặc đổi giờ, cập nhật trạng thái và khung giờ mới để giải phóng lịch cho khách khác đặt.",
			],
			en: [
				"Open the appointments or services module and view the branch day calendar to see which time slots are free.",
				"Create a new appointment and select the customer by searching name or phone number, or add a new customer if there is no profile yet.",
				"Choose the booked service, date and time, and expected duration so the system reserves the corresponding slot.",
				"Assign the staff member responsible for the service and note any special customer requests.",
				"Save the appointment and verify it appears in the right place on the branch day calendar.",
				"Enable automatic reminders before the appointment at suitable times, for example one day and a few hours ahead.",
				"When the customer arrives, update the appointment status to arrived and proceed to create the service order for payment.",
				"If the customer cancels or reschedules, update the status and new time to free the slot for other bookings.",
			],
		},
		notes: {
			vi: [
				"Kiểm tra trùng lịch của nhân viên phụ trách trước khi xác nhận hẹn với khách, nhất là giờ cao điểm cuối tuần.",
				"Ghi lại lịch sử hủy hẹn của khách để có chính sách đặt cọc phù hợp với các trường hợp hủy nhiều lần.",
			],
			en: [
				"Check the assigned staff member for overlapping appointments before confirming with the customer, especially at weekend peak hours.",
				"Keep a record of customer cancellations so you can apply a suitable deposit policy for repeat cancellations.",
			],
		},
		related: ["khuyen-mai-va-tich-diem-thanh-vien", "ban-hang-tai-quay-pos-in-hoa-don"],
	},
	{
		slug: "thanh-toan-qr-vi-dien-tu-va-doi-soat",
		categorySlug: "thanh-toan",
		title: {
			vi: "Thanh toán QR ngân hàng, ví điện tử và đối soát",
			en: "Bank QR and e-wallet payments with reconciliation",
		},
		excerpt: {
			vi: "Nhận tiền qua mã QR ngân hàng và ví điện tử tại quầy hoặc trên website, rồi đối soát giao dịch với đơn hàng mỗi ngày.",
			en: "Accept money via bank QR codes and e-wallets at the counter or on your website, then reconcile transactions against orders daily.",
		},
		minutes: 8,
		goal: {
			vi: "Khách thanh toán không tiền mặt nhanh chóng, hệ thống chỉ ghi nhận đã thanh toán khi giao dịch được xác thực và khớp đơn.",
			en: "Customers pay cashlessly in seconds, and the system marks orders paid only when transactions are verified and matched.",
		},
		steps: {
			vi: [
				"Mở module thanh toán, kiểm tra các kênh đã kết nối như tài khoản ngân hàng nhận QR và các ví điện tử đang sử dụng.",
				"Đảm bảo thông tin tài khoản nhận tiền và tên hiển thị cho khách là chính xác trước khi đưa vào vận hành.",
				"Khi bán hàng tại POS hoặc tạo đơn trên website, chọn hình thức thanh toán QR ngân hàng hoặc ví điện tử.",
				"Hệ thống tạo mã QR hoặc liên kết thanh toán đúng số tiền của đơn, khách quét mã bằng ứng dụng ngân hàng hoặc ví để trả tiền.",
				"Chờ hệ thống xác thực giao dịch từ ngân hàng hoặc nhà cung cấp ví; chỉ khi khớp số tiền và mã đơn, đơn mới chuyển sang đã thanh toán.",
				"Không tự xác nhận đã nhận tiền chỉ dựa vào ảnh chụp màn hình của khách nếu hệ thống chưa ghi nhận giao dịch.",
				"Cuối ngày, mở báo cáo đối soát thanh toán để so khớp giao dịch đã nhận với danh sách đơn hàng theo từng kênh.",
				"Xử lý các giao dịch lệch, thiếu hoặc trùng bằng cách kiểm tra mã đơn và liên hệ ngân hàng hoặc nhà cung cấp ví khi cần.",
			],
			en: [
				"Open the payments module and review connected channels such as the bank account receiving QR payments and the e-wallets in use.",
				"Make sure the receiving account details and the name shown to customers are correct before going live.",
				"When selling at the POS or creating a website order, choose bank QR or e-wallet as the payment method.",
				"The system generates a QR code or payment link for the exact order amount; the customer scans it with their banking or wallet app to pay.",
				"Wait for the system to verify the transaction with the bank or wallet provider; only when amount and order reference match does the order become paid.",
				"Do not manually confirm receipt based only on a customer screenshot if the system has not recorded the transaction.",
				"At day end, open the payment reconciliation report to match received transactions against orders for each channel.",
				"Handle mismatched, missing, or duplicate transactions by checking the order reference and contacting the bank or wallet provider when needed.",
			],
		},
		notes: {
			vi: [
				"Mã QR theo từng đơn giúp đối soát tự động chính xác hơn mã QR cố định dán tại quầy.",
				"Hoàn tiền cho khách nên thực hiện qua đúng kênh thanh toán ban đầu để sổ sách và đối soát không bị lệch.",
				"Giữ bí mật thông tin kết nối thanh toán và chỉ cấp quyền xem báo cáo đối soát cho nhân viên phụ trách tài chính.",
			],
			en: [
				"Per-order QR codes reconcile automatically and more accurately than a fixed QR code posted at the counter.",
				"Refunds should go back through the original payment channel so books and reconciliation stay consistent.",
				"Keep payment connection credentials confidential and grant reconciliation report access only to finance staff.",
			],
		},
		related: ["ban-hang-tai-quay-pos-in-hoa-don", "bao-cao-doanh-thu-va-loi-nhuan-theo-don"],
	},
	{
		slug: "bao-cao-doanh-thu-va-loi-nhuan-theo-don",
		categorySlug: "bao-cao",
		title: {
			vi: "Xem báo cáo doanh thu và lãi theo đơn",
			en: "View revenue and profit reports by order",
		},
		excerpt: {
			vi: "Theo dõi doanh thu, giá vốn và lợi nhuận theo ngày, chi nhánh, kênh bán và từng đơn hàng để ra quyết định kinh doanh.",
			en: "Track revenue, cost of goods, and profit by day, branch, sales channel, and individual order to guide business decisions.",
		},
		minutes: 6,
		goal: {
			vi: "Nắm được doanh thu và lợi nhuận thực tế, biết đơn hàng hoặc nhóm hàng nào đang tạo lãi tốt nhất.",
			en: "Understand actual revenue and profit, and know which orders or product groups generate the best margin.",
		},
		steps: {
			vi: [
				"Mở module báo cáo và vào Dashboard tổng quan để xem doanh thu, số đơn và lợi nhuận của kỳ hiện tại.",
				"Chọn khoảng thời gian cần xem như hôm nay, tuần này, tháng này hoặc khoảng tùy chỉnh theo nhu cầu phân tích.",
				"Lọc theo chi nhánh, kênh bán tại quầy hoặc website, và nhân viên bán hàng để so sánh hiệu quả giữa các điểm bán.",
				"Xem biểu đồ doanh thu theo thời gian để nhận diện ngày cao điểm, xu hướng tăng giảm và mùa vụ.",
				"Mở báo cáo lãi theo đơn, sắp xếp theo lợi nhuận để tìm các đơn lãi cao nhất và các đơn bán dưới giá vốn nếu có.",
				"Đi sâu vào chi tiết một đơn để xem từng dòng hàng, giá bán, giá vốn, giảm giá và lợi nhuận của đơn đó.",
				"Đối chiếu doanh thu báo cáo với báo cáo đối soát thanh toán và tiền mặt cuối ca để bảo đảm số liệu khớp nhau.",
				"Xuất báo cáo ra tệp bảng tính khi cần gửi cho kế toán hoặc lưu trữ phục vụ họp tổng kết kỳ.",
			],
			en: [
				"Open the reports module and go to the overview Dashboard to see revenue, order count, and profit for the current period.",
				"Choose the period to view, such as today, this week, this month, or a custom range for your analysis.",
				"Filter by branch, sales channel at the counter or website, and salesperson to compare performance across locations.",
				"Review the revenue-over-time chart to spot peak days, upward or downward trends, and seasonality.",
				"Open the profit-by-order report and sort by profit to find the highest-margin orders and any sold below cost.",
				"Drill into an order detail to see each line item, selling price, cost price, discount, and the order profit.",
				"Reconcile reported revenue against the payment reconciliation report and end-of-shift cash to ensure figures agree.",
				"Export the report to a spreadsheet when you need to send it to accounting or archive it for period reviews.",
			],
		},
		notes: {
			vi: [
				"Lợi nhuận chỉ chính xác khi giá vốn được cập nhật đúng qua các phiếu nhập kho, hãy nhập kho đầy đủ trước khi xem báo cáo lãi.",
				"Đơn bị hủy hoặc hoàn hàng cần được xử lý đúng trạng thái để không làm phồng doanh thu trong báo cáo.",
				"So sánh cùng kỳ thay vì chỉ nhìn con số tuyệt đối sẽ cho thấy tăng trưởng thật của cửa hàng.",
			],
			en: [
				"Profit is only accurate when cost prices are updated correctly through stock receipts, so complete receiving before reading profit reports.",
				"Cancelled or returned orders must carry the correct status so they do not inflate reported revenue.",
				"Comparing against the same period last year, rather than absolute numbers alone, shows the store real growth.",
			],
		},
		related: ["thanh-toan-qr-vi-dien-tu-va-doi-soat", "sao-luu-va-xuat-du-lieu"],
	},
	{
		slug: "bat-tat-module-theo-website",
		categorySlug: "website-noi-dung",
		title: {
			vi: "Bật hoặc tắt module theo từng website",
			en: "Enable or disable modules per website",
		},
		excerpt: {
			vi: "Mỗi website trên MER Platform dùng chung một nền tảng nhưng bật tắt module theo nhu cầu riêng, không cần triển khai lại hệ thống.",
			en: "Each website on MER Platform shares one foundation but enables or disables modules to its own needs, with no redeployment required.",
		},
		minutes: 5,
		goal: {
			vi: "Website chỉ hiển thị và vận hành những module thực sự cần, giao diện admin gọn gàng theo đúng mô hình kinh doanh.",
			en: "The website runs only the modules it truly needs, keeping the admin clean and aligned with its business model.",
		},
		steps: {
			vi: [
				"Mở module quản trị nền tảng và chọn website hoặc cửa hàng cần cấu hình trong danh sách các website đang vận hành.",
				"Vào phần quản lý module của website đó để xem danh sách module đang bật, đang tắt và module lõi bắt buộc.",
				"Đọc mô tả ngắn của từng module để xác định module phục vụ bán lẻ, nội dung, bất động sản, rao vặt hay nhu cầu khác của website.",
				"Bật module cần dùng thêm, ví dụ đặt lịch dịch vụ cho website spa hoặc đăng tin cho website rao vặt.",
				"Tắt module không còn sử dụng để menu admin gọn hơn; dữ liệu của module vẫn được giữ lại khi bật lại sau này.",
				"Nếu hệ thống chặn tắt vì còn module khác đang phụ thuộc, tắt module phụ thuộc trước hoặc giữ nguyên theo cảnh báo hiển thị.",
				"Lưu cấu hình và tải lại admin để kiểm tra menu module đã thay đổi đúng như mong muốn.",
				"Kiểm tra phía website hiển thị ngoài để chắc chắn các chức năng liên quan xuất hiện hoặc ẩn đi tương ứng.",
			],
			en: [
				"Open the platform administration module and select the website or store to configure from the list of running websites.",
				"Go to module management for that website to see which modules are enabled, disabled, and which are mandatory core modules.",
				"Read each module short description to identify whether it serves retail, content, real estate, classifieds, or another need of the website.",
				"Enable additional modules you need, such as service booking for a spa website or listings for a classifieds website.",
				"Disable modules no longer used to keep the admin menu tidy; module data is preserved if you enable it again later.",
				"If the system blocks disabling because other modules depend on it, disable the dependent modules first or keep it as the warning advises.",
				"Save the configuration and reload the admin to verify the module menu changed as intended.",
				"Check the public website to confirm related features appear or disappear accordingly.",
			],
		},
		notes: {
			vi: [
				"Module lõi của nền tảng luôn bật và không thể tắt vì các module khác dựa vào chúng để vận hành.",
				"Tắt module không xóa dữ liệu đã phát sinh, nhưng nhân viên sẽ không truy cập được chức năng đó cho đến khi bật lại.",
				"Thay đổi module nên thực hiện ngoài giờ cao điểm và thông báo trước cho nhân viên đang sử dụng hệ thống.",
			],
			en: [
				"Core platform modules are always enabled and cannot be turned off because other modules depend on them.",
				"Disabling a module does not delete existing data, but staff cannot access that feature until it is enabled again.",
				"Module changes are best made outside peak hours, with advance notice to staff using the system.",
			],
		},
		related: ["dang-bai-viet-website-va-seo", "them-chi-nhanh-va-phan-quyen-nhan-vien"],
	},
	{
		slug: "dang-bai-viet-website-va-seo",
		categorySlug: "website-noi-dung",
		title: {
			vi: "Đăng bài viết website và tối ưu SEO",
			en: "Publish website articles and optimize SEO",
		},
		excerpt: {
			vi: "Soạn bài viết, gắn danh mục và hình ảnh, điền thông tin SEO rồi xuất bản lên website để khách hàng và công cụ tìm kiếm dễ tìm thấy.",
			en: "Write an article, assign categories and images, fill in SEO details, and publish it so customers and search engines can find it easily.",
		},
		minutes: 7,
		goal: {
			vi: "Bài viết hiển thị đẹp trên website, có địa chỉ thân thiện và thông tin SEO đầy đủ cho từng ngôn ngữ.",
			en: "The article displays well on the website with a friendly URL and complete SEO information for each language.",
		},
		steps: {
			vi: [
				"Mở module nội dung hoặc bài viết, vào danh sách bài và tạo bài viết mới.",
				"Nhập tiêu đề bài viết, chọn danh mục bài phù hợp và viết nội dung chính với các đoạn, tiêu đề phụ rõ ràng.",
				"Thêm hình ảnh đại diện và hình minh họa trong bài, đặt tên tệp và mô tả hình ảnh liên quan đến nội dung.",
				"Viết đoạn tóm tắt ngắn để hiển thị ở danh sách bài và khi chia sẻ bài viết lên mạng xã hội.",
				"Điền thông tin SEO: tiêu đề hiển thị trên công cụ tìm kiếm, mô tả ngắn và địa chỉ bài viết thân thiện, không dấu.",
				"Nếu website chạy song ngữ, hoàn thiện nội dung tiếng Việt và English cho cùng bài viết trước khi xuất bản.",
				"Xem trước bài viết ở cả giao diện máy tính và điện thoại để kiểm tra bố cục, hình ảnh và khả năng đọc.",
				"Xuất bản bài viết hoặc hẹn giờ đăng, sau đó mở bài trên website thật để kiểm tra liên kết và hiển thị cuối cùng.",
			],
			en: [
				"Open the content or articles module, go to the article list, and create a new article.",
				"Enter the article title, choose a suitable category, and write the main content with clear paragraphs and subheadings.",
				"Add a cover image and in-article illustrations, with file names and image descriptions relevant to the content.",
				"Write a short summary to show in article lists and when the article is shared on social networks.",
				"Fill in the SEO details: the title shown on search engines, a short description, and a friendly accent-free article URL.",
				"If the website runs bilingually, complete both the Vietnamese and English content for the same article before publishing.",
				"Preview the article on desktop and mobile layouts to check formatting, images, and readability.",
				"Publish the article or schedule it, then open it on the live website to verify the link and final display.",
			],
		},
		notes: {
			vi: [
				"Tiêu đề và mô tả SEO nên chứa từ khóa khách hàng hay tìm, viết tự nhiên thay vì nhồi nhét từ khóa.",
				"Không đổi địa chỉ bài viết đã xuất bản nếu không cần thiết, vì liên kết cũ đã chia sẻ sẽ không còn mở được.",
				"Bài viết nổi bật có thể được ghim lên khu vực bài nổi bật của trang tin tức để tăng lượt đọc.",
			],
			en: [
				"SEO titles and descriptions should contain keywords customers actually search for, written naturally rather than stuffed.",
				"Avoid changing a published article URL unless necessary, because previously shared links will stop working.",
				"Featured articles can be pinned to the featured area of the news page to increase readership.",
			],
		},
		related: ["bat-tat-module-theo-website", "tim-kiem-khong-dau"],
	},
	{
		slug: "them-chi-nhanh-va-phan-quyen-nhan-vien",
		categorySlug: "tai-khoan-phan-quyen",
		title: {
			vi: "Thêm chi nhánh và phân quyền nhân viên",
			en: "Add a branch and assign staff permissions",
		},
		excerpt: {
			vi: "Khai báo chi nhánh mới với kho và điểm bán riêng, tạo tài khoản nhân viên và gán vai trò đúng phạm vi công việc.",
			en: "Set up a new branch with its own warehouse and sales point, create staff accounts, and assign roles matching each job scope.",
		},
		minutes: 8,
		goal: {
			vi: "Chi nhánh mới vận hành độc lập về tồn kho và bán hàng, nhân viên chỉ thấy và làm được phần việc được giao.",
			en: "The new branch operates independently for stock and sales, and staff can only see and do their assigned work.",
		},
		steps: {
			vi: [
				"Mở module tổ chức hoặc chi nhánh, vào danh sách chi nhánh và tạo chi nhánh mới.",
				"Nhập tên chi nhánh, địa chỉ, số điện thoại liên hệ và thông tin hiển thị trên hóa đơn của chi nhánh.",
				"Khai báo kho gắn với chi nhánh để tồn kho, nhập hàng và chuyển kho được quản lý riêng theo từng điểm bán.",
				"Chuyển tồn kho ban đầu sang chi nhánh mới bằng phiếu chuyển kho, hoặc nhập hàng trực tiếp từ nhà cung cấp.",
				"Mở phần tài khoản nhân viên, tạo tài khoản cho từng nhân viên bằng email công việc của họ.",
				"Gán nhân viên vào chi nhánh làm việc và chọn vai trò phù hợp như thu ngân, quản lý chi nhánh hoặc nhân viên kho.",
				"Kiểm tra quyền của từng vai trò: thu ngân bán hàng và in hóa đơn, nhân viên kho nhập và kiểm kho, quản lý xem báo cáo chi nhánh mình.",
				"Yêu cầu nhân viên đăng nhập thử, đổi mật khẩu lần đầu và xác nhận menu hiển thị đúng phạm vi được cấp quyền.",
			],
			en: [
				"Open the organization or branches module, go to the branch list, and create a new branch.",
				"Enter the branch name, address, contact phone number, and the details printed on branch receipts.",
				"Define the warehouse attached to the branch so stock, receiving, and transfers are managed per sales location.",
				"Move opening stock to the new branch with a transfer note, or receive goods directly from suppliers.",
				"Open staff accounts and create an account for each employee using their work email.",
				"Assign employees to their working branch and choose a suitable role such as cashier, branch manager, or warehouse staff.",
				"Review each role permissions: cashiers sell and print receipts, warehouse staff receive and count stock, managers view their branch reports.",
				"Ask staff to sign in, change their password on first login, and confirm the menu matches their granted scope.",
			],
		},
		notes: {
			vi: [
				"Áp dụng nguyên tắc cấp quyền tối thiểu: chỉ cấp quyền cần cho công việc, tránh cấp quyền quản trị toàn hệ thống cho nhân viên quầy.",
				"Khi nhân viên nghỉ việc, khóa tài khoản ngay để ngăn truy cập trái phép vào dữ liệu bán hàng và khách hàng.",
				"Báo cáo tổng hợp toàn chuỗi vẫn xem được ở cấp quản trị, trong khi mỗi chi nhánh chỉ thấy số liệu của mình.",
			],
			en: [
				"Apply least-privilege access: grant only the permissions a job needs, and avoid full system admin rights for counter staff.",
				"When an employee leaves, lock their account immediately to prevent unauthorized access to sales and customer data.",
				"Chain-wide consolidated reports remain available at admin level, while each branch sees only its own figures.",
			],
		},
		related: ["chuyen-kho-giua-chi-nhanh", "dang-nhap-admin-va-doi-ngon-ngu"],
	},
	{
		slug: "sao-luu-va-xuat-du-lieu",
		categorySlug: "tai-khoan-phan-quyen",
		title: {
			vi: "Sao lưu và xuất dữ liệu",
			en: "Back up and export data",
		},
		excerpt: {
			vi: "Xuất danh sách sản phẩm, khách hàng, đơn hàng và báo cáo ra tệp bảng tính, đồng thời nắm lịch sao lưu dữ liệu của hệ thống.",
			en: "Export product, customer, order lists, and reports to spreadsheets, and understand the system data backup schedule.",
		},
		minutes: 5,
		goal: {
			vi: "Có bản sao dữ liệu quan trọng phục vụ kế toán, kiểm tra đối chiếu và phòng ngừa rủi ro mất dữ liệu.",
			en: "Keep copies of important data for accounting, reconciliation checks, and protection against data loss.",
		},
		steps: {
			vi: [
				"Xác định dữ liệu cần xuất như danh sách sản phẩm, khách hàng, đơn hàng hoặc báo cáo doanh thu theo kỳ.",
				"Mở module tương ứng, vào danh sách dữ liệu và lọc theo chi nhánh, trạng thái hoặc khoảng thời gian cần lấy.",
				"Chọn chức năng xuất dữ liệu trong danh sách để tải tệp bảng tính về máy tính của bạn.",
				"Mở tệp đã xuất để kiểm tra số dòng và các cột thông tin, bảo đảm dữ liệu khớp với bộ lọc đã chọn.",
				"Đặt tên tệp theo nội dung và ngày xuất, lưu vào thư mục lưu trữ chung của doanh nghiệp với quyền truy cập phù hợp.",
				"Kiểm tra thông tin sao lưu hệ thống trong phần cài đặt hoặc hỏi đơn vị vận hành về lịch sao lưu tự động hiện tại.",
				"Định kỳ xuất và lưu trữ các báo cáo quan trọng như doanh thu tháng, tồn kho cuối kỳ và công nợ để đối chiếu về sau.",
			],
			en: [
				"Decide which data to export, such as product lists, customers, orders, or revenue reports for a period.",
				"Open the corresponding module, go to the data list, and filter by branch, status, or date range as needed.",
				"Use the export function in the list to download a spreadsheet file to your computer.",
				"Open the exported file and check the row count and columns to ensure the data matches your selected filters.",
				"Name the file by content and export date, and store it in the company shared archive with appropriate access rights.",
				"Check system backup information in settings, or ask your operator about the current automatic backup schedule.",
				"Periodically export and archive key reports such as monthly revenue, period-end inventory, and receivables for later reconciliation.",
			],
		},
		notes: {
			vi: [
				"Tệp xuất chứa dữ liệu khách hàng và tài chính nhạy cảm, chỉ chia sẻ cho người có trách nhiệm liên quan.",
				"Xuất dữ liệu không thay thế sao lưu hệ thống; sao lưu đầy đủ giúp khôi phục toàn bộ dữ liệu khi có sự cố.",
				"Trước khi nhập dữ liệu hàng loạt hoặc thay đổi lớn, hãy xuất một bản hiện trạng để có mốc đối chiếu.",
			],
			en: [
				"Exported files contain sensitive customer and financial data, so share them only with responsible people.",
				"Data export does not replace system backup; a full backup restores all data after an incident.",
				"Before bulk imports or major changes, export a current snapshot as a reference point.",
			],
		},
		related: ["bao-cao-doanh-thu-va-loi-nhuan-theo-don", "them-chi-nhanh-va-phan-quyen-nhan-vien"],
	},
];
