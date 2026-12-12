import type { IndustryHub } from "./industry-types";

/**
 * Industry hub seed content — group B: F&B & dịch vụ, thời trang,
 * mỹ phẩm & làm đẹp, salon & spa, mẹ và bé, sách & văn phòng phẩm.
 * Benefit first, then the pain, then how MER solves it. Side articles
 * support each industry's customers with practical, honest guidance.
 */
export const INDUSTRY_HUBS_B: Record<string, IndustryHub> = {
	"fnb-dich-vu": {
		variant: "menu",
		heroNote: {
			vi: "Menu rõ món, đặt bàn gọn, bếp biết trước giờ cao điểm — khách đến là có chỗ, món ra đúng nhịp.",
			en: "A clear menu, tidy reservations and a kitchen that sees peak hours coming — guests arrive to a ready table and dishes land on time.",
		},
		benefits: [
			{
				title: { vi: "Khách đặt bàn trước, quán chủ động ca phục vụ", en: "Guests book ahead, you staff with confidence" },
				body: {
					vi: "Khách chọn giờ, số người và ghi chú dịp đặc biệt ngay trên website. Quán nhìn thấy trước lượng khách từng khung giờ để xếp nhân sự, chuẩn bị bàn và nguyên liệu thay vì đoán mò.",
					en: "Guests pick a time, party size and occasion notes right on your website. You see expected covers per time slot, so staffing, tables and ingredients are planned instead of guessed.",
				},
			},
			{
				title: { vi: "Menu bán hàng thay cho menu chỉ để xem", en: "A menu that sells, not just shows" },
				body: {
					vi: "Mỗi món có hình, mô tả, giá và tình trạng còn hay hết. Món signature, combo và món theo mùa được đẩy lên đúng lúc, khách quyết định nhanh hơn và gọi món tự tin hơn.",
					en: "Every dish carries a photo, description, price and availability. Signature dishes, combos and seasonal items surface at the right moment, so guests decide faster and order with confidence.",
				},
			},
			{
				title: { vi: "Bếp và phục vụ cùng nhìn một nhịp đơn", en: "Kitchen and floor share one order rhythm" },
				body: {
					vi: "Đơn đặt trước, yêu cầu đặc biệt và giờ khách đến hiển thị rõ cho cả bếp lẫn phục vụ. Ít hỏi lại, ít nhầm món, và giờ cao điểm bớt cảnh chạy đi hỏi nhau.",
					en: "Pre-orders, special requests and arrival times are visible to both kitchen and floor staff. Fewer callbacks, fewer wrong dishes, and a calmer rush hour.",
				},
			},
		],
		pains: [
			{
				vi: "Giờ cao điểm khách dồn cùng lúc, điện thoại đặt bàn, tin nhắn và khách walk-in chồng lên nhau, dễ trùng bàn hoặc bỏ sót khách.",
				en: "Peak hours stack phone bookings, chat messages and walk-ins on top of each other, so double-booked tables and missed guests are easy.",
			},
			{
				vi: "Menu giấy và menu trên mạng xã hội mỗi nơi một giá, món hết vẫn còn hiển thị, khách đến nơi mới biết không còn món mình muốn.",
				en: "Paper menus and social posts drift apart on price, and sold-out dishes stay listed until guests arrive and find out.",
			},
			{
				vi: "Không biết món nào thật sự có lãi sau chi phí nguyên liệu, nên chương trình giảm giá và combo thường làm theo cảm tính.",
				en: "Without knowing which dishes truly earn after ingredient cost, discounts and combos get decided by gut feeling.",
			},
		],
		solutions: [
			{
				vi: "Đặt bàn trực tuyến theo khung giờ và sức chứa thật của quán, tự xác nhận và nhắc khách trước giờ đến; khách walk-in vẫn được ghi nhận cùng một sơ đồ bàn.",
				en: "Online reservations follow your real time slots and capacity, with automatic confirmation and reminders; walk-ins join the same table map.",
			},
			{
				vi: "Một menu duy nhất quản trị tập trung: đổi giá, ẩn món hết, thêm món mùa vụ một lần là mọi nơi cập nhật, kèm hình và mô tả chuẩn cho từng món.",
				en: "One centrally managed menu: change a price, hide a sold-out dish or add a seasonal item once and it updates everywhere, with proper photos and descriptions.",
			},
			{
				vi: "Định lượng nguyên liệu theo món và báo cáo món bán chạy, món lãi tốt, khung giờ đông nhất để bạn chỉnh menu và combo dựa trên số liệu của chính quán.",
				en: "Per-dish ingredient costing plus reports on best sellers, profitable dishes and busiest hours, so menu and combo decisions rest on your own numbers.",
			},
		],
		checklist: [
			{ vi: "Menu có hình, giá và tình trạng còn món cho từng món chưa?", en: "Does every dish show a photo, price and availability?" },
			{ vi: "Khách đặt bàn theo khung giờ và nhận xác nhận tự động được chưa?", en: "Can guests book by time slot and get automatic confirmation?" },
			{ vi: "Bếp có xem được đơn đặt trước và ghi chú đặc biệt không?", en: "Can the kitchen see pre-orders and special notes?" },
			{ vi: "Đã tính chi phí nguyên liệu cho từng món chủ lực chưa?", en: "Have you costed ingredients for each core dish?" },
			{ vi: "Có báo cáo khung giờ đông và món bán chạy theo tuần không?", en: "Do you get weekly reports on busy hours and best sellers?" },
		],
		tool: "booking",
		toolTitle: { vi: "Ước tính lượt đặt bàn giờ cao điểm", en: "Estimate peak-hour bookings" },
		toolNote: {
			vi: "Nhập số bàn, khung giờ đông và tỉ lệ khách đặt trước để hình dung lượng khách cần chuẩn bị nhân sự và nguyên liệu. Đây là ước tính tham khảo, số thật phụ thuộc vị trí và thói quen khách của quán bạn.",
			en: "Enter your tables, busy hours and share of advance bookings to picture the staffing and ingredients to prepare. This is a rough estimate; real numbers depend on your location and guest habits.",
		},
		sideTitle: { vi: "Góc vận hành quán ăn & cà phê", en: "Running a restaurant or café, in practice" },
		articles: [
			{
				slug: "fnb-tinh-food-cost-theo-mon",
				title: { vi: "Tính food cost theo món để biết món nào thật sự có lãi", en: "Costing each dish so you know what truly earns" },
				excerpt: {
					vi: "Biết chi phí nguyên liệu của từng món giúp bạn định giá, làm combo và giảm giá mà vẫn giữ được lãi.",
					en: "Knowing each dish's ingredient cost lets you price, bundle and discount while protecting your margin.",
				},
				body: {
					vi: [
						"Lợi ích rõ nhất của việc tính food cost là bạn thôi đoán. Khi biết một phần ăn tốn bao nhiêu nguyên liệu, bạn định giá có căn cứ, chọn món đưa vào combo có chủ đích và biết chương trình giảm giá nào còn an toàn cho lãi.",
						"Cách làm không cần phức tạp: liệt kê định lượng nguyên liệu cho từng món chủ lực, nhân với giá nhập hiện tại, cộng hao hụt chế biến mà bếp của bạn thường gặp. Cập nhật lại khi giá nhập thay đổi đáng kể, thay vì để một con số cũ nằm yên cả năm.",
						"Đừng quên nhìn cả hai chiều: món lãi tốt nhưng bán chậm cần được giới thiệu tốt hơn trên menu, còn món bán chạy nhưng lãi mỏng cần xem lại định lượng hoặc giá bán. Hai quyết định này khác nhau và food cost giúp bạn phân biệt.",
						"Khi menu và định lượng nằm trong cùng một hệ thống quản trị, mỗi lần đổi giá nhập hay đổi công thức, bạn thấy ngay món nào bị ảnh hưởng. Đó là nền để quán ra quyết định nhanh mà không đánh đổi lãi một cách vô thức.",
					],
					en: [
						"The clearest benefit of dish costing is that you stop guessing. Once you know what a serving costs in ingredients, pricing has a basis, combos are chosen deliberately, and you know which promotions still protect your margin.",
						"It does not need to be complex: list the ingredient quantities for each core dish, multiply by current purchase prices, and add the prep waste your kitchen normally sees. Refresh the numbers when purchase prices move meaningfully instead of leaving a stale figure all year.",
						"Look both ways: a profitable but slow dish needs better menu placement, while a best seller with thin margin needs its recipe or price reviewed. Those are different decisions, and costing helps you tell them apart.",
						"When the menu and recipes live in one management system, a price or recipe change immediately shows which dishes are affected. That is how a restaurant decides quickly without quietly giving margin away.",
					],
				},
			},
			{
				slug: "fnb-chuan-bi-gio-cao-diem",
				title: { vi: "Chuẩn bị giờ cao điểm: ít chờ, ít nhầm, khách hài lòng hơn", en: "Preparing for peak hours: less waiting, fewer mistakes" },
				excerpt: {
					vi: "Giờ đông không tránh được, nhưng chuẩn bị trước theo khung giờ giúp bếp và phục vụ đi cùng một nhịp.",
					en: "Busy hours are unavoidable, but preparing by time slot keeps kitchen and floor in the same rhythm.",
				},
				body: {
					vi: [
						"Khách nhớ nhất cảm giác được phục vụ trơn tru lúc quán đông. Chuẩn bị tốt giờ cao điểm giúp món ra đều, bàn được xếp nhanh và nhân viên bớt căng thẳng — trải nghiệm đó giữ khách quay lại hơn bất kỳ khuyến mãi nào.",
						"Bắt đầu từ dữ liệu đặt bàn: khung giờ nào thường kín, nhóm khách thường đi mấy người, món nào hay được gọi lúc đông. Từ đó chuẩn bị sẵn nguyên liệu sơ chế, phân công người phụ trách từng khu bàn và thống nhất cách bếp ưu tiên đơn.",
						"Một chi tiết nhỏ nhưng hiệu quả: cho khách đặt món trước hoặc xem menu và chọn món ngay khi ngồi xuống. Thời gian chờ gọi món rút ngắn, bếp nhận đơn sớm hơn và nhịp phục vụ đều hơn trong suốt ca đông.",
						"Hệ thống đặt bàn theo khung giờ biến những chuẩn bị này thành thói quen hằng ngày: bạn thấy trước lượng khách, bếp thấy trước đơn, và giờ cao điểm trở thành khoảng thời gian bận rộn có kiểm soát thay vì hỗn loạn.",
					],
					en: [
						"Guests remember smooth service when a place is busy. Preparing well for peak hours means dishes flow evenly, tables turn calmly and staff stay composed — that experience brings people back more than any promotion.",
						"Start from booking data: which slots fill up, how large parties usually are, and which dishes get ordered most when it is busy. Then pre-prep ingredients, assign staff to table zones and agree how the kitchen prioritises orders.",
						"One small but effective detail: let guests pre-order, or browse the menu and choose as soon as they sit down. Ordering time shrinks, the kitchen receives orders earlier, and service stays even through the rush.",
						"A time-slot reservation system turns this preparation into a daily habit: you see expected covers, the kitchen sees orders early, and peak hour becomes controlled busyness instead of chaos.",
					],
				},
			},
			{
				slug: "fnb-dat-ban-va-dat-mon-truoc",
				title: { vi: "Đặt bàn kèm đặt món trước: khách đến là món gần sẵn sàng", en: "Booking a table with dishes pre-ordered" },
				excerpt: {
					vi: "Cho khách chọn món khi đặt bàn giúp rút ngắn thời gian chờ và giúp bếp chuẩn bị đúng nguyên liệu.",
					en: "Letting guests choose dishes while booking shortens waiting time and helps the kitchen prep the right ingredients.",
				},
				body: {
					vi: [
						"Với nhóm đông, tiệc nhỏ hay bữa trưa cần nhanh, đặt món trước là lợi ích khách cảm nhận ngay: đến nơi, ngồi xuống, món bắt đầu ra thay vì chờ xem menu rồi chờ bếp. Quán cũng chủ động hơn hẳn về nguyên liệu và thời gian chế biến.",
						"Không cần ép mọi khách đặt món trước. Hãy để đây là lựa chọn khi đặt bàn, gợi ý các món signature và combo nhóm, đồng thời cho khách ghi chú khẩu vị, dị ứng hay dịp đặc biệt để phục vụ chuẩn bị chu đáo hơn.",
						"Cần rõ ràng về thay đổi và hủy: khách đổi món hoặc đổi giờ trước một mốc hợp lý, quán xác nhận lại tự động. Quy định minh bạch giúp khách yên tâm đặt trước và giảm tình trạng đặt rồi không đến.",
						"Khi đặt bàn và menu nằm cùng một nơi trên website, khách hoàn tất mọi thứ trong một lần thao tác. Trải nghiệm gọn gàng đó chính là ấn tượng đầu tiên về sự chuyên nghiệp của quán.",
					],
					en: [
						"For larger groups, small celebrations or a lunch that must be quick, pre-ordering is a benefit guests feel immediately: they arrive, sit down, and dishes start coming instead of waiting to browse and then waiting for the kitchen. You gain control over ingredients and prep time too.",
						"There is no need to force it on everyone. Offer pre-ordering as an option during booking, suggest signature dishes and group combos, and let guests note preferences, allergies or special occasions so service can prepare thoughtfully.",
						"Be clear about changes and cancellations: guests can adjust dishes or time before a reasonable cutoff, and the restaurant confirms automatically. Transparent rules make guests comfortable booking ahead and reduce no-shows.",
						"When reservations and the menu live together on your website, guests finish everything in one flow. That tidy experience is the first impression of how professionally your place is run.",
					],
				},
			},
		],
	},
	"thoi-trang": {
		variant: "lookbook",
		heroNote: {
			vi: "Lookbook đẹp để khách muốn mặc thử, tồn kho theo size–màu rõ ràng để khách đặt là còn hàng.",
			en: "A lookbook that makes people want to try it on, with size-and-colour stock clear enough that ordering means it is actually available.",
		},
		benefits: [
			{
				title: { vi: "Khách hình dung được bộ đồ trên người thật", en: "Customers picture the outfit on a real person" },
				body: {
					vi: "Lookbook theo bộ sưu tập, phối đồ và dịp mặc giúp khách thấy cách mặc thay vì chỉ thấy một chiếc áo treo. Khách tự tin chọn size, màu và mua thêm món phối cùng.",
					en: "Lookbooks by collection, styling and occasion show how pieces are worn, not just a garment on a hanger. Customers choose size and colour confidently and add matching pieces.",
				},
			},
			{
				title: { vi: "Còn size nào, màu nào — khách biết ngay", en: "Which sizes and colours remain — instantly clear" },
				body: {
					vi: "Tồn kho hiển thị theo từng biến thể size–màu, hết là ẩn hoặc báo rõ. Khách không đặt rồi mới nhận tin hết hàng, shop cũng giảm đơn hủy và tin nhắn hỏi đi hỏi lại.",
					en: "Stock shows per size-and-colour variant, with sold-out options hidden or clearly marked. No more orders cancelled after the fact, and fewer repetitive messages.",
				},
			},
			{
				title: { vi: "Ra bộ sưu tập mới nhanh, xả tồn cuối mùa có kế hoạch", en: "Launch collections fast, clear end-of-season stock with a plan" },
				body: {
					vi: "Mỗi mùa một trang bộ sưu tập riêng, gắn lookbook, giá và chương trình. Hàng tồn theo size–màu được nhìn rõ để giảm giá đúng chỗ thay vì giảm toàn bộ.",
					en: "Each season gets its own collection page with lookbook, pricing and campaigns. Leftover stock by size and colour is visible, so markdowns hit the right items instead of everything.",
				},
			},
		],
		pains: [
			{
				vi: "Ảnh đẹp trên mạng xã hội nhưng khách không biết còn size của mình không, hỏi qua tin nhắn chờ trả lời thì đã nguội ý định mua.",
				en: "Beautiful social photos, but customers cannot tell if their size remains; by the time a message is answered, the buying mood has cooled.",
			},
			{
				vi: "Tồn kho theo size–màu lệch nhau: mẫu còn nhiều size nhỏ, hết size phổ biến, nhưng sổ sách chỉ ghi tổng số lượng nên không ai thấy vấn đề.",
				en: "Stock skews by size and colour: plenty of small sizes, none of the popular ones, yet records only show totals so nobody sees the problem.",
			},
			{
				vi: "Cuối mùa hàng tồn nằm rải rác nhiều mẫu, không biết nên giảm giá mẫu nào trước, cuối cùng giảm sâu toàn bộ và mất lãi.",
				en: "End-of-season leftovers scatter across styles with no clear markdown order, ending in deep blanket discounts that eat margin.",
			},
		],
		solutions: [
			{
				vi: "Trang sản phẩm và lookbook gắn trực tiếp tình trạng từng size–màu, khách chọn đúng biến thể còn hàng và đặt ngay trong lúc còn hứng thú.",
				en: "Product pages and lookbooks show live availability per size and colour, so customers pick an in-stock variant and order while interest is warm.",
			},
			{
				vi: "Quản lý tồn theo biến thể với cảnh báo size–màu sắp hết hoặc tồn lâu, giúp quyết định nhập bổ sung, chuyển hàng giữa chi nhánh hay đẩy bán kịp thời.",
				en: "Variant-level inventory with alerts for low or slow-moving size-colours, guiding restocks, transfers between branches or timely pushes.",
			},
			{
				vi: "Báo cáo vòng quay theo mẫu và biến thể để lên kế hoạch xả tồn theo đợt: mẫu tồn nhiều giảm trước, mẫu còn ít giữ giá, combo phối đồ để đi kèm.",
				en: "Turnover reports by style and variant to plan staged clearance: heavy leftovers marked down first, scarce pieces hold price, styled combos move together.",
			},
		],
		checklist: [
			{ vi: "Mỗi mẫu có lookbook/phối đồ và bảng size rõ ràng chưa?", en: "Does each style have styling photos and a clear size chart?" },
			{ vi: "Tồn kho hiển thị theo từng size–màu, hết hàng có báo rõ không?", en: "Is stock shown per size and colour, with sold-out clearly marked?" },
			{ vi: "Có cảnh báo biến thể sắp hết hoặc tồn lâu không?", en: "Are there alerts for low or slow-moving variants?" },
			{ vi: "Bộ sưu tập mới có trang riêng để chạy chương trình không?", en: "Does each new collection get its own campaign page?" },
			{ vi: "Đã có kế hoạch xả tồn cuối mùa theo mẫu và biến thể chưa?", en: "Is there an end-of-season clearance plan by style and variant?" },
		],
		tool: "stock",
		toolTitle: { vi: "Kiểm tra sức khỏe tồn kho size–màu", en: "Check size-and-colour stock health" },
		toolNote: {
			vi: "Nhập số mẫu, số biến thể và lượng tồn hiện tại để ước tính mức độ lệch size–màu cần xử lý. Kết quả là tham khảo ban đầu; quyết định nhập hay xả nên dựa trên báo cáo bán hàng thật của shop.",
			en: "Enter your styles, variants and current stock to estimate how skewed your size-colour mix may be. Treat it as a starting reference; restock and clearance decisions should rest on your real sales reports.",
		},
		sideTitle: { vi: "Góc bán thời trang theo mùa", en: "Selling fashion, season by season" },
		articles: [
			{
				slug: "thoi-trang-vong-quay-size-mau",
				title: { vi: "Vòng quay size–màu: nhìn đúng biến thể, nhập hàng đỡ lệch", en: "Size-and-colour turnover: buy the variants that actually move" },
				excerpt: {
					vi: "Tổng số bán ra chưa đủ; biết size và màu nào quay nhanh giúp lần nhập sau trúng nhu cầu hơn.",
					en: "Total units sold are not enough; knowing which sizes and colours turn fast makes the next buy far more accurate.",
				},
				body: {
					vi: [
						"Lợi ích lớn nhất của việc theo dõi vòng quay theo size–màu là tiền nhập hàng đi đúng chỗ. Cùng một mẫu, size phổ biến hết sớm trong khi size kén khách nằm lại — nhìn theo biến thể, bạn nhập sâu vào size bán chạy và nhập nhẹ tay với size chậm.",
						"Hãy xem báo cáo theo từng mẫu: biến thể nào hết trước, biến thể nào còn nhiều sau vài tuần bán. Mẫu đẹp nhưng lệch size thường không phải mẫu dở, mà là cơ cấu nhập chưa khớp với khách của shop.",
						"Khi chuyển hàng giữa các chi nhánh, dữ liệu biến thể cũng giúp hàng đến đúng nơi có khách của size đó, thay vì nằm yên ở cửa hàng không bán được. Một lần chuyển đúng chỗ có thể cứu cả một mẫu khỏi xả lỗ.",
						"Hệ thống quản lý tồn theo biến thể biến những quan sát này thành báo cáo sẵn có mỗi tuần, để quyết định nhập bổ sung hay đẩy bán được đưa ra sớm, khi hàng còn đang trong mùa.",
					],
					en: [
						"The biggest benefit of tracking turnover by size and colour is that buying money goes to the right place. Within one style, popular sizes sell out early while niche sizes sit — variant data lets you buy deep where demand is and light where it is not.",
						"Review reports style by style: which variants sold out first, which still hold stock after a few weeks. A good style with skewed sizes is usually not a bad style; the buying mix simply did not match your customers.",
						"Variant data also helps transfers between branches, sending stock where customers for that size actually shop instead of leaving it stranded. One well-aimed transfer can save a style from loss-making clearance.",
						"A variant-level inventory system turns these observations into a ready weekly report, so restock or push decisions happen early, while the season is still alive.",
					],
				},
			},
			{
				slug: "thoi-trang-xa-ton-cuoi-mua",
				title: { vi: "Xả tồn cuối mùa có kế hoạch: giảm đúng mẫu, giữ được lãi", en: "Planned end-of-season clearance: mark down the right styles" },
				excerpt: {
					vi: "Giảm giá theo đợt dựa trên tồn kho thật giúp hàng đi nhanh hơn mà không phải giảm sâu toàn bộ cửa hàng.",
					en: "Staged markdowns based on real stock move goods faster without deep discounts across the whole store.",
				},
				body: {
					vi: [
						"Xả tồn tốt không phải là giảm giá mạnh nhất, mà là giảm đúng mẫu vào đúng thời điểm. Làm có kế hoạch, bạn thu hồi vốn sớm để nhập mùa mới, đồng thời giữ giá cho những mẫu vẫn còn sức bán.",
						"Chia hàng tồn thành nhóm: mẫu còn nhiều size–màu và bán chậm thì giảm trước; mẫu còn ít, size đẹp thì giữ giá hoặc chỉ ưu đãi nhẹ; mẫu phối được với hàng mới thì làm combo thay vì giảm thẳng.",
						"Truyền thông cũng nên theo đợt: thông báo bộ sưu tập cuối mùa, cập nhật size còn lại thật trên website để khách quyết nhanh. Khách thấy đúng size của mình còn ít sẽ hành động nhanh hơn một banner giảm giá chung chung.",
						"Khi tồn kho và chương trình giảm giá nằm trong cùng hệ thống, mỗi đợt xả đều có số liệu để rút kinh nghiệm cho mùa sau: mẫu nào, mức giảm nào, thời điểm nào hiệu quả nhất với khách của bạn.",
					],
					en: [
						"Good clearance is not the deepest discount; it is the right style at the right time. Planned well, you recover capital early for the new season while holding price on styles that still sell.",
						"Group the leftovers: styles with many sizes and colours left and slow sales go first; scarce styles in good sizes hold price or get a light offer; pieces that pair with new arrivals become combos instead of straight markdowns.",
						"Communicate in waves too: announce the end-of-season collection and show real remaining sizes on the website so customers decide quickly. Seeing their size nearly gone moves people faster than a generic sale banner.",
						"When inventory and promotions live in one system, every clearance wave leaves data for next season: which styles, discount levels and timing worked best for your customers.",
					],
				},
			},
			{
				slug: "thoi-trang-lookbook-ban-hang",
				title: { vi: "Lookbook không chỉ để ngắm: biến ảnh đẹp thành đơn hàng", en: "A lookbook that sells, not just inspires" },
				excerpt: {
					vi: "Gắn lookbook với sản phẩm, size còn hàng và gợi ý phối đồ giúp khách từ thích chuyển sang mua.",
					en: "Linking lookbook photos to products, available sizes and styling suggestions turns admiration into orders.",
				},
				body: {
					vi: [
						"Khách mua thời trang bằng cảm hứng trước, lý trí sau. Lookbook cho khách thấy bộ đồ hoàn chỉnh trên người thật, và nếu mỗi món trong ảnh đều bấm vào mua được ngay, cảm hứng đó chuyển thành đơn hàng thay vì trôi qua.",
						"Mỗi trang lookbook nên gắn rõ từng món: tên, giá, size–màu còn hàng và món phối cùng. Khách thích cả bộ có thể thêm nhiều món một lúc, giá trị đơn hàng tăng tự nhiên mà không cần ép bán.",
						"Đừng quên thông tin giúp khách tự tin: chiều cao, cân nặng của người mẫu và size đang mặc, chất liệu, hướng dẫn chọn size. Những chi tiết này giảm đổi trả vì mặc không vừa — nỗi đau quen thuộc của bán thời trang online.",
						"Trên website do MER xây, lookbook, sản phẩm và tồn kho biến thể liên kết với nhau sẵn, nên bộ sưu tập mới lên sóng là bán được ngay, không phải đăng ảnh một nơi rồi chốt đơn một nẻo.",
					],
					en: [
						"Fashion is bought on inspiration first and logic second. A lookbook shows the complete outfit on a real person, and when every piece in the photo is one tap from purchase, that inspiration becomes an order instead of drifting away.",
						"Each lookbook page should tag every item clearly: name, price, available sizes and colours, and matching pieces. Customers who love the whole look can add several items at once, lifting order value naturally without pushy selling.",
						"Do not skip confidence-building details: the model's height, weight and worn size, fabric, and size guidance. These reduce returns for poor fit — the familiar pain of selling fashion online.",
						"On a MER-built website, lookbooks, products and variant stock are linked from the start, so a new collection can sell the moment it goes live instead of posting photos in one place and closing orders elsewhere.",
					],
				},
			},
		],
	},
	"my-pham-lam-dep": {
		variant: "lookbook",
		heroNote: {
			vi: "Liệu trình rõ bước, lịch tái mua đúng chu kỳ da, thành viên được chăm như khách quen thân thiết.",
			en: "Clear treatment steps, repurchase timing matched to skin cycles, and members cared for like regulars.",
		},
		benefits: [
			{
				title: { vi: "Khách hiểu liệu trình trước khi mua", en: "Customers understand the routine before buying" },
				body: {
					vi: "Trang liệu trình trình bày từng bước, thứ tự dùng, thời gian thấy thay đổi và sản phẩm đi kèm. Khách mua đúng bộ, dùng đúng cách, kết quả tốt hơn và ít bỏ dở giữa chừng.",
					en: "Routine pages lay out each step, order of use, expected timeline and companion products. Customers buy the right set, use it correctly, see better results and abandon it less.",
				},
			},
			{
				title: { vi: "Nhắc tái mua đúng lúc sắp hết", en: "Repurchase reminders timed to when products run out" },
				body: {
					vi: "Theo chu kỳ dùng của từng sản phẩm, hệ thống nhắc khách trước khi chai cũ cạn. Khách không bị đứt quãng chăm da, shop giữ được doanh thu lặp lại một cách tự nhiên.",
					en: "Based on each product's usage cycle, the system reminds customers before the bottle runs dry. Routines stay unbroken and repeat revenue arrives naturally.",
				},
			},
			{
				title: { vi: "Thành viên được ghi nhớ và ưu đãi đúng người", en: "Members remembered, offers sent to the right people" },
				body: {
					vi: "Lịch sử mua, loại da, sản phẩm đang dùng và điểm tích lũy nằm trong hồ sơ thành viên. Ưu đãi sinh nhật, quà tặng mẫu thử hay chương trình riêng được gửi đúng nhóm khách quan tâm.",
					en: "Purchase history, skin type, current products and loyalty points live in the member profile. Birthday offers, samples and private programmes reach exactly the customers who care.",
				},
			},
		],
		pains: [
			{
				vi: "Khách mua một sản phẩm lẻ, dùng không đúng thứ tự hoặc thiếu bước, da không cải thiện rồi kết luận sản phẩm không hợp.",
				en: "Customers buy a single product, use it out of order or skip steps, see no improvement and conclude the product does not suit them.",
			},
			{
				vi: "Khách dùng hết mà quên mua lại, hoặc mua nơi khác vì shop không nhắc; doanh thu tái mua — phần bền nhất của ngành — bị bỏ trôi.",
				en: "Customers run out and forget to repurchase, or buy elsewhere because nobody reminded them; repeat revenue, the most durable part of this business, slips away.",
			},
			{
				vi: "Tư vấn qua tin nhắn rời rạc, nhân viên đổi ca là mất ngữ cảnh: khách đã dùng gì, da phản ứng ra sao không ai nắm rõ.",
				en: "Advice scattered across chat threads loses context at every shift change: what the customer used and how their skin reacted, nobody fully knows.",
			},
		],
		solutions: [
			{
				vi: "Trang liệu trình theo vấn đề da và theo bước dùng, bán theo bộ kèm hướng dẫn rõ ràng, khách mới cũng tự bắt đầu được mà không cần hỏi nhiều.",
				en: "Routine pages by skin concern and step, sold as guided sets, so new customers can start on their own without many questions.",
			},
			{
				vi: "Chu kỳ tái mua theo từng sản phẩm, nhắc tự động kèm gợi ý bổ sung bước còn thiếu; khách đặt lại chỉ với vài thao tác từ tin nhắc.",
				en: "Per-product repurchase cycles with automatic reminders and suggestions for missing steps; reordering takes a few taps from the reminder.",
			},
			{
				vi: "Hồ sơ khách hàng lưu loại da, liệu trình đang theo và lịch sử tư vấn, để bất kỳ nhân viên nào cũng tiếp nối được cuộc trò chuyện một cách nhất quán.",
				en: "Customer profiles store skin type, current routine and advice history, so any staff member can continue the conversation consistently.",
			},
		],
		checklist: [
			{ vi: "Đã có trang liệu trình theo vấn đề da, rõ từng bước dùng chưa?", en: "Are there routine pages by skin concern with clear steps?" },
			{ vi: "Mỗi sản phẩm đã gắn chu kỳ tái mua dự kiến chưa?", en: "Does each product carry an expected repurchase cycle?" },
			{ vi: "Hồ sơ thành viên có lưu loại da và sản phẩm đang dùng không?", en: "Do member profiles store skin type and current products?" },
			{ vi: "Nhắc tái mua và ưu đãi thành viên có gửi tự động không?", en: "Are repurchase reminders and member offers sent automatically?" },
			{ vi: "Khách đặt lịch tư vấn da trực tuyến được chưa?", en: "Can customers book a skin consultation online?" },
		],
		tool: "booking",
		toolTitle: { vi: "Ước tính lịch hẹn tư vấn & tái mua", en: "Estimate consultations and repurchases" },
		toolNote: {
			vi: "Nhập số khách thành viên, chu kỳ tái mua trung bình và số lịch tư vấn mỗi tuần để hình dung lượng chăm sóc cần chuẩn bị. Đây là ước tính tham khảo, hãy đối chiếu với dữ liệu bán hàng thật của shop.",
			en: "Enter your member count, average repurchase cycle and weekly consultations to picture the care workload to prepare. This is a rough estimate; compare it with your real sales data.",
		},
		sideTitle: { vi: "Góc chăm da & giữ khách mỹ phẩm", en: "Skin care and keeping beauty customers" },
		articles: [
			{
				slug: "my-pham-lich-tai-mua",
				title: { vi: "Lịch tái mua: nhắc đúng lúc để khách không đứt quãng chăm da", en: "Repurchase timing: remind before the routine breaks" },
				excerpt: {
					vi: "Mỗi sản phẩm có chu kỳ dùng riêng; nhắc trước khi hết giúp khách duy trì kết quả và shop giữ doanh thu lặp lại.",
					en: "Every product has its own usage cycle; reminding before it runs out keeps results going and repeat revenue steady.",
				},
				body: {
					vi: [
						"Chăm da hiệu quả nhờ đều đặn, và điều làm khách bỏ dở nhiều nhất là hết sản phẩm mà chưa kịp mua lại. Nhắc tái mua đúng lúc giúp khách giữ nhịp liệu trình, còn shop có doanh thu lặp lại ổn định mà không cần giảm giá sâu.",
						"Mỗi sản phẩm nên có chu kỳ dự kiến riêng: sữa rửa mặt dùng hằng ngày khác với mặt nạ dùng vài lần mỗi tuần. Dựa trên ngày mua và chu kỳ đó, tin nhắc đến trước khi sản phẩm cạn vài ngày là vừa đẹp.",
						"Nội dung nhắc nên hữu ích chứ không chỉ bán hàng: hỏi thăm da dạo này thế nào, gợi ý điều chỉnh bước dùng, rồi mới kèm nút đặt lại nhanh. Khách cảm thấy được chăm sóc sẽ quay lại lâu hơn khách chỉ nhận mã giảm giá.",
						"Khi chu kỳ tái mua và hồ sơ thành viên nằm trong cùng hệ thống, việc nhắc diễn ra tự động và đúng người. Nhân viên dành thời gian cho tư vấn chất lượng thay vì dò danh sách khách bằng tay.",
					],
					en: [
						"Skin care works through consistency, and the most common reason customers quit is running out before reordering. A well-timed reminder keeps their routine on track and gives your shop steady repeat revenue without deep discounts.",
						"Each product deserves its own expected cycle: a daily cleanser differs from a mask used a few times a week. Based on purchase date and that cycle, a reminder a few days before the product runs out lands perfectly.",
						"The reminder should be helpful, not just salesy: ask how their skin has been, suggest a small adjustment, then include a quick reorder button. Customers who feel cared for stay longer than customers who only receive discount codes.",
						"When repurchase cycles and member profiles live in one system, reminders go out automatically to the right people. Staff spend time on quality advice instead of manually scanning customer lists.",
					],
				},
			},
			{
				slug: "my-pham-cham-da-theo-mua",
				title: { vi: "Chăm da theo mùa: gợi ý đúng lúc khách đang cần", en: "Seasonal skin care: suggest what customers need right now" },
				excerpt: {
					vi: "Da thay đổi theo thời tiết; nội dung và liệu trình theo mùa giúp khách điều chỉnh đúng và mua đúng sản phẩm.",
					en: "Skin changes with the weather; seasonal content and routines help customers adjust and buy the right products.",
				},
				body: {
					vi: [
						"Khi thời tiết chuyển mùa, da khách cũng đổi theo: khô hơn, nhạy cảm hơn hoặc đổ dầu nhiều hơn. Shop nào gợi ý cách điều chỉnh đúng thời điểm sẽ được khách tin tưởng và chọn mua, thay vì tự mày mò rồi mua sai.",
						"Hãy chuẩn bị nội dung theo mùa gắn với liệu trình cụ thể: mùa hanh khô tăng dưỡng ẩm và giảm tần suất tẩy da chết, mùa nắng nóng chú trọng chống nắng và làm sạch dịu nhẹ. Mỗi gợi ý nên dẫn thẳng tới sản phẩm phù hợp.",
						"Tránh hứa hẹn quá mức về kết quả. Nói rõ sản phẩm hỗ trợ điều gì, dùng bao lâu thường thấy thay đổi và trường hợp nào nên gặp chuyên gia da liễu. Sự trung thực này xây dựng uy tín dài hạn cho thương hiệu mỹ phẩm.",
						"Website có sẵn trang liệu trình theo mùa và hồ sơ thành viên sẽ giúp bạn gửi gợi ý đúng nhóm da, đúng thời điểm, biến kiến thức chăm da thành doanh thu một cách tự nhiên và bền vững.",
					],
					en: [
						"When the weather turns, customers' skin turns with it: drier, more sensitive or oilier. The shop that suggests adjustments at the right moment earns trust and the purchase, instead of leaving customers to guess and buy wrong.",
						"Prepare seasonal content tied to concrete routines: dry seasons call for more moisture and gentler exfoliation, hot sunny months for sun protection and mild cleansing. Each suggestion should lead straight to suitable products.",
						"Avoid overpromising results. State clearly what a product supports, how long change usually takes, and when to see a dermatologist. That honesty builds long-term credibility for a beauty brand.",
						"A website with seasonal routine pages and member profiles lets you send the right suggestion to the right skin type at the right time, turning skin-care knowledge into natural, durable revenue.",
					],
				},
			},
			{
				slug: "my-pham-thanh-vien-va-lieu-trinh",
				title: { vi: "Thành viên và liệu trình: ghi nhớ để chăm khách như người quen", en: "Members and routines: remember customers like regulars" },
				excerpt: {
					vi: "Lưu loại da, liệu trình đang theo và lịch sử mua giúp mỗi lần tư vấn đều tiếp nối đúng chỗ khách đang ở.",
					en: "Storing skin type, current routine and purchase history makes every consultation continue exactly where the customer left off.",
				},
				body: {
					vi: [
						"Khách mỹ phẩm trung thành vì cảm giác được hiểu. Khi shop nhớ loại da, sản phẩm đang dùng và điều khách từng phản hồi, mỗi lần tư vấn đều chính xác và thân thiện như gặp lại người quen.",
						"Hồ sơ thành viên nên ghi những điều thật sự dùng được: loại da và vấn đề đang quan tâm, liệu trình hiện tại, sản phẩm từng không hợp, điểm tích lũy và dịp đặc biệt. Ít nhưng đúng còn hơn nhiều mà không ai đọc.",
						"Từ hồ sơ đó, ưu đãi trở nên có ý nghĩa: mẫu thử của dòng mới hợp loại da, quà sinh nhật, hay lời mời trải nghiệm liệu trình nâng cao. Khách nhận đúng thứ mình quan tâm sẽ ít cảm thấy bị làm phiền bởi quảng cáo.",
						"Hệ thống thành viên gắn với bán hàng và đặt lịch tư vấn giúp mọi thông tin cập nhật tự động sau mỗi đơn. Đội ngũ của bạn chỉ cần tập trung vào phần con người nhất: lắng nghe và tư vấn tử tế.",
					],
					en: [
						"Beauty customers stay loyal because they feel understood. When your shop remembers their skin type, current products and past feedback, every consultation feels accurate and familiar, like meeting a regular.",
						"A member profile should store what is genuinely useful: skin type and concerns, current routine, products that did not suit them, loyalty points and special occasions. A little accurate data beats a lot nobody reads.",
						"From that profile, offers become meaningful: a sample of a new line matched to their skin, a birthday gift, or an invitation to try an advanced routine. Customers receiving what they actually care about feel far less spammed.",
						"A membership system connected to sales and consultation booking updates everything automatically after each order. Your team can focus on the most human part: listening and advising well.",
					],
				},
			},
		],
	},
	"salon-spa": {
		variant: "booking",
		heroNote: {
			vi: "Đặt lịch rõ giờ, liệu trình rõ buổi, nhắc hẹn đúng lúc — khách đến đều, giường và ghế không trống phí.",
			en: "Clear appointment times, clear treatment sessions, reminders at the right moment — steady arrivals, no wasted beds or chairs.",
		},
		benefits: [
			{
				title: { vi: "Khách đặt lịch mọi lúc, không chờ giờ mở cửa", en: "Customers book anytime, without waiting for opening hours" },
				body: {
					vi: "Khách chọn dịch vụ, kỹ thuật viên và khung giờ còn trống ngay trên điện thoại, kể cả buổi tối khi họ rảnh nhất để nghĩ đến việc chăm sóc bản thân.",
					en: "Customers choose a service, therapist and available slot right on their phone, including evenings when they finally have time to think about self-care.",
				},
			},
			{
				title: { vi: "Lịch hẹn đầy đều, ít khoảng trống lãng phí", en: "A fuller, more even appointment book" },
				body: {
					vi: "Nhìn thấy toàn bộ lịch theo ngày và theo nhân viên giúp xếp lịch khít nhau hợp lý, lấp khoảng trống bằng khách chờ và tránh trùng lịch gây chờ đợi.",
					en: "Seeing the full schedule by day and staff member helps you pack appointments sensibly, fill gaps from a waitlist and avoid double-bookings that make people wait.",
				},
			},
			{
				title: { vi: "Liệu trình nhiều buổi được theo dõi đến cùng", en: "Multi-session treatments tracked to completion" },
				body: {
					vi: "Số buổi đã dùng, buổi còn lại và lịch hẹn tiếp theo nằm trong hồ sơ khách. Khách đi đủ liệu trình thì kết quả tốt hơn, và họ quay lại mua tiếp vì thấy rõ hiệu quả.",
					en: "Sessions used, sessions remaining and the next appointment live in the customer profile. Completing a full course delivers better results, and visible progress brings customers back.",
				},
			},
		],
		pains: [
			{
				vi: "Đặt lịch qua điện thoại và tin nhắn rải rác, dễ trùng giờ, quên ghi, hoặc khách đến nơi mới biết kỹ thuật viên mình quen đang bận.",
				en: "Bookings scattered across calls and chats easily double up, get forgotten, or leave customers arriving to find their usual therapist busy.",
			},
			{
				vi: "Khách đặt rồi không đến, giường và nhân viên ngồi chờ trong khi khách khác bị từ chối vì tưởng đã kín lịch.",
				en: "No-shows leave beds and staff idle while other customers were turned away because the schedule looked full.",
			},
			{
				vi: "Liệu trình nhiều buổi theo dõi bằng thẻ giấy hoặc trí nhớ, khách quên còn mấy buổi, spa cũng không nhắc được buổi tiếp theo.",
				en: "Multi-session courses tracked on paper cards or memory mean customers forget remaining sessions and the spa cannot prompt the next visit.",
			},
		],
		solutions: [
			{
				vi: "Đặt lịch trực tuyến theo dịch vụ, thời lượng và nhân viên thật, tự chặn trùng giờ và xác nhận ngay cho khách sau khi đặt.",
				en: "Online booking by real service, duration and staff member, automatically preventing overlaps and confirming instantly.",
			},
			{
				vi: "Nhắc hẹn trước giờ đến kèm nút xác nhận hoặc đổi lịch; khách hủy sớm thì khung giờ tự mở lại cho khách đang chờ.",
				en: "Reminders before the appointment with confirm or reschedule options; early cancellations reopen the slot for waitlisted customers.",
			},
			{
				vi: "Quản lý gói liệu trình theo buổi trong hồ sơ khách, tự trừ buổi sau mỗi lần dùng và gợi ý đặt buổi tiếp theo ngay khi khách ra về.",
				en: "Session packages managed in the customer profile, deducted automatically after each visit, with the next session suggested before the customer leaves.",
			},
		],
		checklist: [
			{ vi: "Khách đặt lịch theo dịch vụ và kỹ thuật viên trực tuyến được chưa?", en: "Can customers book online by service and therapist?" },
			{ vi: "Lịch có tự chặn trùng giờ và xác nhận ngay không?", en: "Does the schedule prevent overlaps and confirm instantly?" },
			{ vi: "Đã có nhắc hẹn kèm xác nhận hoặc đổi lịch chưa?", en: "Are reminders sent with confirm or reschedule options?" },
			{ vi: "Gói liệu trình có theo dõi số buổi còn lại cho từng khách không?", en: "Are remaining sessions tracked per customer?" },
			{ vi: "Có danh sách khách chờ để lấp khung giờ trống không?", en: "Is there a waitlist to fill empty slots?" },
		],
		tool: "booking",
		toolTitle: { vi: "Ước tính lịch hẹn trong tuần", en: "Estimate your weekly appointments" },
		toolNote: {
			vi: "Nhập số giường/ghế, giờ mở cửa và thời lượng dịch vụ trung bình để hình dung sức chứa lịch hẹn mỗi tuần. Đây là ước tính tham khảo; lịch thật còn phụ thuộc nhân sự và thói quen khách của bạn.",
			en: "Enter your beds or chairs, opening hours and average service duration to picture weekly booking capacity. This is a rough estimate; the real schedule also depends on staffing and customer habits.",
		},
		sideTitle: { vi: "Góc vận hành salon & spa", en: "Running a salon or spa, in practice" },
		articles: [
			{
				slug: "salon-spa-giam-khach-khong-den",
				title: { vi: "Giảm khách đặt rồi không đến mà không làm khách khó chịu", en: "Reducing no-shows without annoying customers" },
				excerpt: {
					vi: "Nhắc hẹn đúng lúc, đổi lịch dễ dàng và chính sách rõ ràng giúp lịch hẹn đáng tin hơn cho cả hai phía.",
					en: "Well-timed reminders, easy rescheduling and clear policies make appointments reliable for both sides.",
				},
				body: {
					vi: [
						"Mỗi khung giờ trống vì khách không đến là doanh thu mất đi và nhân viên ngồi chờ. Giảm được tình trạng này, lịch hẹn của bạn đầy đều hơn, khách thật sự muốn đến cũng có chỗ, và đội ngũ bớt cảm giác bị hụt hẫng.",
						"Phần lớn khách không đến vì quên hoặc bận đột xuất, không phải vì thiếu thiện chí. Nhắc hẹn trước một ngày và trước vài giờ, kèm nút xác nhận hoặc đổi lịch chỉ một chạm, giải quyết được đa số trường hợp một cách nhẹ nhàng.",
						"Với dịch vụ dài hoặc giờ vàng cuối tuần, chính sách đặt cọc hoặc hủy trước một mốc thời gian nên được nói rõ ngay khi đặt. Minh bạch từ đầu giúp khách cân nhắc kỹ và tôn trọng khung giờ đã giữ cho họ.",
						"Khi đặt lịch, nhắc hẹn và danh sách chờ nằm trong cùng hệ thống, khung giờ vừa trống sẽ được mời tới khách đang chờ. Lịch của bạn tự lấp lại thay vì trống đến hết ngày.",
					],
					en: [
						"Every slot emptied by a no-show is lost revenue and idle staff. Reducing them makes your book fuller and steadier, gives genuinely keen customers a place, and spares the team that deflated feeling.",
						"Most no-shows happen because people forget or get caught up, not from bad intent. A reminder the day before and again a few hours ahead, with one-tap confirm or reschedule, resolves most cases gently.",
						"For long services or prime weekend hours, a deposit or cancellation cutoff should be stated clearly at booking. Transparency upfront helps customers commit thoughtfully and respect the slot held for them.",
						"When booking, reminders and the waitlist live in one system, a freed slot is offered to waiting customers automatically. Your schedule refills itself instead of staying empty all day.",
					],
				},
			},
			{
				slug: "salon-spa-nhac-hen-va-xac-nhan",
				title: { vi: "Nhắc hẹn và xác nhận: chi tiết nhỏ, lịch hẹn chắc chắn hơn", en: "Reminders and confirmations: a small detail, a surer schedule" },
				excerpt: {
					vi: "Một tin nhắc đúng lúc kèm thông tin cần chuẩn bị giúp khách đến đúng giờ và trải nghiệm trọn vẹn hơn.",
					en: "A well-timed reminder with preparation notes helps customers arrive on time and enjoy the full experience.",
				},
				body: {
					vi: [
						"Khách đến đúng giờ, chuẩn bị đúng cách thì buổi chăm sóc bắt đầu suôn sẻ và kết thúc trọn vẹn. Tin nhắc hẹn tốt làm được cả hai việc đó mà không tốn thêm nhân sự gọi điện từng người.",
						"Nội dung nhắc nên gồm giờ hẹn, dịch vụ, kỹ thuật viên, địa chỉ và lưu ý chuẩn bị riêng cho dịch vụ đó, ví dụ đến sớm vài phút hoặc tránh trang điểm đậm trước buổi chăm da. Ngắn gọn, rõ ràng, thân thiện là đủ.",
						"Đừng nhắc quá nhiều lần. Một tin xác nhận khi đặt, một tin nhắc trước ngày hẹn và một tin ngắn trước giờ đến là nhịp hợp lý với hầu hết khách. Cho khách chọn kênh nhận nhắc cũng là một điểm cộng về trải nghiệm.",
						"Hệ thống đặt lịch tự động gửi những tin này theo đúng mốc, ghi nhận khách đã xác nhận hay xin đổi lịch, để lễ tân chỉ xử lý các trường hợp thật sự cần con người can thiệp.",
					],
					en: [
						"Customers who arrive on time and prepared start smoothly and finish with the full experience. A good reminder achieves both without staff phoning everyone individually.",
						"The reminder should include the time, service, therapist, address and preparation notes specific to that service, such as arriving a few minutes early or avoiding heavy makeup before a facial. Short, clear and friendly is enough.",
						"Do not over-remind. A confirmation at booking, one reminder the day before and a short note before the appointment suits most customers. Letting them choose the reminder channel is another experience plus.",
						"An automated booking system sends these at the right moments and records confirmations or reschedule requests, so reception only handles cases that truly need a human touch.",
					],
				},
			},
			{
				slug: "salon-spa-lieu-trinh-nhieu-buoi",
				title: { vi: "Liệu trình nhiều buổi: theo dõi rõ để khách đi đến cùng", en: "Multi-session treatments: track clearly so customers finish" },
				excerpt: {
					vi: "Biết rõ buổi đã dùng, buổi còn lại và lịch buổi tiếp theo giúp khách đạt kết quả và quay lại đều đặn.",
					en: "Knowing sessions used, sessions left and the next appointment helps customers get results and return steadily.",
				},
				body: {
					vi: [
						"Nhiều dịch vụ làm đẹp cần đủ liệu trình mới thấy kết quả rõ. Khi khách được theo dõi và nhắc buổi tiếp theo đều đặn, họ đi đến cùng, hài lòng với kết quả và sẵn sàng mua liệu trình tiếp theo hoặc giới thiệu bạn bè.",
						"Mỗi gói liệu trình nên hiển thị rõ cho cả khách và spa: tổng số buổi, đã dùng bao nhiêu, còn lại bao nhiêu, hạn sử dụng và ghi chú tiến triển sau mỗi buổi. Minh bạch này tạo niềm tin, nhất là với gói giá trị cao.",
						"Thời điểm vàng để đặt buổi tiếp theo là ngay khi khách vừa xong buổi hôm nay và đang hài lòng. Lễ tân hoặc hệ thống gợi ý khung giờ phù hợp với khoảng cách liệu trình khuyến nghị, khách chỉ cần gật đầu.",
						"Quản lý liệu trình trong cùng hệ thống đặt lịch giúp mọi thứ liền mạch: đặt buổi, trừ buổi, nhắc hẹn và báo cáo khách sắp hết gói để chăm sóc tiếp nối, không cần thẻ giấy hay bảng tính rời.",
					],
					en: [
						"Many beauty services need a full course before results show clearly. When customers are tracked and prompted for the next session, they finish the course, love the outcome, and happily buy the next one or refer friends.",
						"Each package should be transparent to both customer and spa: total sessions, used, remaining, expiry and progress notes after each visit. That clarity builds trust, especially for higher-value packages.",
						"The golden moment to book the next session is right after today's visit, while the customer is happy. Reception or the system suggests slots matching the recommended interval, and the customer only needs to say yes.",
						"Managing packages inside the booking system keeps everything connected: scheduling, session deduction, reminders and reports on customers nearing the end of a package, with no paper cards or scattered spreadsheets.",
					],
				},
			},
		],
	},
	"me-va-be": {
		variant: "catalog",
		heroNote: {
			vi: "Chọn đồ theo tháng tuổi của bé, an toàn đặt lên trước, combo theo giai đoạn giúp mẹ mua một lần đủ dùng.",
			en: "Shop by your baby's age in months, safety first, with stage-based combos so mothers buy once and have enough.",
		},
		benefits: [
			{
				title: { vi: "Mẹ tìm đúng đồ theo độ tuổi của bé", en: "Mothers find the right items for their baby's age" },
				body: {
					vi: "Danh mục lọc theo tháng tuổi, cân nặng và giai đoạn phát triển giúp mẹ không phải đoán size hay độ phù hợp, đặc biệt với những món mua lần đầu.",
					en: "Catalogues filtered by age in months, weight and developmental stage spare mothers from guessing sizes or suitability, especially for first-time purchases.",
				},
			},
			{
				title: { vi: "Thông tin an toàn rõ ràng, mẹ yên tâm chọn", en: "Clear safety information mothers can trust" },
				body: {
					vi: "Chất liệu, độ tuổi khuyến nghị, hướng dẫn sử dụng và lưu ý an toàn hiển thị ngay trên trang sản phẩm. Mẹ quyết định nhanh hơn vì mọi điều cần biết đều ở một chỗ.",
					en: "Materials, recommended age, usage guidance and safety notes appear right on the product page. Decisions come faster because everything needed is in one place.",
				},
			},
			{
				title: { vi: "Combo theo giai đoạn, mua đủ mà không thừa", en: "Stage-based combos: enough, without excess" },
				body: {
					vi: "Combo sơ sinh, ăn dặm hay đi học được đóng gói theo nhu cầu thật của từng giai đoạn, kèm gợi ý số lượng theo tháng tuổi để mẹ không mua thiếu rồi phải đặt lẻ nhiều lần.",
					en: "Newborn, weaning or first-school combos are packed around each stage's real needs, with quantity guidance by age so mothers avoid shortages and repeated small orders.",
				},
			},
		],
		pains: [
			{
				vi: "Danh mục hàng nghìn món nhưng mẹ không biết món nào hợp tháng tuổi của bé, hỏi tư vấn chờ lâu trong khi bé cần dùng ngay.",
				en: "Thousands of items, yet mothers cannot tell what suits their baby's age; waiting for advice while the baby needs it now is stressful.",
			},
			{
				vi: "Thông tin chất liệu và an toàn nằm rải rác hoặc thiếu hẳn, mẹ đắn đo không dám mua, nhất là với đồ dùng trực tiếp cho bé sơ sinh.",
				en: "Material and safety information is scattered or missing, so mothers hesitate to buy, especially items used directly on newborns.",
			},
			{
				vi: "Mua lẻ từng món dễ thiếu hoặc trùng, đến giai đoạn mới lại phải tìm lại từ đầu vì shop không gợi ý theo quá trình lớn lên của bé.",
				en: "Buying item by item leads to gaps or duplicates, and each new stage means starting the search over because the shop does not guide by the baby's growth.",
			},
		],
		solutions: [
			{
				vi: "Bộ lọc theo tháng tuổi, cân nặng, giai đoạn và nhu cầu, kèm trang hướng dẫn chọn đồ cho từng mốc phát triển để mẹ tự chọn đúng.",
				en: "Filters by age in months, weight, stage and need, plus buying guides for each developmental milestone so mothers choose correctly on their own.",
			},
			{
				vi: "Chuẩn hóa thông tin sản phẩm: chất liệu, độ tuổi khuyến nghị, cách dùng, cách vệ sinh và lưu ý an toàn, hiển thị nhất quán cho mọi món.",
				en: "Standardised product information: materials, recommended age, usage, cleaning and safety notes, shown consistently for every item.",
			},
			{
				vi: "Combo theo giai đoạn và nhắc mua lại đồ tiêu hao theo chu kỳ, gắn với hồ sơ bé để gợi ý luôn khớp tháng tuổi hiện tại.",
				en: "Stage combos and consumable repurchase reminders tied to the baby's profile, so suggestions always match the current age.",
			},
		],
		checklist: [
			{ vi: "Danh mục lọc theo tháng tuổi và giai đoạn của bé được chưa?", en: "Can the catalogue filter by baby's age and stage?" },
			{ vi: "Mỗi sản phẩm có chất liệu, độ tuổi khuyến nghị và lưu ý an toàn không?", en: "Does each product show materials, recommended age and safety notes?" },
			{ vi: "Đã có combo theo giai đoạn sơ sinh, ăn dặm, đi học chưa?", en: "Are there combos for newborn, weaning and school stages?" },
			{ vi: "Có nhắc mua lại đồ tiêu hao theo chu kỳ không?", en: "Are consumable repurchase reminders in place?" },
			{ vi: "Hồ sơ bé có lưu tháng tuổi để gợi ý đúng giai đoạn không?", en: "Does the baby profile store age for stage-matched suggestions?" },
		],
		tool: "stock",
		toolTitle: { vi: "Kiểm tra tồn kho theo độ tuổi", en: "Check stock by age group" },
		toolNote: {
			vi: "Nhập số nhóm độ tuổi, số sản phẩm và lượng tồn để ước tính mức độ phủ hàng cho từng giai đoạn của bé. Đây là ước tính tham khảo, nên đối chiếu với báo cáo bán hàng thật của shop.",
			en: "Enter your age groups, product count and stock levels to estimate coverage for each baby stage. This is a rough estimate; compare it with your real sales reports.",
		},
		sideTitle: { vi: "Góc đồng hành cùng mẹ và bé", en: "Alongside mothers and babies" },
		articles: [
			{
				slug: "me-be-chon-do-theo-thang-tuoi",
				title: { vi: "Chọn đồ theo tháng tuổi: đúng giai đoạn, bé dùng thoải mái hơn", en: "Choosing by age in months: right stage, happier baby" },
				excerpt: {
					vi: "Mỗi mốc tháng tuổi có nhu cầu riêng; chọn đúng giai đoạn giúp bé thoải mái và mẹ đỡ mua thừa.",
					en: "Each age milestone has its own needs; choosing for the right stage keeps babies comfortable and mothers from overbuying.",
				},
				body: {
					vi: [
						"Bé lớn nhanh theo tháng, và đồ dùng đúng giai đoạn làm khác biệt rõ rệt: quần áo vừa vặn, đồ chơi hợp khả năng vận động, dụng cụ ăn uống hợp kỹ năng của bé. Mẹ chọn đúng ngay từ đầu sẽ đỡ đổi trả và đỡ mua thừa.",
						"Hãy tổ chức danh mục theo các mốc mẹ thường nghĩ tới: sơ sinh, vài tháng đầu, giai đoạn ăn dặm, tập đi và chuẩn bị đi học. Mỗi mốc kèm hướng dẫn ngắn gọn về món cần thiết và món có thể chờ, để mẹ ưu tiên ngân sách hợp lý.",
						"Đừng quên cân nặng và chiều cao bên cạnh tháng tuổi, nhất là với quần áo, bỉm và giày dép. Bảng size rõ ràng kèm cách đo đơn giản giúp mẹ chọn đúng ngay cả khi bé lớn nhanh hơn bạn cùng tuổi.",
						"Khi hồ sơ bé lưu tháng tuổi trong hệ thống, gợi ý sản phẩm và combo tự cập nhật theo quá trình lớn lên. Mẹ cảm thấy shop đồng hành thật sự, và đó là lý do họ quay lại qua nhiều giai đoạn.",
					],
					en: [
						"Babies grow month by month, and stage-appropriate items make a real difference: clothes that fit, toys matched to motor skills, feeding tools matched to ability. Choosing right first time means fewer returns and less overbuying.",
						"Organise the catalogue around milestones mothers think in: newborn, early months, weaning, first steps and preparing for school. Each milestone gets a short guide to essentials versus can-wait items, helping mothers prioritise budget sensibly.",
						"Remember weight and height alongside age, especially for clothes, diapers and shoes. Clear size charts with simple measuring guidance help mothers choose correctly even when their baby grows faster than peers.",
						"When the baby's age lives in the system profile, product and combo suggestions update as the child grows. Mothers feel genuinely accompanied, and that is why they return across many stages.",
					],
				},
			},
			{
				slug: "me-be-an-toan-san-pham-cho-be",
				title: { vi: "An toàn sản phẩm cho bé: thông tin rõ ràng là niềm tin của mẹ", en: "Baby product safety: clear information is a mother's trust" },
				excerpt: {
					vi: "Chất liệu, độ tuổi khuyến nghị và hướng dẫn dùng minh bạch giúp mẹ yên tâm và shop xây uy tín lâu dài.",
					en: "Transparent materials, recommended ages and usage guidance reassure mothers and build lasting shop credibility.",
				},
				body: {
					vi: [
						"Với đồ cho bé, mẹ mua niềm tin trước khi mua sản phẩm. Thông tin an toàn đầy đủ và dễ hiểu giúp mẹ quyết định yên tâm, đồng thời giảm câu hỏi lặp lại cho đội tư vấn và giảm đổi trả vì dùng sai cách.",
						"Mỗi sản phẩm nên ghi rõ chất liệu, độ tuổi hoặc cân nặng khuyến nghị, cách sử dụng, cách vệ sinh và những lưu ý cần tránh. Nếu sản phẩm có chứng nhận hoặc tiêu chuẩn áp dụng, hãy nêu đúng tên và phạm vi, không nói chung chung.",
						"Hãy trung thực về giới hạn: món nào cần người lớn giám sát khi dùng, món nào không phù hợp cho bé dưới một độ tuổi nhất định. Sự thẳng thắn này không làm giảm doanh số; nó làm tăng uy tín và khách quay lại.",
						"Chuẩn hóa các trường thông tin an toàn trong hệ thống quản trị sản phẩm giúp mọi món hàng đều đầy đủ như nhau, kể cả khi danh mục lên tới hàng nghìn sản phẩm và nhiều nhân viên cùng nhập liệu.",
					],
					en: [
						"For baby goods, mothers buy trust before they buy the product. Complete, easy-to-understand safety information helps them decide with confidence, cuts repetitive questions for your team and reduces returns from misuse.",
						"Each product should state materials, recommended age or weight, how to use it, how to clean it and what to avoid. If a product carries a certification or standard, name it precisely with its scope instead of speaking vaguely.",
						"Be honest about limits: which items need adult supervision, which are unsuitable below a certain age. That frankness does not reduce sales; it raises credibility and brings customers back.",
						"Standardising safety fields in the product management system keeps every item equally complete, even with thousands of products and many staff entering data.",
					],
				},
			},
			{
				slug: "me-be-combo-theo-giai-doan",
				title: { vi: "Combo theo giai đoạn: mẹ mua một lần, đủ dùng cả mốc", en: "Stage combos: buy once, covered for the whole milestone" },
				excerpt: {
					vi: "Đóng gói nhu cầu của từng giai đoạn thành combo giúp mẹ tiết kiệm thời gian và shop tăng giá trị đơn hàng tự nhiên.",
					en: "Packing each stage's needs into a combo saves mothers time and lifts order value naturally.",
				},
				body: {
					vi: [
						"Mẹ bỉm sữa thiếu thời gian hơn thiếu tiền. Combo theo giai đoạn gom sẵn những món cần thiết của một mốc phát triển, mẹ chỉ cần kiểm tra và đặt một lần, thay vì tìm từng món giữa hàng nghìn sản phẩm.",
						"Combo tốt cần có lý do rõ ràng cho từng món và số lượng gợi ý theo tháng tuổi, ví dụ đồ tiêu hao dùng trong bao lâu. Cho mẹ tùy chỉnh thêm bớt món trong combo sẽ tăng cảm giác chủ động và giảm món thừa không dùng tới.",
						"Giá combo nên minh bạch so với mua lẻ, và ưu đãi nằm ở sự tiện lợi cùng một phần tiết kiệm hợp lý. Ép mua kèm món không liên quan chỉ làm mẹ mất niềm tin vào các combo sau.",
						"Trên hệ thống bán hàng, combo gắn với tồn kho từng món thành phần và hồ sơ tháng tuổi của bé, nên gợi ý luôn đúng giai đoạn và không bán combo khi một món trong đó đã hết hàng.",
					],
					en: [
						"Mothers of young babies lack time more than money. A stage combo gathers a milestone's essentials in advance, so a mother checks and orders once instead of hunting item by item through thousands of products.",
						"A good combo explains why each item is included and suggests quantities by age, such as how long consumables last. Letting mothers add or remove items increases their sense of control and reduces unused extras.",
						"Combo pricing should be transparent against buying separately, with the offer resting on convenience plus a reasonable saving. Forcing unrelated add-ons only erodes trust in future combos.",
						"In the sales system, combos link to each component's stock and the baby's age profile, so suggestions always match the stage and a combo never sells when one of its items is out of stock.",
					],
				},
			},
		],
	},
	"sach-van-phong-pham": {
		variant: "catalog",
		heroNote: {
			vi: "Danh mục lớn mà tìm vẫn nhanh, đơn trường học và doanh nghiệp rõ định mức, báo giá gọn trong một lần gửi.",
			en: "A large catalogue that still searches fast, with school and business orders clear on quotas and quotes sent in one go.",
		},
		benefits: [
			{
				title: { vi: "Danh mục lớn nhưng tìm món trong vài giây", en: "A large catalogue, found in seconds" },
				body: {
					vi: "Tìm kiếm theo tên, mã, thương hiệu và nhu cầu sử dụng, lọc theo cấp học, phòng ban hay mục đích. Khách gõ không dấu hay viết tắt vẫn ra đúng món cần mua.",
					en: "Search by name, code, brand and use case, filtered by school level, department or purpose. Typing without diacritics or with abbreviations still finds the right item.",
				},
			},
			{
				title: { vi: "Đơn trường học, doanh nghiệp theo định mức rõ ràng", en: "School and business orders with clear quotas" },
				body: {
					vi: "Danh sách mua theo lớp, theo phòng ban hoặc theo kỳ được lưu sẵn, số lượng và ngân sách hiển thị rõ. Người phụ trách duyệt nhanh, kế toán đối chiếu dễ.",
					en: "Purchase lists by class, department or period are saved in advance, with quantities and budget clearly shown. Approvers decide fast and accounting reconciles easily.",
				},
			},
			{
				title: { vi: "Báo giá sỉ nhanh, biên lợi nhuận nhìn thấy trước", en: "Fast bulk quotes, margin visible upfront" },
				body: {
					vi: "Giá theo bậc số lượng và chiết khấu theo khách hàng được tính sẵn khi lập báo giá. Bạn biết ngay đơn còn lãi bao nhiêu trước khi gửi, không phải tính tay từng dòng.",
					en: "Quantity-tier pricing and customer discounts calculate automatically in the quote. You see the margin before sending, without hand-calculating every line.",
				},
			},
		],
		pains: [
			{
				vi: "Hàng nghìn đầu sách và vật phẩm, khách tìm không ra món, nhân viên cũng phải tra cứu thủ công mỗi khi có người hỏi.",
				en: "Thousands of titles and supplies, yet customers cannot find items and staff must look everything up manually.",
			},
			{
				vi: "Đơn của trường học và doanh nghiệp đến theo đợt lớn, danh sách dài, sai số lượng hoặc trùng món là chuyện thường khi nhập tay.",
				en: "School and business orders arrive in large batches with long lists; wrong quantities and duplicates are common when entered by hand.",
			},
			{
				vi: "Báo giá sỉ tính tay từng dòng, chiết khấu chồng chéo, gửi xong mới phát hiện đơn lãi mỏng hoặc lỗ do nhầm giá nhập.",
				en: "Bulk quotes calculated line by line with overlapping discounts; only after sending do you discover thin margin or a loss from a pricing slip.",
			},
		],
		solutions: [
			{
				vi: "Danh mục phân loại theo cấp học, môn học, phòng ban và nhu cầu, tìm kiếm chuẩn hóa dấu và từ viết tắt để gõ kiểu gì cũng ra đúng món.",
				en: "Catalogue organised by school level, subject, department and need, with search normalised for diacritics and abbreviations so any typing style finds the item.",
			},
			{
				vi: "Mẫu danh sách mua theo kỳ học và định mức phòng ban lưu sẵn, khách đặt lại chỉ cần chỉnh số lượng; hệ thống kiểm tra trùng và thiếu trước khi chốt.",
				en: "Saved purchase templates by school term and department quota; reordering means adjusting quantities, with duplicate and shortage checks before confirmation.",
			},
			{
				vi: "Bảng giá theo bậc số lượng, chiết khấu theo nhóm khách và tính biên lợi nhuận ngay trên báo giá, duyệt xong là chuyển thành đơn không nhập lại.",
				en: "Quantity-tier price lists, customer-group discounts and margin calculated right on the quote; once approved it becomes an order without re-entry.",
			},
		],
		checklist: [
			{ vi: "Tìm kiếm không dấu, viết tắt có ra đúng món không?", en: "Does search handle missing diacritics and abbreviations?" },
			{ vi: "Danh mục đã phân theo cấp học, môn học, phòng ban chưa?", en: "Is the catalogue organised by level, subject and department?" },
			{ vi: "Có mẫu danh sách mua theo kỳ học và định mức không?", en: "Are there purchase templates by term and quota?" },
			{ vi: "Báo giá sỉ có tính giá theo bậc và biên lợi nhuận tự động không?", en: "Do bulk quotes calculate tier pricing and margin automatically?" },
			{ vi: "Đơn lớn có kiểm tra trùng món và thiếu hàng trước khi chốt không?", en: "Are large orders checked for duplicates and shortages before confirmation?" },
		],
		tool: "margin",
		toolTitle: { vi: "Tính biên lợi nhuận đơn sỉ", en: "Calculate bulk-order margin" },
		toolNote: {
			vi: "Nhập giá nhập, giá bán và chiết khấu dự kiến để xem biên lợi nhuận của một đơn trường học hoặc doanh nghiệp. Đây là ước tính tham khảo, chưa gồm chi phí giao hàng và vận hành của bạn.",
			en: "Enter purchase price, selling price and expected discount to see the margin on a school or business order. This is a rough estimate and excludes your delivery and operating costs.",
		},
		sideTitle: { vi: "Góc mua sắm sách & văn phòng phẩm", en: "Buying books and office supplies, in practice" },
		articles: [
			{
				slug: "sach-vpp-mua-theo-ky-hoc",
				title: { vi: "Mua theo kỳ học: chuẩn bị sớm, đủ đồ, đỡ cập rập đầu năm", en: "Buying by school term: prepare early, start the year calmly" },
				excerpt: {
					vi: "Danh sách theo lớp và kỳ học giúp phụ huynh, nhà trường mua đủ một lần và tránh thiếu đồ phút chót.",
					en: "Lists by class and term help parents and schools buy everything once and avoid last-minute shortages.",
				},
				body: {
					vi: [
						"Đầu năm học luôn là lúc phụ huynh và nhà trường bận nhất. Danh sách mua theo lớp và kỳ học, chuẩn bị sẵn từ trước, giúp mọi người mua đủ một lần, đúng loại nhà trường yêu cầu và không phải chạy đi bổ sung lẻ tẻ.",
						"Mỗi danh sách nên ghi rõ món, số lượng, quy cách và món nào bắt buộc, món nào tùy chọn. Phụ huynh nhìn vào là hiểu ngay cần mua gì, nhà trường cũng giảm được hàng loạt câu hỏi lặp lại mỗi mùa tựu trường.",
						"Với nhà bán, biết trước nhu cầu theo kỳ giúp nhập hàng đúng thời điểm và đúng số lượng, tránh cảnh cháy hàng món thiết yếu trong khi món ít dùng lại tồn nhiều. Đặt trước theo danh sách còn giúp kho soạn hàng theo lớp nhanh hơn hẳn.",
						"Hệ thống danh mục gắn với mẫu danh sách theo kỳ học biến mùa cao điểm thành quy trình quen thuộc: khách đặt lại danh sách cũ, chỉnh số lượng, và đơn hàng đi thẳng vào khâu soạn giao.",
					],
					en: [
						"The start of the school year is the busiest time for parents and schools alike. Purchase lists by class and term, prepared in advance, let everyone buy everything once, exactly as the school requires, without scattered top-up trips.",
						"Each list should state the item, quantity, specification and which items are required versus optional. Parents understand immediately what to buy, and schools field far fewer repetitive questions each back-to-school season.",
						"For sellers, knowing term-based demand in advance means stocking the right items at the right time and quantity, avoiding stockouts of essentials while slow items pile up. Pre-orders by list also make warehouse picking by class much faster.",
						"A catalogue system with term-based list templates turns peak season into a familiar routine: customers reorder last term's list, adjust quantities, and the order flows straight to picking and delivery.",
					],
				},
			},
			{
				slug: "sach-vpp-dinh-muc-doanh-nghiep",
				title: { vi: "Định mức văn phòng phẩm cho doanh nghiệp: đủ dùng, dễ kiểm soát", en: "Office-supply quotas for businesses: enough, and under control" },
				excerpt: {
					vi: "Định mức theo phòng ban và kỳ giúp doanh nghiệp không thiếu đồ, không lãng phí và đối chiếu chi phí dễ dàng.",
					en: "Quotas by department and period keep businesses stocked without waste, with costs easy to reconcile.",
				},
				body: {
					vi: [
						"Văn phòng phẩm là khoản chi nhỏ nhưng lặp lại liên tục. Có định mức rõ theo phòng ban và theo kỳ, doanh nghiệp luôn đủ đồ dùng, tránh mua thừa tích trữ và biết chính xác chi phí đi đâu mỗi tháng.",
						"Định mức nên dựa trên nhu cầu thật: số nhân viên, tính chất công việc và mức dùng các kỳ trước. Phòng ban dùng nhiều giấy in khác với phòng ban chủ yếu làm việc số; một mức chung cho tất cả thường vừa thiếu vừa thừa.",
						"Quy trình đặt hàng theo định mức cũng nhẹ nhàng hơn: danh sách mẫu có sẵn, người phụ trách chỉ chỉnh số lượng trong hạn mức, cấp quản lý duyệt nhanh vì mọi thứ đã nằm trong khung thống nhất từ đầu.",
						"Với nhà cung cấp, hệ thống lưu định mức và lịch sử đặt theo từng doanh nghiệp giúp báo giá, giao hàng và đối chiếu công nợ đều gọn gàng, biến khách doanh nghiệp thành mối quan hệ dài hạn thay vì từng đơn lẻ.",
					],
					en: [
						"Office supplies are a small but constantly recurring cost. Clear quotas by department and period keep a business stocked, avoid overbuying into storage, and show exactly where the money goes each month.",
						"Quotas should rest on real needs: headcount, type of work and usage in previous periods. A print-heavy department differs from a mostly digital one; one blanket level for everyone usually means shortage and excess at once.",
						"Ordering within a quota is lighter too: the template list exists, the person in charge adjusts quantities within the limit, and managers approve quickly because everything sits inside an agreed frame from the start.",
						"For suppliers, a system storing quotas and order history per business keeps quoting, delivery and debt reconciliation tidy, turning business customers into long-term relationships instead of one-off orders.",
					],
				},
			},
			{
				slug: "sach-vpp-danh-muc-lon-de-tim",
				title: { vi: "Danh mục lớn mà vẫn dễ tìm: cách sắp xếp để khách không bỏ đi", en: "A large catalogue that stays easy to search" },
				excerpt: {
					vi: "Phân loại theo nhu cầu thật và tìm kiếm thông minh giúp khách tìm thấy món giữa hàng nghìn đầu hàng.",
					en: "Organising by real needs with smart search helps customers find items among thousands of products.",
				},
				body: {
					vi: [
						"Danh mục càng lớn càng là lợi thế, miễn là khách tìm thấy món mình cần. Tìm nhanh, đúng món, khách mua ngay; tìm mãi không ra, họ rời đi dù bạn có hàng. Sắp xếp danh mục tốt biến độ lớn thành sức mạnh bán hàng.",
						"Hãy phân loại theo cách khách nghĩ: theo cấp học và môn học với sách, theo phòng ban và mục đích với văn phòng phẩm, kèm bộ lọc thương hiệu, quy cách và khoảng giá. Một món có thể nằm ở nhiều nhóm nếu khách thường tìm theo nhiều cách.",
						"Tìm kiếm cần hiểu cách gõ thật của người Việt: không dấu, viết tắt, sai chính tả nhẹ hay gõ mã hàng. Chuẩn hóa những biến thể này giúp kết quả đúng ngay lần gõ đầu, giảm hẳn câu hỏi nhờ nhân viên tra giúp.",
						"Khi danh mục, tìm kiếm và tồn kho nằm trong cùng hệ thống, món hết hàng được báo rõ kèm gợi ý món thay thế tương đương. Khách vẫn hoàn thành được đơn hàng thay vì bỏ dở giữa chừng.",
					],
					en: [
						"A bigger catalogue is an advantage, as long as customers find what they need. Find it fast and they buy; search in vain and they leave even though you stock it. Good organisation turns size into selling power.",
						"Classify the way customers think: by school level and subject for books, by department and purpose for supplies, with filters for brand, specification and price range. One item can sit in several groups if customers look for it in several ways.",
						"Search must understand how people really type: missing diacritics, abbreviations, slight misspellings or product codes. Normalising these variants returns the right result on the first try and sharply cuts requests for staff to look things up.",
						"When catalogue, search and stock live in one system, out-of-stock items are clearly marked with equivalent alternatives suggested. Customers still complete their order instead of abandoning it halfway.",
					],
				},
			},
		],
	},
};
