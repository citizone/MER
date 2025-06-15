# === Giai đoạn 1: Cài đặt Dependencies (deps) ===
# Sử dụng image Node.js phiên bản 18 Alpine làm base
FROM node:18-alpine AS deps
# Đặt thư mục làm việc trong container
WORKDIR /usr/src/app
# Sao chép package.json và package-lock.json (nếu có) vào thư mục làm việc
# Dấu * sau package-lock.json giúp nó khớp với package-lock.json hoặc các biến thể nếu có
COPY package.json package-lock.json* ./
# Cài đặt các dependencies của dự án bằng npm
# Sử dụng npm ci để cài đặt chính xác từ package-lock.json, nhanh hơn cho builds
# Nếu không có package-lock.json, bạn có thể dùng 'RUN npm install'
RUN npm ci

# === Giai đoạn 2: Môi trường Phát triển (development) ===
# Kế thừa từ image Node.js Alpine
FROM node:18-alpine AS development
# Đặt thư mục làm việc trong container
WORKDIR /usr/src/app
# Sao chép node_modules đã được cài đặt từ giai đoạn 'deps'
# Điều này giúp tăng tốc độ build bằng cách tận dụng cache của Docker nếu dependencies không thay đổi
COPY --from=deps /usr/src/app/node_modules ./node_modules
# Sao chép toàn bộ mã nguồn của ứng dụng vào thư mục làm việc
COPY . .
# Tắt telemetry của Next.js để tránh gửi dữ liệu sử dụng ẩn danh
ENV NEXT_TELEMETRY_DISABLED 1
# Mở cổng 3005, cổng mà Next.js dev server sẽ lắng nghe (hoặc cổng bạn đặt trong package.json)
EXPOSE 3000
# Lệnh để khởi chạy ứng dụng ở chế độ phát triển bằng npm
# Next.js dev server sẽ theo dõi thay đổi file và tự động build lại
CMD ["npm", "run", "dev"]

# === Giai đoạn 3: Xây dựng ứng dụng cho Production (builder) ===
# Kế thừa từ image Node.js Alpine
FROM node:18-alpine AS builder
# Đặt thư mục làm việc trong container
WORKDIR /usr/src/app
# Sao chép node_modules đã được cài đặt từ giai đoạn 'deps'
COPY --from=deps /usr/src/app/node_modules ./node_modules
# Sao chép toàn bộ mã nguồn của ứng dụng
COPY . .
# Tắt telemetry của Next.js
ENV NEXT_TELEMETRY_DISABLED 1
# Chạy lệnh build ứng dụng Next.js bằng npm
# Lệnh này sẽ tạo ra một phiên bản tối ưu hóa của ứng dụng trong thư mục .next
RUN npm run build

# === Giai đoạn 4: Môi trường Production ===
# Kế thừa từ image Node.js Alpine. Sử dụng image nhẹ hơn cho production.
FROM node:18-alpine AS production
# Đặt thư mục làm việc trong container
WORKDIR /usr/src/app
# Đặt biến môi trường NODE_ENV là production
# Điều này cho phép Next.js chạy ở chế độ tối ưu hóa cho production
ENV NODE_ENV production
# Tắt telemetry của Next.js
ENV NEXT_TELEMETRY_DISABLED 1

# Sao chép các file cần thiết cho production từ giai đoạn 'builder'
# Chỉ sao chép những gì cần thiết để chạy ứng dụng, giữ cho image nhỏ gọn
COPY --from=builder /usr/src/app/public ./public
COPY --from=builder /usr/src/app/.next ./.next
# Chỉ sao chép node_modules cần thiết cho production (nếu có)
# Next.js standalone output sẽ xử lý việc này hiệu quả hơn
# Tuy nhiên, để đơn giản, chúng ta vẫn sao chép node_modules từ builder
# Cân nhắc sử dụng 'output: "standalone"' trong next.config.js để tối ưu
COPY --from=builder /usr/src/app/node_modules ./node_modules
COPY --from=builder /usr/src/app/package.json ./package.json
# COPY --from=builder /usr/src/app/package-lock.json ./package-lock.json


# (Tùy chọn nhưng khuyến nghị cho security) Tạo user không phải root để chạy ứng dụng
# RUN addgroup --system --gid 1001 nodejs
# RUN adduser --system --uid 1001 nextjs
# USER nextjs
# Nếu bạn sử dụng output 'standalone' của Next.js, phần COPY sẽ khác:
# COPY --from=builder --chown=nextjs:nodejs /usr/src/app/.next/standalone ./
# COPY --from=builder --chown=nextjs:nodejs /usr/src/app/.next/static ./.next/static

# Mở cổng 3000 (hoặc cổng bạn cấu hình cho Next.js production)
EXPOSE 3000
# Lệnh để khởi chạy ứng dụng ở chế độ production bằng npm
# Lệnh này sẽ chạy server production của Next.js
CMD ["npm", "start"]
