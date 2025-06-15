# Stage 1: Development
# Sử dụng một Node image chính thức làm base image.
# Chọn một phiên bản LTS (Long Term Support) ổn định, ví dụ: 20-alpine cho dung lượng nhỏ.
FROM node:20-alpine AS development

# Cài đặt pnpm một cách toàn cục
# Node v20 đi kèm với corepack, có thể dùng `corepack enable && corepack prepare pnpm@latest --activate`
# Tuy nhiên, `npm install -g pnpm` vẫn phổ biến và dễ hiểu.
RUN npm install -g pnpm

# Thiết lập thư mục làm việc bên trong container
WORKDIR /usr/src/app

# Sao chép package.json và pnpm-lock.yaml (nếu có) vào thư mục làm việc
# Việc này giúp tận dụng Docker cache. Chỉ khi các file này thay đổi thì pnpm install mới chạy lại.
# Đảm bảo bạn có file pnpm-lock.yaml trong thư mục frontend của bạn sau khi chạy `pnpm install` lần đầu.
COPY package.json ./
COPY pnpm-lock.yaml ./

# Cài đặt các dependencies của dự án bằng pnpm
# Trong môi trường development, `pnpm install` là đủ.
# Đối với CI/CD hoặc production, `pnpm install --frozen-lockfile` được khuyến nghị để đảm bảo cài đặt nhất quán từ pnpm-lock.yaml.
RUN pnpm install

# Sao chép toàn bộ mã nguồn còn lại của ứng dụng vào thư mục làm việc trong container
# Đối với development, điều này có thể không quá quan trọng nếu bạn dùng volumes để mount code,
# nhưng nó hữu ích để image có thể tự chạy độc lập.
COPY . .

# Expose port mà Vue app (dev server) sẽ chạy bên trong container.
# Đã thay đổi sang 8080.
# `vue-cli-service serve` thường tôn trọng biến môi trường PORT.
EXPOSE 8080

# Lệnh mặc định để khởi chạy ứng dụng khi container bắt đầu.
# Lệnh này sẽ được override bởi `command: pnpm run serve` trong docker-compose.yml của bạn,
# nhưng việc có CMD ở đây là một good practice.
CMD ["pnpm", "run", "serve"]

# Stage 2: Production Build (ví dụ, nếu bạn muốn build cho production)
# FROM node:20-alpine AS builder
# WORKDIR /usr/src/app

# Cài đặt pnpm
# RUN npm install -g pnpm

# COPY package.json ./
# COPY pnpm-lock.yaml ./
# RUN pnpm install --frozen-lockfile --prod # Chỉ cài đặt production dependencies nếu cần
# COPY . .
# RUN pnpm run build

# Stage 3: Production Runtime (ví dụ, phục vụ bằng Nginx)
# FROM nginx:alpine AS production
# COPY --from=builder /usr/src/app/dist /usr/share/nginx/html
# # Cấu hình Nginx nếu cần, ví dụ: copy file nginx.conf tùy chỉnh
# # COPY nginx.conf /etc/nginx/nginx.conf
# EXPOSE 80
# CMD ["nginx", "-g", "daemon off;"]
