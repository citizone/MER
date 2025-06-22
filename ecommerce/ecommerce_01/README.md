# MER Project 🚀

Chào mừng bạn đến với dự án MER! Tài liệu này cung cấp tổng quan về dự án, thông tin các dịch vụ và hướng dẫn cài đặt cũng như chạy dự án.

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

**MER (Modular E-commerce Retail)** là một nền tảng thương mại điện tử module hóa, cung cấp một hệ sinh thái toàn diện bao gồm các **API core mạnh mẽ**, **giao diện người dùng thân thiện** cho trang chủ, trang quản trị, cùng với các **dịch vụ tin tức liên quan**. Dự án được thiết kế với kiến trúc microservices, cho phép mở rộng và bảo trì dễ dàng, nhằm giải quyết nhu cầu về một giải pháp thương mại điện tử linh hoạt và hiệu quả. MER hướng tới việc tối ưu hóa trải nghiệm mua sắm cho người dùng cuối và đơn giản hóa quy trình quản lý cho các nhà kinh doanh.

---

## ℹ️ Thông tin Dự án

-   **Tên Dự án:** MER
-   **Phiên bản:** 0.0.1
-   **Cấu hình Môi trường Phát triển:** `.env.dev`

---

## 🌐 Các Endpoint Dịch vụ

Dự án MER bao gồm nhiều dịch vụ, mỗi dịch vụ có thể truy cập tại các endpoint cục bộ sau khi dự án được khởi chạy:

| Phân loại     | Tên Dịch vụ | URL                                |
|---------------|-------------|------------------------------------|
| **Core** | MER API     | `http://localhost:3000/api`        |
| **Ecommerce** | HomePage    | `http://localhost:5000`            |
| **Admin** | ADMIN_01    | `http://localhost:6001`            |
| **News** | NEWS_01     | `http://localhost:5001`            |
|               | NEWS_02     | `http://localhost:5002`            |
|               | NEWS_03     | `http://localhost:5003`            |
|               | NEWS_04     | `http://localhost:5004`            |

---

## 🛠️ Cài đặt Dự án

### Yêu cầu

Trước khi bắt đầu, hãy đảm bảo bạn đã cài đặt các phần mềm sau trên máy của mình:

-   **Node.js:** Phiên bản `18.x` trở lên. Bạn có thể kiểm tra phiên bản bằng lệnh `node -v`.
-   **pnpm:** Trình quản lý gói. Bạn có thể cài đặt pnpm thông qua npm (nếu đã có Node.js) bằng lệnh `npm install -g pnpm`. Kiểm tra cài đặt bằng `pnpm -v`.
-   **Docker (Tùy chọn):** Cần thiết nếu bạn muốn chạy dự án sử dụng Docker. Truy cập trang chủ [Docker](https://www.docker.com/get-started/) để tải và cài đặt.
-   **Git:** Hệ thống quản lý phiên bản.

### Cài đặt

Thực hiện các bước sau để cài đặt dự án trên máy cục bộ của bạn:

1.  **Sao chép (Clone) Repository:**
    Mở terminal (hoặc Command Prompt/PowerShell trên Windows) và chạy lệnh sau để tải mã nguồn của dự án về máy:

    ```bash
    git clone <URL_REPOSITORY_CỦA_BẠN>
    cd mer-project # Hoặc tên thư mục dự án của bạn
    ```

2.  **Cài đặt các gói phụ thuộc:**
    Sử dụng pnpm để cài đặt tất cả các gói phụ thuộc cho dự án. Đảm bảo bạn đang ở thư mục gốc của dự án.

    ```bash
    pnpm install
    ```

---

### Chạy ở chế độ Phát triển

Để khởi chạy tất cả các dịch vụ trong môi trường phát triển:

```bash
  pnpm dev
```
---
