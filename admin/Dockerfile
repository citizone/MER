# ./admin/Dockerfile

# Stage 1: Builder - Cài đặt dependencies và build ứng dụng cho production
FROM node:18-alpine AS builder
WORKDIR /usr/src/app

# Sao chép package.json và package-lock.json (nếu có)
# Đảm bảo các tệp này tồn tại trong thư mục ./admin (build context)
COPY package.json ./
COPY package-lock.json* ./
# Dấu * sau package-lock.json để xử lý trường hợp tệp không tồn tại mà không gây lỗi build

# Cài đặt dependencies cho việc build
# Sử dụng npm ci để cài đặt chính xác từ package-lock.json, nhanh hơn và an toàn hơn cho build
# Nếu package-lock.json không tồn tại, nó sẽ báo lỗi.
# Nếu bạn muốn linh hoạt hơn (ví dụ: package-lock.json có thể không luôn được commit),
# bạn có thể dùng `RUN npm install` nhưng `npm ci` được khuyến nghị cho build.
RUN npm ci

# Sao chép toàn bộ mã nguồn còn lại
COPY . .

# Build ứng dụng Next.js cho production
# Biến môi trường NEXT_PUBLIC_API_URL sẽ được truyền từ docker-compose.yml
# Hoặc bạn có thể đặt giá trị mặc định ở đây nếu cần
# ARG NEXT_PUBLIC_API_URL
# ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
RUN npm run build

# Stage 2: Development - Dành cho môi trường phát triển với hot-reloading
FROM node:18-alpine AS development
WORKDIR /usr/src/app

# Sao chép package.json và package-lock.json* từ build context
COPY package.json ./
COPY package-lock.json* ./

# Cài đặt dependencies
RUN npm ci

# Sao chép toàn bộ mã nguồn còn lại từ build context
# Điều này sẽ ghi đè package.json và package-lock.json đã copy ở trên,
# nhưng node_modules đã được cài đặt đúng cách.
COPY . .

# Mở cổng mà Next.js chạy
EXPOSE 3011

# Lệnh mặc định để chạy ứng dụng ở chế độ development trên cổng 3011
# Sẽ bị ghi đè bởi `command` trong docker-compose.yml nếu có
CMD ["npm", "run", "dev", "--", "--port", "3011"]

# Stage 3: Production - Chạy ứng dụng đã được build
FROM node:18-alpine AS production
WORKDIR /usr/src/app

# Sao chép package.json và package-lock.json* để cài đặt production dependencies
COPY package.json ./
COPY package-lock.json* ./

# Chỉ cài đặt production dependencies
# npm ci sẽ tự động bỏ qua devDependencies
RUN npm ci --only=production

# Sao chép các tệp đã build từ stage 'builder'
COPY --from=builder /usr/src/app/.next ./.next
COPY --from=builder /usr/src/app/public ./public
# COPY --from=builder /usr/src/app/package.json ./package.json # Đã copy ở trên
# COPY --from=builder /usr/src/app/node_modules ./node_modules # Đã cài đặt production dependencies

# Mở cổng mà Next.js chạy
EXPOSE 3011

# Lệnh để chạy ứng dụng Next.js ở chế độ production trên cổng 3011
CMD ["npm", "run", "dev", "--", "--port", "3011"]
