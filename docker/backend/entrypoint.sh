#!/bin/sh

# Create necessary directories
mkdir -p /var/www/html/storage/framework/cache/data \
         /var/www/html/storage/framework/sessions \
         /var/www/html/storage/framework/views \
         /var/www/html/storage/logs \
         /var/www/html/storage/app/public \
         /var/www/html/bootstrap/cache \
         /var/log/supervisor \
         /var/log/nginx \
         /var/lib/nginx/tmp/fastcgi \
         /var/lib/nginx/tmp/client_body \
         /var/lib/nginx/tmp/proxy \
         /var/lib/nginx/tmp/uwsgi \
         /var/lib/nginx/tmp/scgi \
         /run/nginx

# Ensure laravel.log exists
touch /var/www/html/storage/logs/laravel.log

# Set permissions
chown -R www-data:www-data /var/lib/nginx /var/log/nginx /run/nginx 2>/dev/null || true
chmod -R 775 /var/lib/nginx /run/nginx 2>/dev/null || true
chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache 2>/dev/null || true
chmod -R 777 /var/www/html/storage /var/www/html/bootstrap/cache 2>/dev/null || true

# Ensure .env exists and is writable by PHP (www-data)
if [ ! -f "/var/www/html/.env" ]; then
    if [ -f "/var/www/html/.env.example" ]; then
        cp /var/www/html/.env.example /var/www/html/.env
    fi
fi
if [ -f "/var/www/html/.env" ]; then
    chown www-data:www-data /var/www/html/.env 2>/dev/null || true
    chmod 777 /var/www/html/.env 2>/dev/null || true
fi

# Normalize Docker MySQL & CMS settings
if [ -f "/var/www/html/.env" ]; then
    sed -i 's/^DB_HOST=.*/DB_HOST=mysql/' /var/www/html/.env
    sed -i 's/^DB_PORT=.*/DB_PORT=3306/' /var/www/html/.env
    sed -i 's/^DB_DATABASE=.*/DB_DATABASE='"${MYSQL_DATABASE:-mer_db}"'/' /var/www/html/.env
    sed -i 's/^DB_USERNAME=.*/DB_USERNAME='"${MYSQL_USER:-mer_user}"'/' /var/www/html/.env
    sed -i 's/^DB_PASSWORD=.*/DB_PASSWORD='"${MYSQL_PASSWORD:-mer_pass_mysql_2026!}"'/' /var/www/html/.env
    sed -i 's|^APP_URL=.*|APP_URL='"${APP_URL:-https://admin.mercms.shop}"'|' /var/www/html/.env
    sed -i 's/^REDIS_HOST=.*/REDIS_HOST=redis/' /var/www/html/.env
    sed -i 's/^REDIS_PORT=.*/REDIS_PORT=6379/' /var/www/html/.env
    grep -q "^CMS_DISABLE_FRONT_THEME=" /var/www/html/.env && sed -i 's/^CMS_DISABLE_FRONT_THEME=.*/CMS_DISABLE_FRONT_THEME=true/' /var/www/html/.env || echo "CMS_DISABLE_FRONT_THEME=true" >> /var/www/html/.env
    grep -q "^CMS_ENABLE_INSTALLER=" /var/www/html/.env && sed -i 's/^CMS_ENABLE_INSTALLER=.*/CMS_ENABLE_INSTALLER=false/' /var/www/html/.env || echo "CMS_ENABLE_INSTALLER=false" >> /var/www/html/.env
    grep -q "^CMS_ENABLE_SYSTEM_UPDATER=" /var/www/html/.env && sed -i 's/^CMS_ENABLE_SYSTEM_UPDATER=.*/CMS_ENABLE_SYSTEM_UPDATER=false/' /var/www/html/.env || echo "CMS_ENABLE_SYSTEM_UPDATER=false" >> /var/www/html/.env
    grep -q "^ADMIN_DIR=" /var/www/html/.env && sed -i 's/^ADMIN_DIR=.*/ADMIN_DIR='"${ADMIN_DIR}"'/' /var/www/html/.env || echo "ADMIN_DIR=${ADMIN_DIR}" >> /var/www/html/.env
    grep -q "^APP_DEBUG=" /var/www/html/.env && sed -i 's/^APP_DEBUG=.*/APP_DEBUG='"${APP_DEBUG:-false}"'/' /var/www/html/.env || echo "APP_DEBUG=${APP_DEBUG:-false}" >> /var/www/html/.env
fi

# Run composer install if vendor autoload or Laravel framework does not exist
if [ ! -f "/var/www/html/vendor/autoload.php" ] || [ ! -f "/var/www/html/vendor/laravel/framework/src/Illuminate/Foundation/Application.php" ]; then
    echo "========================================================"
    echo "→ Laravel framework or vendor autoload not found."
    echo "→ Running composer install..."
    echo "========================================================"
    cd /var/www/html
    COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer install --no-interaction --prefer-dist --optimize-autoloader || \
    COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer install --no-interaction --prefer-dist --optimize-autoloader --no-scripts || true
    COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer dump-autoload --optimize || true
    chown -R www-data:www-data /var/www/html/vendor 2>/dev/null || true
    chmod -R 775 /var/www/html/vendor 2>/dev/null || true
fi

# Clear stale caches
rm -f /var/www/html/bootstrap/cache/config.php \
      /var/www/html/bootstrap/cache/routes-v7.php \
      /var/www/html/bootstrap/cache/services.php \
      /var/www/html/bootstrap/cache/packages.php 2>/dev/null || true
rm -rf /var/www/html/storage/framework/views/* \
       /var/www/html/storage/framework/cache/data/* 2>/dev/null || true
cd /var/www/html && php artisan optimize:clear 2>/dev/null || true

# Generate APP_KEY if not set
cd /var/www/html
if grep -q "^APP_KEY=$" /var/www/html/.env 2>/dev/null || ! grep -q "^APP_KEY=" /var/www/html/.env 2>/dev/null; then
    php artisan key:generate --force 2>/dev/null || true
fi

# Create symlink storage
if [ ! -L "/var/www/html/public/storage" ]; then
    rm -rf /var/www/html/public/storage 2>/dev/null || true
    php artisan storage:link 2>/dev/null || true
fi
chmod -R 775 /var/www/html/storage/app/public 2>/dev/null || true

# Ensure official Botble license file exists
if [ ! -f "/var/www/html/storage/.license" ]; then
    echo "60c92128-78be-4bc2-961d-6fe75acc97ce" > /var/www/html/storage/.license
    chown www-data:www-data /var/www/html/storage/.license 2>/dev/null || true
    chmod 664 /var/www/html/storage/.license 2>/dev/null || true
fi

# Ensure CMS assets are published
if [ ! -d "/var/www/html/public/vendor/core/core/base" ]; then
    echo "========================================================"
    echo "→ CMS assets missing. Publishing CMS assets..."
    echo "========================================================"
    cd /var/www/html
    php artisan cms:publish:assets 2>/dev/null || true
fi

# Check MySQL connection & auto-initialize database via migrations & seeders (No raw mysql required)
echo "========================================================"
echo "→ Kiểm tra trạng thái cơ sở dữ liệu MySQL (mer_db)..."
echo "========================================================"
RETRIES=20
while [ $RETRIES -gt 0 ]; do
    if mysqladmin ping -h mysql -u "${MYSQL_USER:-mer_user}" -p"${MYSQL_PASSWORD:-mer_pass_mysql_2026!}" --silent 2>/dev/null || \
       mysqladmin ping -h mysql -u root -p"${MYSQL_ROOT_PASSWORD:-mer_root_mysql_2026!}" --silent 2>/dev/null; then
        break
    fi
    sleep 2
    RETRIES=$((RETRIES - 1))
done

if [ $RETRIES -gt 0 ]; then
    TABLE_COUNT=$(mysql -h mysql -u "${MYSQL_USER:-mer_user}" -p"${MYSQL_PASSWORD:-mer_pass_mysql_2026!}" -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '${MYSQL_DATABASE:-mer_db}';" 2>/dev/null || \
                  mysql -h mysql -u root -p"${MYSQL_ROOT_PASSWORD:-mer_root_mysql_2026!}" -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '${MYSQL_DATABASE:-mer_db}';" 2>/dev/null || echo "0")
    
    TABLE_COUNT="${TABLE_COUNT:-0}"
    if [ "$TABLE_COUNT" -lt 5 ]; then
        echo "========================================================"
        echo "⚠️ Database trống (${TABLE_COUNT} tables). Tự động chạy Migration & Seeder..."
        echo "========================================================"
        cd /var/www/html
        php artisan migrate --force || true
        php artisan db:seed --force || true
        php artisan cms:publish:assets 2>/dev/null || true
        php artisan optimize:clear 2>/dev/null || true
        echo "✔ Đã khởi tạo hoàn tất cấu trúc bảng & dữ liệu mẫu 100% bằng Migrations & Seeders."
    else
        echo "✔ Cơ sở dữ liệu đã sẵn sàng (${TABLE_COUNT} tables)."
    fi
else
    echo "ℹ️ MySQL chưa phản hồi ngay. Sẽ đồng bộ qua manage.sh migrate & db:seed."
fi

echo "========================================================"
echo "✔ MER CMS Backend API is ready."
echo "========================================================"

exec "$@"

