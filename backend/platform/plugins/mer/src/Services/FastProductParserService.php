<?php

namespace Botble\Mer\Services;

use Botble\Ecommerce\Enums\StockStatusEnum;
use Botble\Ecommerce\Models\Product;
use Botble\Media\Facades\RvMedia;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class FastProductParserService
{
    /**
     * Phân tích bóc tách toàn bộ thông tin sản phẩm từ chuỗi dữ liệu thô (SEO text/content)
     */
    public function parse(string $rawText): array
    {
        $text = str_replace(["\r\n", "\r"], "\n", trim($rawText));

        // 1. Trích xuất SEO Title
        $seoTitle = '';
        if (preg_match('/SEO\s*Title\s*:?\s*(.*?)(?=\s*SEO\s*desc|\s*Permalink|\s*Slug|\n\n|$)/usi', $text, $matches)) {
            $seoTitle = trim($matches[1]);
        }
        // Loại bỏ phần đếm ký tự ví dụ "(53 ký tự)"
        $cleanSeoTitle = trim(preg_replace('/\(\s*\d+\s*ký\s*tự\s*\)/ui', '', $seoTitle));

        // 2. Trích xuất SEO Description
        $seoDesc = '';
        if (preg_match('/SEO\s*desc(?:ription)?\s*:?\s*(.*?)(?=\s*Permalink|\s*Slug|\s*Index|\s*Mô\s*tả|\n\n|$)/usi', $text, $matches)) {
            $seoDesc = trim($matches[1]);
        }
        $cleanSeoDesc = trim(preg_replace('/\(\s*\d+\s*ký\s*tự\s*\)/ui', '', $seoDesc));

        // 3. Trích xuất Permalink / Slug
        $permalink = '';
        if (preg_match('/(?:Permalink|Slug)\s*:?\s*([a-z0-9\-_]+)/usi', $text, $matches)) {
            $permalink = trim($matches[1]);
            $permalink = preg_replace('/(Index|Noindex)$/i', '', $permalink);
            $permalink = trim($permalink, '-_ ');
        }

        // 4. Trích xuất Index / Noindex
        $indexStatus = 'index';
        if (preg_match('/(?:Index\s*\/\s*Noindex|Robots)\s*:?\s*(Index|Noindex)/usi', $text, $matches)) {
            $indexStatus = strtolower(trim($matches[1])) === 'noindex' ? 'noindex' : 'index';
        }

        // 5. Trích xuất Tên sản phẩm
        $productName = '';
        if (preg_match('/Tên\s*sản\s*phẩm\s*:?\s*([^\n\r]+)/ui', $text, $matches)) {
            $productName = trim(strip_tags($matches[1]));
        }
        if (empty($productName) && !empty($cleanSeoTitle)) {
            // Cắt phần "Chính Hãng, Giá Tốt" ở đuôi nếu có
            $productName = trim(preg_replace('/[\,\-]?\s*(Chính Hãng|Giá Tốt|Bảo hành).*$/ui', '', $cleanSeoTitle));
        }

        // 6. Trích xuất Giá bán
        $price = 0;
        if (preg_match('/Giá\s*bán\s*:?\s*([0-9\.\,]+)\s*(?:đ|vnd|đồng)?/ui', $text, $matches)) {
            $cleanPrice = preg_replace('/[^0-9]/', '', $matches[1]);
            $price = (float) $cleanPrice;
        } elseif (preg_match('/giá\s*([0-9\.\,]+)\s*(?:đ|vnd|đồng)/ui', $text, $matches)) {
            $cleanPrice = preg_replace('/[^0-9]/', '', $matches[1]);
            $price = (float) $cleanPrice;
        }
        if ($price >= 1000 && $price < 50000) {
            $price *= 1000;
        }

        // 7. Trích xuất Thời hạn bảo hành
        $warranty = '12 tháng';
        if (preg_match('/Bảo\s*hành\s*:?\s*([^\n\r\t]+)/ui', $text, $matches)) {
            $warranty = trim(strip_tags($matches[1]));
        }

        // 8. Trích xuất Mô tả ngắn (Đoạn mở đầu giới thiệu)
        $shortDescription = '';
        if (preg_match('/Mô\s*tả\s*chi\s*tiết\s*sản\s*phẩm[^\n]*\s*(.*?)(?=\s*[🌟\*\-]?\s*Đặc\s*điểm\s*nổi\s*bật|\s*[📊\*\-]?\s*Thông\s*số\s*kỹ\s*thuật|\n\n\n|$)/usi', $text, $matches)) {
            $shortDescription = trim(strip_tags($matches[1]));
        }
        if (empty($shortDescription) && !empty($cleanSeoDesc)) {
            $shortDescription = $cleanSeoDesc;
        }

        // 9. Trích xuất Đặc điểm nổi bật (Highlights)
        $highlights = [];
        if (preg_match('/(?:🌟\s*)?Đặc\s*điểm\s*nổi\s*bật\s*(.*?)(?=(?:📊\s*)?Thông\s*số\s*kỹ\s*thuật|Hạng\s*mục|$)/usi', $text, $matches)) {
            $highlightSection = trim($matches[1]);
            $lines = explode("\n", $highlightSection);
            $buffer = '';
            foreach ($lines as $line) {
                $line = trim($line);
                if (empty($line)) {
                    continue;
                }
                if (preg_match('/^(?:[\*\-\•]|\d+\.|\b)([^:]+):\s*(.*)$/u', $line, $itemMatches)) {
                    if (!empty($buffer)) {
                        $highlights[] = $buffer;
                    }
                    $buffer = [
                        'title' => trim(ltrim($itemMatches[1], "*-• \t")),
                        'desc'  => trim($itemMatches[2]),
                    ];
                } elseif (is_array($buffer)) {
                    $buffer['desc'] .= ' ' . $line;
                }
            }
            if (is_array($buffer)) {
                $highlights[] = $buffer;
            }
        }

        // 10. Trích xuất Thông số kỹ thuật chi tiết (Specs Table)
        $specs = [];
        if (preg_match('/(?:📊\s*)?Thông\s*số\s*kỹ\s*thuật(?:\s*chi\s*tiết)?\s*(.*?)$/usi', $text, $matches)) {
            $specsSection = trim($matches[1]);
            // Bỏ qua dòng tiêu đề cột "Hạng mụcThông số kỹ thuật" nếu dính liền
            $specsSection = preg_replace('/^Hạng\s*mục\s*(?:Thông\s*số\s*kỹ\s*thuật)?/ui', '', $specsSection);

            $knownLabels = [
                'Tên sản phẩm', 'Vi xử lý (CPU)', 'Vi xử lý', 'CPU',
                'Bộ nhớ (RAM)', 'Bộ nhớ RAM', 'RAM',
                'Ổ cứng (SSD)', 'Ổ cứng', 'SSD',
                'Màn hình', 'Card đồ họa', 'VGA', 'GPU',
                'Hệ điều hành', 'Pin', 'Trọng lượng', 'Kích thước',
                'Bảo hành', 'Giá bán', 'Kết nối', 'Cổng giao tiếp',
                'Xuất xứ', 'Thương hiệu', 'Màu sắc'
            ];

            // Sắp xếp nhãn dài trước ngắn sau để tránh trùng khớp nhầm
            usort($knownLabels, fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));

            // Thử bóc tách theo regex các nhãn phổ biến
            $pattern = '/(' . implode('|', array_map('preg_quote', $knownLabels)) . ')\s*:?\s*([^\n\r]+)/ui';
            if (preg_match_all($pattern, $specsSection, $allMatches, PREG_SET_ORDER)) {
                foreach ($allMatches as $m) {
                    $k = trim($m[1]);
                    $v = trim($m[2]);
                    if (!empty($v) && !isset($specs[$k])) {
                        $specs[$k] = $v;
                    }
                }
            }

            // Nếu text bị dính liền không xuống dòng:
            if (count($specs) < 3) {
                $rawSpecsText = str_replace(["\t", "  "], " ", $specsSection);
                $regexPattern = '/(' . implode('|', array_map(fn($l) => preg_quote($l, '/'), $knownLabels)) . ')/u';
                $parts = preg_split($regexPattern, $rawSpecsText, -1, PREG_SPLIT_DELIM_CAPTURE | PREG_SPLIT_NO_EMPTY);

                for ($i = 0; $i < count($parts) - 1; $i++) {
                    $k = trim($parts[$i]);
                    if (in_array($k, $knownLabels, true)) {
                        $v = trim($parts[$i + 1] ?? '');
                        if (!empty($v) && !in_array($v, $knownLabels, true)) {
                            $specs[$k] = $v;
                            $i++;
                        }
                    }
                }
            }
        }

        // Nếu permalink vẫn rỗng, sinh từ tên sản phẩm
        if (empty($permalink) && !empty($productName)) {
            $permalink = Str::slug($productName);
        }

        // 11. Biên soạn nội dung HTML đầy đủ chuẩn SEO (rendered_content)
        $renderedContent = $this->buildHtmlContent($productName, $shortDescription, $highlights, $specs, $warranty);

        return [
            'raw_text'          => $rawText,
            'product_name'      => $productName,
            'seo_title'         => $cleanSeoTitle ?: ($productName . ' Chính Hãng, Giá Tốt | Linh Kiện Anh Mập'),
            'seo_description'   => $cleanSeoDesc ?: $shortDescription,
            'permalink'         => $permalink,
            'index'             => $indexStatus,
            'price'             => $price,
            'warranty'          => $warranty,
            'short_description' => $shortDescription,
            'highlights'        => $highlights,
            'specs'             => $specs,
            'rendered_content'  => $renderedContent,
        ];
    }

    /**
     * Tạo mã HTML đẹp chuẩn Bootstrap/Tabler cho phần nội dung chi tiết
     */
    protected function buildHtmlContent(string $name, string $intro, array $highlights, array $specs, string $warranty): string
    {
        $html = '';

        if (!empty($intro)) {
            $html .= '<p class="lead fw-normal text-muted mb-4">' . nl2br(e($intro)) . '</p>' . "\n";
        }

        if (!empty($highlights)) {
            $html .= '<div class="product-highlights mb-4">' . "\n";
            $html .= '  <h3 class="text-primary mb-3"><i class="ti ti-sparkles me-2"></i>🌟 Đặc điểm nổi bật</h3>' . "\n";
            $html .= '  <ul class="list-group list-group-flush mb-3">' . "\n";
            foreach ($highlights as $hl) {
                if (is_array($hl)) {
                    $title = e($hl['title'] ?? '');
                    $desc = e($hl['desc'] ?? '');
                    $html .= "    <li class=\"list-group-item px-0 py-2 border-0 d-flex align-items-start\">\n";
                    $html .= "      <span class=\"badge bg-primary-subtle text-primary rounded-pill me-2 mt-1\"><i class=\"ti ti-check fs-6\"></i></span>\n";
                    $html .= "      <div><strong>{$title}:</strong> {$desc}</div>\n";
                    $html .= "    </li>\n";
                } else {
                    $html .= "    <li class=\"list-group-item px-0 py-2 border-0\">" . e($hl) . "</li>\n";
                }
            }
            $html .= '  </ul>' . "\n";
            $html .= '</div>' . "\n";
        }

        if (!empty($specs)) {
            $html .= '<div class="product-specs mb-4">' . "\n";
            $html .= '  <h3 class="text-primary mb-3"><i class="ti ti-cpu me-2"></i>📊 Thông số kỹ thuật chi tiết</h3>' . "\n";
            $html .= '  <div class="table-responsive">' . "\n";
            $html .= '    <table class="table table-bordered table-striped table-hover align-middle">' . "\n";
            $html .= '      <thead class="table-light">' . "\n";
            $html .= '        <tr><th style="width: 35%;" class="fw-bold">Hạng mục</th><th class="fw-bold">Thông số kỹ thuật</th></tr>' . "\n";
            $html .= '      </thead>' . "\n";
            $html .= '      <tbody>' . "\n";
            foreach ($specs as $key => $val) {
                $html .= "        <tr><td class=\"text-secondary fw-semibold\">" . e($key) . "</td><td class=\"fw-bold text-dark\">" . e($val) . "</td></tr>\n";
            }
            $html .= '      </tbody>' . "\n";
            $html .= '    </table>' . "\n";
            $html .= '  </div>' . "\n";
            $html .= '</div>' . "\n";
        }

        // Khối cam kết bảo hành và dịch vụ
        $html .= '<div class="product-warranty-card p-3 rounded-3 bg-light border border-primary-subtle mt-4">' . "\n";
        $html .= '  <h4 class="text-primary mb-2"><i class="ti ti-shield-check me-2"></i>Cam kết mua hàng tại Linh Kiện Anh Mập</h4>' . "\n";
        $html .= '  <p class="mb-1 text-dark">✓ <strong>Chính hãng 100%:</strong> Đầy đủ hóa đơn chứng từ, cam kết bồi thường 200% nếu phát hiện hàng giả.</p>' . "\n";
        $html .= "  <p class=\"mb-1 text-dark\">✓ <strong>Bảo hành uy tín:</strong> {$warranty}, 1 đổi 1 trong 30 ngày nếu phát sinh lỗi phần cứng từ nhà sản xuất.</p>\n";
        $html .= '  <p class="mb-0 text-dark">✓ <strong>Giao hàng hỏa tốc:</strong> Ship nhanh toàn quốc, kiểm tra hàng thoải mái trước khi thanh toán.</p>' . "\n";
        $html .= '</div>' . "\n";

        return $html;
    }

    /**
     * Tự động lưu hoặc cập nhật sản phẩm vào Botble Ecommerce
     */
    public function saveProduct(array $parsed, array $uploadedFiles = [], ?int $targetProductId = null): array
    {
        // 1. Tìm hoặc tạo mới Product
        if ($targetProductId) {
            $product = Product::query()->findOrFail($targetProductId);
            $isNew = false;
        } else {
            // Kiểm tra trùng lặp theo tên hoặc permalink để tránh tạo duplicate
            $existing = Product::query()
                ->where('name', $parsed['product_name'])
                ->orWhere('name', $parsed['product_name'] . ' tại Linh Kiện Anh Mập!')
                ->first();

            if ($existing) {
                $product = $existing;
                $isNew = false;
            } else {
                $product = new Product();
                $isNew = true;
            }
        }

        // 2. Điền thông tin cơ bản
        $product->name = $parsed['product_name'];
        if (!empty($parsed['short_description'])) {
            $product->description = $parsed['short_description'];
        }
        $product->content = $parsed['rendered_content'];

        if ($parsed['price'] > 0) {
            $product->price = $parsed['price'];
            $product->sale_price = 0;
        }

        $product->status = 'published';

        // Tự động gán tồn kho
        $product->with_storehouse_management = true;
        $product->quantity = 1000000;
        $product->allow_checkout_when_out_of_stock = true;
        $product->stock_status = StockStatusEnum::IN_STOCK;

        if (empty($product->sku)) {
            $product->sku = 'LKAM-' . strtoupper(Str::random(6)) . rand(100, 999);
        }

        // 3. Tự động nhận diện Thương hiệu (Brand) dùng chung qua ProductTaxonomyService
        $matchedBrand = ProductTaxonomyService::detectBrand($parsed['product_name'] . ' ' . $parsed['seo_title']);
        if ($matchedBrand) {
            $product->brand_id = $matchedBrand->id;
        }

        // 4. Xử lý tải ảnh lên Media Library dùng chung qua ProductMediaService
        $savedImagePaths = ProductMediaService::uploadFiles($uploadedFiles);
        if (!empty($savedImagePaths)) {
            $product->image = $savedImagePaths[0];
            $product->images = json_encode(array_values($savedImagePaths));
        }

        $product->save();

        // Định dạng SKU theo ID sản phẩm chuẩn: LKAM-{ID}
        $formattedSku = ProductTaxonomyService::formatSku($product->id);
        if ($product->sku !== $formattedSku) {
            $product->sku = $formattedSku;
            $product->saveQuietly();
        }

        // 5. Tự động liên kết Danh mục (Category Hierarchy)
        ProductTaxonomyService::syncProductCategories($product, [], $parsed['product_name']);

        // 6. Tạo / Cập nhật Slug chuẩn xác
        $slugKey = !empty($parsed['permalink']) ? $parsed['permalink'] : Str::slug($product->name);
        ProductTaxonomyService::saveSlug($product, $slugKey);

        // 7. Lưu SEO Metadata qua MetaBox
        ProductTaxonomyService::saveSeoMeta(
            $product,
            $parsed['seo_title'],
            $parsed['seo_description'],
            $parsed['index'] ?? 'index'
        );

        return [
            'success'      => true,
            'is_new'       => $isNew,
            'product_id'   => $product->id,
            'name'         => $product->name,
            'sku'          => $product->sku,
            'price'        => $product->price,
            'price_format' => number_format($product->price, 0, ',', '.') . ' đ',
            'image'        => $product->image ? RvMedia::getImageUrl($product->image) : null,
            'images_count' => count($savedImagePaths),
            'permalink'    => $slugKey,
            'edit_url'     => route('products.edit', $product->id),
            'view_url'     => url($slugKey),
        ];
    }
}
