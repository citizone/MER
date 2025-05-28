# ./frontend/Dockerfile

# Stage 1: Builder - Cài đặt dependencies và build ứng dụng cho production
FROM node:18-alpine AS builder
WORKDIR /usr/src/app

# Cài đặt pnpm toàn cục
RUN npm install -g pnpm

# Sao chép package.json và pnpm-lock.yaml
COPY package.json ./
COPY pnpm-lock.yaml ./

# Cài đặt dependencies cho việc build bằng pnpm
RUN pnpm install --frozen-lockfile

# Sao chép toàn bộ mã nguồn còn lại
COPY . .

# Build ứng dụng Vue.js cho production
# Script "build" thường là "vite build" hoặc "vue-cli-service build"
# Với pnpm, lệnh vẫn là pnpm run build
RUN pnpm run build

# Stage 2: Development - Dành cho môi trường phát triển với hot-reloading
FROM node:18-alpine AS development
WORKDIR /usr/src/app

# Cài đặt pnpm toàn cục
RUN npm install -g pnpm

# Sao chép package.json và pnpm-lock.yaml từ build context
COPY package.json ./
COPY pnpm-lock.yaml ./

# Cài đặt dependencies bằng pnpm
RUN pnpm install --frozen-lockfile

# Sao chép toàn bộ mã nguồn còn lại từ build context
COPY . .

# Mở cổng mà Vue.js dev server (Vite) sẽ chạy bên trong container
# Cổng mặc định của Vite
EXPOSE 5173

# Lệnh mặc định để chạy ứng dụng ở chế độ development
# Sẽ bị ghi đè bởi `command` trong docker-compose.yml nếu có
# Ví dụ: CMD ["pnpm", "run", "dev"] (để cờ --host và --port được truyền từ docker-compose)
# Hoặc nếu bạn muốn mặc định chạy với host: CMD ["pnpm", "run", "dev", "--", "--host"]
CMD ["pnpm", "run", "dev", "--", "--port", "5173"]

# Stage 3: Production - Chạy ứng dụng đã được build (ví dụ dùng Nginx hoặc serve)
FROM node:18-alpine AS production
# Hoặc bạn có thể dùng một image nhẹ hơn như nginx:alpine cho production

WORKDIR /usr/src/app

# Cài đặt pnpm toàn cục (nếu cần để chạy một server Node.js bằng pnpm)
# RUN npm install -g pnpm

# Sao chép package.json và pnpm-lock.yaml để cài đặt production dependencies (nếu có server Node.js)
# Nếu chỉ phục vụ static files, bước này có thể không cần thiết nếu dùng Nginx.
# COPY package.json ./
# COPY pnpm-lock.yaml ./
# RUN pnpm install --prod --frozen-lockfile

# Sao chép các tệp đã build từ stage 'builder'
# Vite thường build ra thư mục 'dist', Vue CLI cũng vậy.
COPY --from=builder /usr/src/app/dist ./dist

# Nếu bạn dùng một server Node.js đơn giản để phục vụ static files (ví dụ: 'serve')
# RUN npm install -g serve # Hoặc pnpm add -g serve
# EXPOSE 3000 # Cổng mà 'serve' sẽ chạy
# CMD ["serve", "-s", "dist", "-l", "3000"]

# Hoặc, nếu bạn dùng Nginx, bạn sẽ cần một cấu hình Nginx riêng.
# Ví dụ đơn giản (cần image nginx và file cấu hình nginx.conf):
# FROM nginx:alpine
# COPY --from=builder /usr/src/app/dist /usr/share/nginx/html
# COPY nginx.conf /etc/nginx/conf.d/default.conf # Bạn cần tạo file nginx.conf này
# EXPOSE 80
# CMD ["nginx", "-g", "daemon off;"]
CMD ["pnpm", "run", "dev", "--", "--port", "5173"]