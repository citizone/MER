<template>
  <div class="homepage">
    <!-- Hero Section -->
    <section class="hero-section">
      <div class="container hero-container">
        <span class="badge">Kết nối bán hàng. Kiểm soát vận hành.</span>
        <h1 class="hero-title">
          Quản lý bán hàng và vận hành doanh nghiệp <span class="highlight">trên một nền tảng</span>
        </h1>
        <p class="hero-subtitle">
          Kết nối đơn hàng, tồn kho, thu chi và nguồn lực để theo dõi hoạt động kinh doanh rõ ràng hơn, từ cửa hàng đến nhiều chi nhánh.
        </p>
        <p class="hero-intro">
          MER-CMS hướng tới việc kết nối bán hàng, kho, tiền, kế toán và nhân sự trên cùng một nền tảng. Hệ thống được thiết kế theo phân hệ, giúp cửa hàng và doanh nghiệp lựa chọn phạm vi phù hợp với nhu cầu vận hành và từng giai đoạn phát triển.
        </p>
        <div class="hero-cta">
          <NuxtLink to="/contact" class="btn btn-primary">Yêu cầu tư vấn</NuxtLink>
          <NuxtLink to="/giai-phap" class="btn btn-outline">Khám phá giải pháp</NuxtLink>
        </div>
      </div>
    </section>

    <!-- Subdomains Architecture Grid -->
    <section class="domains-section">
      <div class="container">
        <h2 class="section-title">Hệ Sinh Thái Subdomain mercms.shop</h2>
        <p class="section-desc">Mỗi subdomain phụ trách một vai trò độc lập, liên kết chặt chẽ qua API Gateway</p>

        <div class="domain-grid">
          <div class="domain-card" v-for="item in subdomains" :key="item.domain">
            <div class="card-icon" :style="{ backgroundColor: item.color + '15', color: item.color }">
              {{ item.tag }}
            </div>
            <h3>{{ item.domain }}</h3>
            <span class="card-tech">{{ item.tech }}</span>
            <p>{{ item.desc }}</p>
            <a :href="'https://' + item.domain" target="_blank" class="card-link">Truy cập &rarr;</a>
          </div>
        </div>
      </div>
    </section>

    <!-- Key Features -->
    <section class="features-section">
      <div class="container">
        <h2 class="section-title">Tính Năng Cốt Lõi</h2>
        <div class="features-grid">
          <div class="feature-item">
            <div class="feature-num">01</div>
            <h3>100% Docker Compose & manage.sh</h3>
            <p>Khởi tạo, sao lưu, nạp DB, gia hạn SSL và quản lý toàn bộ hệ thống bằng 1 lệnh duy nhất.</p>
          </div>
          <div class="feature-item">
            <div class="feature-num">02</div>
            <h3>Nuxt 3 + TypeScript + pnpm</h3>
            <p>Tối ưu hóa SSR/SSG, tốc độ phản hồi cực nhanh, chuẩn type safety cho toàn bộ giao diện.</p>
          </div>
          <div class="feature-item">
            <div class="feature-num">03</div>
            <h3>API RESTful Bảo Mật</h3>
            <p>Hệ thống phân quyền truy cập API bằng API Key do Admin tạo qua Laravel Sanctum.</p>
          </div>
          <div class="feature-item">
            <div class="feature-num">04</div>
            <h3>Let's Encrypt Tự Động Renew</h3>
            <p>Tự động xin và gia hạn chứng chỉ SSL cho toàn bộ domain chính và subdomains.</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({
  title: 'MER-CMS – Quản lý bán hàng và vận hành doanh nghiệp',
  description: 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.',
  ogTitle: 'MER-CMS – Phần mềm quản lý bán hàng, kho và doanh nghiệp',
  ogDescription: 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.',
  ogImage: 'https://admin.mercms.shop/storage/mer/banner-01.png',
  ogLocale: 'vi_VN',
  twitterCard: 'summary_large_image',
  twitterTitle: 'MER-CMS – Phần mềm quản lý bán hàng, kho và doanh nghiệp',
  twitterDescription: 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.',
  twitterImage: 'https://admin.mercms.shop/storage/mer/banner-01.png'
})

const subdomains = [
  {
    domain: 'mercms.shop',
    tag: 'WEB',
    tech: 'Nuxt 3 + TypeScript + pnpm',
    desc: 'Website chính giới thiệu dịch vụ agency đa năng, tối ưu hóa SEO và trải nghiệm người dùng.',
    color: '#2563eb'
  },
  {
    domain: 'admin.mercms.shop',
    tag: 'ADMIN',
    tech: 'Laravel Botble CMS Headless',
    desc: 'Bảng điều khiển quản trị toàn diện: bài viết, trang, danh mục, sản phẩm, media và phân quyền.',
    color: '#7c3aed'
  },
  {
    domain: 'api.mercms.shop',
    tag: 'API',
    tech: 'Laravel Sanctum RESTful API',
    desc: 'Cổng API Gateway trung tâm cung cấp dữ liệu cho tất cả các frontend thông qua API Key.',
    color: '#059669'
  },
  {
    domain: 'docs.mercms.shop',
    tag: 'DOCS',
    tech: 'Swagger UI / OpenAPI 3.0',
    desc: 'Tài liệu API tương tác thời gian thực, trực quan hóa tất cả endpoint và schema.',
    color: '#d97706'
  },
  {
    domain: 'affiliate.mercms.shop',
    tag: 'AFF',
    tech: 'Nuxt 3 + TypeScript + pnpm',
    desc: 'Cổng đối tác tiếp thị liên kết: thống kê chuyển đổi, hoa hồng và tạo link chia sẻ.',
    color: '#db2777'
  },
  {
    domain: 'controller.mercms.shop',
    tag: 'CTRL',
    tech: 'Nuxt 3 + TypeScript + pnpm',
    desc: 'Hệ thống điều khiển hạ tầng, trạng thái container, quản lý API key và webhook monitoring.',
    color: '#0284c7'
  },
  {
    domain: 'phpmyadmin.mercms.shop',
    tag: 'DB',
    tech: 'phpMyAdmin Docker GUI',
    desc: 'Giao diện quản lý trực quan cơ sở dữ liệu MySQL 8.0 cho quản trị viên kỹ thuật.',
    color: '#f97316'
  }
]
</script>

<style scoped>
.hero-section {
  padding: 5rem 0 4rem;
  text-align: center;
  background: linear-gradient(180deg, #eff6ff 0%, #f8fafc 100%);
}
.hero-container {
  max-width: 800px;
}
.hero-title {
  font-size: 2.75rem;
  font-weight: 800;
  color: var(--secondary);
  margin: 1.25rem 0;
  line-height: 1.2;
}
.highlight {
  color: var(--primary);
  background: linear-gradient(120deg, #2563eb, #3b82f6);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
.hero-subtitle {
  font-size: 1.15rem;
  color: var(--text-muted);
  margin-bottom: 1rem;
}
.hero-intro {
  font-size: 0.95rem;
  color: var(--text-muted);
  max-width: 720px;
  margin: 0 auto 2rem auto;
  line-height: 1.6;
}
.hero-cta {
  display: flex;
  justify-content: center;
  gap: 1rem;
}
.domains-section, .features-section {
  padding: 4.5rem 0;
}
.section-title {
  text-align: center;
  font-size: 2rem;
  font-weight: 700;
  color: var(--secondary);
  margin-bottom: 0.5rem;
}
.section-desc {
  text-align: center;
  color: var(--text-muted);
  margin-bottom: 3rem;
}
.domain-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1.5rem;
}
.domain-card {
  background: #ffffff;
  padding: 1.75rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
}
.domain-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 25px -5px rgba(0,0,0,0.06);
  border-color: #cbd5e1;
}
.card-icon {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 0.8rem;
  margin-bottom: 1rem;
}
.domain-card h3 {
  font-size: 1.2rem;
  color: var(--secondary);
  margin-bottom: 0.35rem;
}
.card-tech {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--primary);
  margin-bottom: 0.75rem;
}
.domain-card p {
  color: var(--text-muted);
  font-size: 0.9rem;
  margin-bottom: 1.25rem;
  flex: 1;
}
.card-link {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--primary);
}
.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 2rem;
}
.feature-item {
  background: #ffffff;
  padding: 2rem;
  border-radius: 0.75rem;
  border: 1px solid var(--border);
}
.feature-num {
  font-size: 1.75rem;
  font-weight: 800;
  color: var(--primary);
  margin-bottom: 0.5rem;
}
.feature-item h3 {
  font-size: 1.15rem;
  margin-bottom: 0.5rem;
}
.feature-item p {
  color: var(--text-muted);
  font-size: 0.9rem;
}
</style>

