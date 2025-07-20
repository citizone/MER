# Dự án Merxify 🚀

Chào mừng bạn đến với dự án Merxify! Tài liệu này cung cấp tổng quan về dự án, thông tin các dịch vụ và hướng dẫn cài đặt cũng như chạy dự án.

---

## 📖 Mục lục

- [📝 Mô tả](#-mô-tả)
- [ℹ️ Thông tin Dự án](#️-thông-tin-dự-án)
- [🌐 Các Endpoint Dịch vụ](#-các-endpoint-dịch-vụ)
- [🛠️ Cài đặt Dự án](#️-cài-đặt-dự-án)
    - [Yêu cầu](#yêu-cầu)
    - [Cài đặt](#cài-đặt)
    - [Chạy ở chế độ Phát triển](#chạy-ở-chế-độ-phát-triển)
    - [Build Dự án](#build-dự-án)
    - [Chạy ở chế độ Production](#chạy-ở-chế-độ-production)
    - [Sử dụng Docker](#sử-dụng-docker)

---

## 📝 Mô tả

**Merxify** (từ **Merx** - hàng hóa, và **-ify** - kích hoạt) là một nền tảng thương mại điện tử module hóa, được xây dựng để trở thành một hệ sinh thái toàn diện. Nền tảng cung cấp một **API core mạnh mẽ**, **giao diện người dùng thân thiện** cho trang bán hàng, trang quản trị, cùng với các **dịch vụ tin tức liên quan**.

Dự án được thiết kế với kiến trúc microservices, cho phép mở rộng và bảo trì dễ dàng, nhằm giải quyết nhu cầu về một giải pháp thương mại điện tử linh hoạt và hiệu quả. **Merxify** hướng tới việc tối ưu hóa trải nghiệm mua sắm cho người dùng cuối và đơn giản hóa quy trình quản lý cho các nhà kinh doanh trên chính nền tảng của họ.

---

## ℹ️ Thông tin Dự án

-   **Tên Dự án:** Merxify
-   **Phiên bản:** 0.0.1
-   **Tên miền Production:** `citizone.store`
-   **Cấu hình Môi trường Phát triển:** `.env.dev`

---

## 🌐 Các Endpoint Dịch vụ

Dự án Merxify bao gồm nhiều dịch vụ. Dưới đây là các địa chỉ truy cập cho môi trường phát triển (local) và địa chỉ dự kiến cho môi trường production.

| Phân loại | Tên Dịch vụ | URL Phát triển (Local) | URL Production (Dự kiến trên citizone.store) |
| :--- | :--- | :--- | :--- |
| **Core** | Merxify API | `http://localhost:3000/api` | `https://api.citizone.store` |
| **Ecommerce** | Trang bán hàng | `http://localhost:5000` | `https://shop.citizone.store` |
| **Admin** | Trang Quản Trị | `http://localhost:6001` | `https://admin.citizone.store` |
| **News** | Trang Tin tức 1 | `http://localhost:5001` | `https://news1.citizone.store` |
| **News** | Trang Tin tức 2 | `http://localhost:5002` | `https://news2.citizone.store` |
| **News** | Trang Tin tức 3 | `http://localhost:5003` | `https://news3.citizone.store` |
| **News** | Trang Tin tức 4 | `http://localhost:5004` | `https://news4.citizone.store` |

---

## 🛠️ Cài đặt Dự án

### Yêu cầu

Trước khi bắt đầu, hãy đảm bảo bạn đã cài đặt các phần mềm sau trên máy của mình:

-   **Node.js:** Phiên bản `18.x` trở lên. Bạn có thể kiểm tra phiên bản bằng lệnh `node -v`.
-   **pnpm:** Trình quản lý gói. Bạn có thể cài đặt pnpm thông qua npm bằng lệnh `npm install -g pnpm`. Kiểm tra cài đặt bằng `pnpm -v`.
-   **Docker (Tùy chọn):** Cần thiết nếu bạn muốn chạy dự án sử dụng Docker. Truy cập trang chủ [Docker](https://www.docker.com/get-started/) để tải và cài đặt.
-   **Git:** Hệ thống quản lý phiên bản.

### Cài đặt

Thực hiện các bước sau để cài đặt dự án trên máy cục bộ của bạn:

1.  **Sao chép (Clone) Repository:**
    Mở terminal và chạy lệnh sau để tải mã nguồn của dự án về máy:

    ```bash
    git clone <URL_REPOSITORY_CỦA_BẠN>
    cd merxify # Hoặc tên thư mục dự án của bạn
    ```

2.  **Cài đặt các gói phụ thuộc:**
    Sử dụng pnpm để cài đặt tất cả các gói phụ thuộc cho toàn bộ dự án. Đảm bảo bạn đang ở thư mục gốc của dự án.

    ```bash
    pnpm install
    ```

---

### Chạy ở chế độ Phát triển

Để khởi chạy tất cả các dịch vụ trong môi trường phát triển:

```bash
pnpm dev
