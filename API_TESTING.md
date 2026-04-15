# API Documentation & Testing

## 📚 Xem API Documentation

API documentation được tạo bằng **Scribe** với giao diện **Elements** (Redoc-style).

### Truy cập Documentation

- **HTML Documentation**: http://localhost/docs
- **OpenAPI Spec**: http://localhost/docs/openapi.yaml
- **Postman Collection**: http://localhost/docs/collection.json

### Tính năng

- ✅ Giao diện đẹp, dễ đọc (Elements theme - giống Redoc)
- ✅ Try It Out - Test API trực tiếp trên trình duyệt
- ✅ Tự động generate từ code
- ✅ Hỗ trợ OpenAPI 3.0
- ✅ Export Postman Collection

## 🧪 Automated Testing

### Test Locally

Chạy script test:

```bash
./test-api.sh
```

Hoặc chạy trực tiếp PHPUnit:

```bash
cd apps/backend
php artisan test --testsuite=Feature --filter=ApiHealthCheckTest
```

### Test với GitHub Actions

Mỗi khi push code lên GitHub, GitHub Actions sẽ tự động:

1. ✅ Chạy tất cả API tests
2. ✅ Generate API documentation
3. ✅ Kiểm tra tất cả endpoints có hoạt động không
4. ✅ Upload test results

Workflow file: `.github/workflows/api-tests.yml`

### Test Coverage

Tests hiện tại kiểm tra:

- ✅ Toàn bộ API routes `/api/v1` không trả lỗi server 5xx
- ✅ Mọi API route `/api/v1` đều có mặt trong OpenAPI spec
- ✅ API documentation có accessible không
- ✅ OpenAPI spec có accessible không
- ✅ Postman collection có accessible không

## 🔄 Cập nhật Documentation

Mỗi khi thêm/sửa API endpoint, chạy lệnh:

```bash
cd apps/backend
php artisan scribe:generate
```

Documentation sẽ được tự động cập nhật tại `/docs`.

## 🛠️ Cấu hình

### Scribe Config

File cấu hình: `apps/backend/config/scribe.php`

Các cấu hình quan trọng:

```php
'theme' => 'elements',  // Sử dụng Elements theme (Redoc-style)
'type' => 'laravel',    // Generate as Laravel Blade view
'try_it_out' => [
    'enabled' => true,  // Cho phép test API trên browser
],
```

### Thêm Documentation cho API

Sử dụng annotations trong Controller:

```php
/**
 * Get user profile
 * 
 * @group User Management
 * 
 * @authenticated
 * 
 * @response 200 {
 *   "id": 1,
 *   "name": "John Doe",
 *   "email": "john@example.com"
 * }
 */
public function profile(Request $request)
{
    return response()->json($request->user());
}
```

## 🚀 Đề xuất Tools khác

### 1. Postman (Recommended)

- Import collection từ `/docs/collection.json`
- Tạo automated tests với Postman CLI (Newman)
- Chạy collection tests trong CI/CD

```bash
# Cài Newman
npm install -g newman

# Chạy tests
newman run apps/backend/public/docs/collection.json
```

### 2. Pest PHP (Modern Testing)

Thay thế PHPUnit bằng Pest cho syntax đẹp hơn:

```bash
cd apps/backend
composer require pestphp/pest --dev --with-all-dependencies
php artisan pest:install
```

### 3. Laravel Pint (Code Quality)

Đảm bảo code quality:

```bash
cd apps/backend
./vendor/bin/pint
```

### 4. Swagger UI (Alternative)

Nếu muốn dùng Swagger UI thay vì Elements:

```php
// config/scribe.php
'theme' => 'default',
```

## 📝 Best Practices

1. **Luôn chạy tests trước khi commit**
   ```bash
   ./test-api.sh
   ```

2. **Update documentation sau khi thay đổi API**
   ```bash
   cd apps/backend
   php artisan scribe:generate
   ```

3. **Sử dụng annotations đầy đủ** trong Controllers để documentation rõ ràng

4. **Test coverage** - Thêm tests cho mọi endpoint mới

5. **CI/CD** - Đảm bảo GitHub Actions pass trước khi merge

## 🔗 Links

- [Scribe Documentation](https://scribe.knuckles.wtf/)
- [Laravel Testing](https://laravel.com/docs/testing)
- [Postman](https://www.postman.com/)
- [Newman CLI](https://learning.postman.com/docs/running-collections/using-newman-cli/command-line-integration-with-newman/)
