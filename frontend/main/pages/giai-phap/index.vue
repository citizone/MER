<template>
  <div class="solutions-page">
    <div class="container py-12">
      <!-- Breadcrumbs -->
      <nav class="breadcrumb-nav">
        <NuxtLink to="/">Trang chủ</NuxtLink>
        <span class="sep">/</span>
        <span class="current">Giải pháp</span>
      </nav>

      <div class="header-section text-center">
        <span class="badge">Hệ Sinh Thái Toàn Diện</span>
        <h1 class="page-title">Các Giải Pháp Vận Hành Doanh Nghiệp MER-CMS</h1>
        <p class="page-subtitle">
          Khám phá các phân hệ độc lập và linh hoạt, được thiết kế tối ưu hóa cho doanh nghiệp vừa và nhỏ, cửa hàng bán lẻ và chuỗi phân phối.
        </p>
      </div>

      <div class="solutions-grid">
        <div v-for="sol in solutionsList" :key="sol.slug" class="solution-card">
          <div class="sol-icon">{{ sol.icon }}</div>
          <h2>{{ sol.name }}</h2>
          <p class="sol-desc">{{ sol.desc }}</p>
          <ul class="sol-points">
            <li v-for="(p, i) in sol.highlights" :key="i">{{ p }}</li>
          </ul>
          <NuxtLink :to="'/giai-phap/' + sol.slug" class="btn-detail">Xem chi tiết giải pháp &rarr;</NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'Các Giải Pháp Vận Hành Doanh Nghiệp | MER-CMS',
  description: 'Tìm hiểu các giải pháp quản lý bán hàng, kho vận, thu chi, kế toán nội bộ và nhân sự từ MER-CMS dành cho doanh nghiệp SME.',
  ogTitle: 'Các Giải Pháp Vận Hành Doanh Nghiệp | MER-CMS',
  ogDescription: 'Tìm hiểu các giải pháp quản lý bán hàng, kho vận, thu chi, kế toán nội bộ và nhân sự từ MER-CMS dành cho doanh nghiệp SME.',
  ogImage: 'https://admin.mercms.shop/storage/mer/banner-01.png',
  ogLocale: 'vi_VN',
  twitterCard: 'summary_large_image'
})

const solutionsList = [
  {
    slug: 'quan-ly-ban-hang',
    icon: '🛒',
    name: 'Quản Lý Bán Hàng Đa Kênh',
    desc: 'Bán hàng tại quầy POS, kết nối sàn thương mại điện tử, tự động đồng bộ đơn hàng và khách hàng.',
    highlights: ['Bán hàng tại điểm (POS) siêu tốc', 'Đồng bộ đa kênh sàn TMĐT & mạng xã hội', 'Tích hợp máy in hóa đơn, mã vạch barcode']
  },
  {
    slug: 'quan-ly-kho',
    icon: '📦',
    name: 'Quản Lý Kho & Tồn Kho',
    desc: 'Kiểm soát hàng tồn theo thời gian thực, điều chuyển giữa nhiều kho chi nhánh, cảnh báo hết hàng.',
    highlights: ['Quản lý nhiều kho, nhiều chi nhánh', 'Cảnh báo mức tồn tối thiểu & dư thừa', 'Kiểm kê định kỳ không gián đoạn bán hàng']
  },
  {
    slug: 'quan-ly-hang-hoa',
    icon: '🏷️',
    name: 'Quản Lý Hàng Hóa & Biến Thể',
    desc: 'Quản lý mã SKU, mã vạch EAN/UPC, phân loại màu sắc, kích thước, serial number và hạn sử dụng.',
    highlights: ['Biến thể đa thuộc tính (size, màu, cấu hình)', 'In mã vạch trực tiếp từ hệ thống', 'Quản lý số Serial/IMEI và lô hạn dùng']
  },
  {
    slug: 'quan-ly-thu-chi',
    icon: '💰',
    name: 'Quản Lý Thu Chi & Công Nợ',
    desc: 'Theo dõi dòng tiền thu chi thực tế, quản lý sổ quỹ tiền mặt, tiền gửi ngân hàng và đối soát công nợ.',
    highlights: ['Sổ quỹ tiền mặt và tài khoản ngân hàng', 'Kiểm soát công nợ phải thu, phải trả', 'Nhắc nhở công nợ đến hạn tự động']
  },
  {
    slug: 'ke-toan-noi-bo',
    icon: '📊',
    name: 'Kế Toán Nội Bộ Doanh Nghiệp',
    desc: 'Hạch toán thu chi nội bộ, báo cáo lãi lỗ theo từng phòng ban, dự án và đơn vị kinh doanh.',
    highlights: ['Hệ thống định khoản chuẩn hóa nội bộ', 'Tính toán giá vốn hàng bán chính xác (FIFO/Bình quân)', 'Báo cáo lãi lỗ theo chu kỳ kinh doanh']
  },
  {
    slug: 'quan-ly-nhan-su',
    icon: '👥',
    name: 'Quản Lý Nhân Sự & Phân Quyền',
    desc: 'Phân quyền vai trò chi tiết theo từng chi nhánh, chấm công, tính KPI doanh số bán hàng.',
    highlights: ['Phân quyền phân cấp sâu theo chức vụ & chi nhánh', 'Lịch sử thao tác & kiểm toán hệ thống chặt chẽ', 'Chấm công và hoa hồng theo đơn hàng']
  },
  {
    slug: 'bao-cao-kinh-doanh',
    icon: '📈',
    name: 'Báo Cáo Doanh Thu & Phân Tích',
    desc: 'Báo cáo thời gian thực về doanh thu, biên lợi nhuận gộp, phân tích mặt hàng bán chạy và xu hướng.',
    highlights: ['Biểu đồ doanh thu trực quan theo thời gian', 'Top sản phẩm bán chạy, top khách hàng VIP', 'Dự báo xu hướng tiêu dùng theo mùa vụ']
  }
]
</script>

<style scoped>
.solutions-page {
  background: var(--bg);
  min-height: 80vh;
}
.py-12 {
  padding: 3rem 1.5rem;
  max-width: 1200px;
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
.page-title {
  font-size: 2.25rem;
  font-weight: 800;
  color: var(--secondary);
  margin-bottom: 0.75rem;
}
.page-subtitle {
  max-width: 720px;
  margin: 0 auto 3rem auto;
  color: var(--text-muted);
  font-size: 1.1rem;
  line-height: 1.6;
}
.solutions-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 2rem;
}
.solution-card {
  background: #ffffff;
  border: 1px solid var(--border);
  border-radius: 1rem;
  padding: 2rem;
  display: flex;
  flex-direction: column;
  transition: transform 0.2s, box-shadow 0.2s;
}
.solution-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.06);
}
.sol-icon {
  font-size: 2.2rem;
  margin-bottom: 1rem;
}
.solution-card h2 {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--secondary);
  margin-bottom: 0.75rem;
}
.sol-desc {
  font-size: 0.95rem;
  color: var(--text-muted);
  line-height: 1.5;
  margin-bottom: 1.25rem;
}
.sol-points {
  list-style: none;
  padding: 0;
  margin: 0 0 1.5rem 0;
  flex: 1;
}
.sol-points li {
  font-size: 0.9rem;
  color: var(--text-muted);
  margin-bottom: 0.5rem;
  display: flex;
  align-items: center;
}
.sol-points li::before {
  content: '✓';
  color: #16a34a;
  font-weight: bold;
  margin-right: 0.5rem;
}
.btn-detail {
  display: inline-block;
  color: var(--primary);
  font-weight: 700;
  text-decoration: none;
  font-size: 0.95rem;
}
</style>
