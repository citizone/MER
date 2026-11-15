<template>
  <div class="solution-detail-page" v-if="solution">
    <div class="container py-12">
      <!-- Breadcrumb -->
      <nav class="breadcrumb-nav">
        <NuxtLink to="/">Trang chủ</NuxtLink>
        <span class="sep">/</span>
        <NuxtLink to="/giai-phap">Giải pháp</NuxtLink>
        <span class="sep">/</span>
        <span class="current">{{ solution.titleShort }}</span>
      </nav>

      <!-- Main Header & H1 -->
      <header class="detail-header">
        <span class="badge">{{ solution.badge }}</span>
        <h1 class="h1-title">{{ solution.h1 }}</h1>
        <p class="subtitle">{{ solution.lead }}</p>
      </header>

      <!-- Key Benefits / Grid -->
      <div class="content-body">
        <section class="overview-box">
          <h2>Tổng quan giải pháp</h2>
          <p>{{ solution.overview }}</p>
        </section>

        <section class="modules-section">
          <h2>Tính năng nổi bật</h2>
          <div class="features-list">
            <div v-for="(feat, idx) in solution.features" :key="idx" class="feature-card">
              <div class="feat-num">0{{ idx + 1 }}</div>
              <h3>{{ feat.title }}</h3>
              <p>{{ feat.desc }}</p>
            </div>
          </div>
        </section>

        <!-- CTA Section -->
        <section class="cta-box">
          <h2>Sẵn sàng tối ưu hóa vận hành của bạn?</h2>
          <p>Trải nghiệm hệ sinh thái MER-CMS được xây dựng bài bản cho doanh nghiệp tăng trưởng bền vững.</p>
          <div class="cta-actions">
            <NuxtLink to="/contact" class="btn btn-primary">Yêu cầu tư vấn chuyên sâu</NuxtLink>
            <NuxtLink to="/giai-phap" class="btn btn-outline">Xem các giải pháp khác</NuxtLink>
          </div>
        </section>
      </div>
    </div>
  </div>
  <div v-else class="container py-12 text-center">
    <h2>Không tìm thấy giải pháp</h2>
    <NuxtLink to="/giai-phap" class="btn btn-primary mt-4">Quay lại danh sách giải pháp</NuxtLink>
  </div>
</template>

<script setup lang="ts">
const route = useRoute();
const slug = route.params.slug as string;

const solutionsData: Record<string, any> = {
  'quan-ly-ban-hang': {
    titleShort: 'Quản lý bán hàng',
    pageTitle: 'Phần mềm quản lý bán hàng đa kênh | MER-CMS',
    metaDesc: 'Giải pháp phần mềm quản lý bán hàng đa kênh, tích hợp POS tại quầy, sàn TMĐT và mạng xã hội. Theo dõi đơn hàng và khách hàng tập trung.',
    badge: 'Phân hệ Thương Mại & POS',
    h1: 'Phần mềm quản lý bán hàng đa kênh MER-CMS',
    lead: 'Đồng bộ hóa bán hàng tại quầy và trực tuyến, xử lý hàng ngàn đơn hàng mỗi ngày mượt mà và chính xác.',
    overview: 'MER-CMS cung cấp nền tảng quản lý bán hàng toàn diện, kết nối trực tiếp quầy thu ngân (POS) với các kênh bán lẻ trực tuyến, sàn thương mại điện tử và mạng xã hội. Dữ liệu giá bán, chính sách khuyến mãi và tình trạng tồn kho được cập nhật tự động theo thời gian thực.',
    features: [
      { title: 'Giao diện POS bán hàng siêu tốc', desc: 'Hỗ trợ phím tắt, tìm kiếm mã vạch bằng máy quét, thanh toán chuyển khoản mã VietQR tĩnh/động tự động xác nhận.' },
      { title: 'Đồng bộ đa kênh sàn TMĐT', desc: 'Kết nối Shopee, TikTok Shop, Lazada, tự động kéo đơn về hệ thống trung tâm và trừ kho ngay lập tức.' },
      { title: 'Quản lý khách hàng & Loyalty CRM', desc: 'Tích điểm thành viên, phân hạng VIP, gửi thông báo khuyến mãi cá nhân hóa qua tin nhắn/Zalo ZNS.' }
    ]
  },
  'quan-ly-kho': {
    titleShort: 'Quản lý kho',
    pageTitle: 'Phần mềm quản lý kho và tồn kho nhiều chi nhánh | MER-CMS',
    metaDesc: 'Kiểm soát hàng tồn kho đa điểm, cảnh báo tồn kho an toàn, quản lý luân chuyển kho và kiểm kê không gián đoạn kinh doanh.',
    badge: 'Phân hệ Kho Vận & Tồn Kho',
    h1: 'Phần mềm quản lý kho và tồn kho nhiều chi nhánh | MER-CMS',
    lead: 'Tối ưu hóa quản lý tồn kho đa điểm, giảm thiểu thất thoát và nâng cao tốc độ luân chuyển hàng hóa.',
    overview: 'Quản lý kho nhiều chi nhánh với MER-CMS giúp loại bỏ hoàn toàn tình trạng sai lệch số liệu kho. Doanh nghiệp nắm rõ số lượng hàng đang trên đường đi, hàng đang giữ đơn và hàng khả dụng.',
    features: [
      { title: 'Cảnh báo tồn kho an toàn', desc: 'Tự động gửi cảnh báo khi hàng chạm ngưỡng tồn tối thiểu, gợi ý lập đơn đặt hàng nhà cung cấp kịp thời.' },
      { title: 'Phiếu điều chuyển kho liên chi nhánh', desc: 'Quy trình xuất - nhập luân chuyển đa kho với mã QR kiểm đếm chặt chẽ, tránh thất thoát hàng dọc đường.' },
      { title: 'Kiểm kho thông minh bằng di động', desc: 'Sử dụng điện thoại thông minh quét mã vạch kiểm kê kho theo từng dãy, kệ hàng định kỳ nhanh chóng.' }
    ]
  },
  'quan-ly-hang-hoa': {
    titleShort: 'Quản lý hàng hóa',
    pageTitle: 'Quản lý mã vạch, phân loại và biến thể sản phẩm | MER-CMS',
    metaDesc: 'Hệ thống quản lý sản phẩm thông minh: SKU, mã vạch EAN-13, biến thể nhiều thuộc tính, quản lý số Serial/IMEI và hạn dùng.',
    badge: 'Phân hệ Danh Mục & Sản Phẩm',
    h1: 'Quản lý mã vạch, phân loại và biến thể sản phẩm MER-CMS',
    lead: 'Chuẩn hóa danh mục hàng hóa, số hóa mã SKU, barcode và đặc tính kỹ thuật sản phẩm chuyên nghiệp.',
    overview: 'Tạo lập và theo dõi hàng hóa với hàng trăm biến thể kích thước, màu sắc, cấu hình mà không làm phức tạp hóa khâu quản lý. Hỗ trợ in nhãn barcode trực tiếp từ hệ thống.',
    features: [
      { title: 'Biến thể đa thuộc tính linh hoạt', desc: 'Một sản phẩm cha dễ dàng sinh ra hàng chục SKU con với mã barcode và giá vốn riêng biệt.' },
      { title: 'Quản lý Serial Number / IMEI', desc: 'Theo dõi từng sản phẩm điện tử, máy móc từ lúc nhập khẩu đến bảo hành đổi trả cho khách hàng.' },
      { title: 'Theo dõi lô sản xuất và hạn sử dụng', desc: 'Áp dụng nguyên tắc FEFO (hết hạn trước xuất trước) cho ngành dược phẩm, thực phẩm, mỹ phẩm.' }
    ]
  },
  'quan-ly-thu-chi': {
    titleShort: 'Quản lý thu chi',
    pageTitle: 'Quản lý dòng tiền, sổ quỹ và công nợ khách hàng | MER-CMS',
    metaDesc: 'Kiểm soát dòng tiền mặt và tài khoản ngân hàng, đối soát công nợ khách hàng và nhà cung cấp minh bạch.',
    badge: 'Phân hệ Tài Chính & Sổ Quỹ',
    h1: 'Quản lý dòng tiền, sổ quỹ và công nợ khách hàng | MER-CMS',
    lead: 'Minh bạch từng dòng tiền vào ra, kiểm soát chặt chẽ công nợ phải thu và phải trả.',
    overview: 'Nắm chắc sức khỏe tài chính doanh nghiệp mọi lúc mọi nơi. MER-CMS cung cấp sổ quỹ tiền mặt, tài khoản ngân hàng và hệ thống phân loại khoản thu - chi theo từng danh mục chuẩn xác.',
    features: [
      { title: 'Sổ quỹ đa tài khoản', desc: 'Quản lý đồng thời tiền mặt tại quầy thu ngân, tài khoản ngân hàng công ty và ví điện tử tích hợp.' },
      { title: 'Đối soát công nợ tự động', desc: 'Theo dõi hạn nợ, tuổi nợ khách hàng và nhắc nhở thanh toán tự động qua email/SMS khi gần đến hạn.' },
      { title: 'Dự báo dòng tiền tương lai', desc: 'Tính toán dòng tiền thu dự kiến từ đơn hàng và công nợ để lên kế hoạch chi tiêu doanh nghiệp an toàn.' }
    ]
  },
  'ke-toan-noi-bo': {
    titleShort: 'Kế toán nội bộ',
    pageTitle: 'Phần mềm kế toán nội bộ cho doanh nghiệp vừa và nhỏ | MER-CMS',
    metaDesc: 'Tự động hóa định khoản, tính giá vốn xuất kho và lập báo cáo kết quả hoạt động kinh doanh chuẩn xác cho ban giám đốc.',
    badge: 'Phân hệ Kế Toán & Quản Trị',
    h1: 'Phần mềm kế toán nội bộ cho doanh nghiệp vừa và nhỏ | MER-CMS',
    lead: 'Hệ thống kế toán quản trị nội bộ tinh gọn, tự động kết nối từ bán hàng đến sổ cái tài chính.',
    overview: 'Kế toán nội bộ trên MER-CMS không đòi hỏi nghiệp vụ phức tạp. Khi bán một đơn hàng hay nhập một lô kho, các định khoản doanh thu và giá vốn được tự động ghi nhận tức thì.',
    features: [
      { title: 'Tự động hóa định khoản', desc: 'Liên kết chặt chẽ với kho vận và bán hàng để tạo bút toán tự động, giảm 90% công việc thủ công.' },
      { title: 'Tính giá vốn hàng bán chuẩn xác', desc: 'Lựa chọn linh hoạt phương pháp bình quân gia quyền hoặc nhập trước xuất trước (FIFO).' },
      { title: 'Báo cáo lãi lỗ đa chiều', desc: 'Phân tích lợi nhuận theo từng mặt hàng, từng nhóm dịch vụ, từng nhân viên kinh doanh hoặc chi nhánh.' }
    ]
  },
  'quan-ly-nhan-su': {
    titleShort: 'Quản lý nhân sự',
    pageTitle: 'Quản lý nhân viên, phân quyền và chấm công | MER-CMS',
    metaDesc: 'Quản lý hồ sơ nhân sự, phân quyền chi tiết vai trò hệ thống, chấm công và tính hoa hồng doanh số minh bạch.',
    badge: 'Phân hệ Nhân Sự & Phân Quyền',
    h1: 'Quản lý nhân viên, phân quyền và chấm công | MER-CMS',
    lead: 'Xây dựng đội ngũ gắn kết với hệ thống phân quyền phân cấp bảo mật và ghi nhận thành tích rõ ràng.',
    overview: 'Phân quyền chặt chẽ theo vai trò: Quản lý chi nhánh, Nhân viên thu ngân, Thủ kho, Kế toán viên. Mỗi tài khoản chỉ xem và thao tác đúng quyền hạn được giao.',
    features: [
      { title: 'Phân quyền bảo mật đa cấp', desc: 'Kiểm soát truy cập chi tiết đến từng nút bấm, trường dữ liệu và lịch sử chỉnh sửa hệ thống.' },
      { title: 'Chấm công & theo dõi ca làm việc', desc: 'Ghi nhận giờ vào ra của nhân viên theo ca kíp, tích hợp máy chấm công hoặc điểm danh GPS di động.' },
      { title: 'Tính hoa hồng bán hàng tự động', desc: 'Cấu hình tỷ lệ hoa hồng theo doanh số, lợi nhuận gộp từng đơn hàng, khuyến khích nhân viên tăng tốc.' }
    ]
  },
  'bao-cao-kinh-doanh': {
    titleShort: 'Báo cáo kinh doanh',
    pageTitle: 'Báo cáo doanh thu, lãi lỗ và phân tích bán hàng | MER-CMS',
    metaDesc: 'Bảng điều khiển trực quan với biểu đồ thời gian thực: doanh thu, chi phí, lợi nhuận gộp, phân tích giỏ hàng và dự báo thị trường.',
    badge: 'Phân hệ Báo Cáo & BI Dashboard',
    h1: 'Báo cáo doanh thu, lãi lỗ và phân tích bán hàng | MER-CMS',
    lead: 'Dữ liệu thời gian thực giúp ban lãnh đạo đưa ra các quyết định kinh doanh nhạy bén và chuẩn xác.',
    overview: 'Hệ thống báo cáo BI trực quan hóa toàn bộ số liệu vận hành thành các biểu đồ cột, đường xu hướng và bảng tổng hợp. Dễ dàng xuất dữ liệu sang Excel/PDF chỉ với 1 click.',
    features: [
      { title: 'Dashboard trực quan thời gian thực', desc: 'Cập nhật từng giây doanh số từng cửa hàng, số đơn hàng đang xử lý và tổng tiền đã thu.' },
      { title: 'Phân tích cơ cấu giỏ hàng', desc: 'Thấu hiểu hành vi khách hàng: giá trị trung bình trên đơn (AOV), tỷ lệ mua lại, mặt hàng hay bán kèm.' },
      { title: 'So sánh tăng trưởng theo kỳ', desc: 'So sánh tốc độ tăng trưởng doanh thu theo tuần, tháng, quý hoặc cùng kỳ năm trước chính xác.' }
    ]
  }
};

const solution = solutionsData[slug] || null;

if (solution) {
  useSeoMeta({
    title: solution.pageTitle,
    description: solution.metaDesc,
    ogTitle: solution.pageTitle,
    ogDescription: solution.metaDesc,
    ogImage: 'https://admin.mercms.shop/storage/mer/banner-01.png',
    ogLocale: 'vi_VN',
    twitterCard: 'summary_large_image'
  });
}
</script>

<style scoped>
.solution-detail-page {
  background: var(--bg);
  min-height: 80vh;
}
.py-12 {
  padding: 3rem 1.5rem;
  max-width: 1000px;
  margin: 0 auto;
}
.breadcrumb-nav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--text-muted);
  margin-bottom: 2rem;
}
.breadcrumb-nav a {
  color: var(--primary);
  text-decoration: none;
}
.badge {
  display: inline-block;
  padding: 0.35rem 0.85rem;
  background: rgba(157, 72, 38, 0.1);
  color: var(--primary);
  border-radius: 9999px;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 1rem;
}
.h1-title {
  font-size: 2.25rem;
  font-weight: 800;
  color: var(--secondary);
  margin-bottom: 1rem;
  line-height: 1.25;
}
.subtitle {
  font-size: 1.15rem;
  color: var(--text-muted);
  line-height: 1.6;
  margin-bottom: 2.5rem;
}
.content-body {
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}
.overview-box {
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: 1rem;
  padding: 2rem;
}
.overview-box h2, .modules-section h2, .cta-box h2 {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--secondary);
  margin-bottom: 1rem;
}
.overview-box p {
  color: var(--text-muted);
  line-height: 1.7;
  font-size: 1.05rem;
}
.features-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}
.feature-card {
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  padding: 1.75rem;
}
.feat-num {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--primary);
  margin-bottom: 0.5rem;
}
.feature-card h3 {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--secondary);
  margin-bottom: 0.5rem;
}
.feature-card p {
  font-size: 0.95rem;
  color: var(--text-muted);
  line-height: 1.5;
}
.cta-box {
  background: linear-gradient(135deg, rgba(157, 72, 38, 0.08) 0%, rgba(24, 36, 51, 0.04) 100%);
  border: 1px solid rgba(157, 72, 38, 0.2);
  border-radius: 1rem;
  padding: 2.5rem;
  text-align: center;
}
.cta-box p {
  color: var(--text-muted);
  font-size: 1.05rem;
  margin-bottom: 1.5rem;
}
.cta-actions {
  display: flex;
  justify-content: center;
  gap: 1rem;
  flex-wrap: wrap;
}
</style>
