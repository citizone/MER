# MER Extension SDK — viết plugin cho site khách

Extension là cách tùy biến riêng cho một khách khi cấu hình
(`customization-engine`) không đủ — **không fork lõi**. Một extension gồm
hai phần: **manifest** khai báo (đăng ký qua API) và **handler code** đăng ký
trong tiến trình API qua `ExtensionSdkService.on(...)`. Admin dùng chung theo
chuẩn `template_admin`; extension chỉ khai báo điểm mở rộng để admin tự dựng
menu/màn hình/widget từ cấu hình.

## 1. Chính sách phiên bản API công khai (SDK-05)

Mỗi manifest khai báo `apiVersion` — phiên bản API công khai extension được
viết theo. Chính sách hiện hành (`PUBLIC_API_POLICY`):

| Trường                   | Ý nghĩa                                               |
| ------------------------ | ----------------------------------------------------- |
| `currentVersion`         | Phiên bản API hiện tại của host                       |
| `supportedVersions`      | Các phiên bản còn được hỗ trợ                         |
| `deprecatedVersions`     | Phiên bản đã deprecated kèm `sunsetDate` ngừng hỗ trợ |
| `minExtensionApiVersion` | Phiên bản thấp nhất còn cài được                      |

Quy tắc tương thích (`checkApiCompatibility(apiVersion)`):

- **Khác major** với host → `incompatible`, đăng ký bị chặn ngay.
- **Minor thấp hơn** host (cùng major) → `compatible`, vẫn chạy bình thường.
- **Deprecated** → `deprecated`, vẫn chạy nhưng có cảnh báo và ngày ngừng hỗ
  trợ (`sunsetDate`); nên nâng `apiVersion` trước ngày đó.
- **Minor mới hơn host** hoặc **thấp hơn mức tối thiểu** → `incompatible`
  (extension cần host mới hơn / đã quá cũ).

Xem chính sách đang áp dụng: `GET /api/v1/orgs/:orgId/extension-sdk/policy`
(quyền `extension-sdk.read`).

## 2. Manifest plugin (SDK-03)

```json
{
	"code": "sample-loyalty-badge",
	"name": "Huy hiệu khách thân thiết (mẫu)",
	"version": "1.0.0",
	"apiVersion": "1.2.0",
	"description": "Gắn huy hiệu khách thân thiết khi có đơn mới.",
	"hooks": ["orderCreated", "afterCreate"],
	"adminExtensions": [
		{
			"type": "menu",
			"key": "loyalty-badge",
			"label": "Khách thân thiết",
			"path": "/admin/extensions/loyalty-badge",
			"order": 90
		},
		{
			"type": "widget",
			"key": "loyalty-badge-summary",
			"label": "Tổng quan khách thân thiết",
			"component": "template_admin/widgets/stat-card",
			"order": 10
		}
	],
	"permissions": ["customer-crm.read", "pos-sales.read"]
}
```

Quy tắc validate (mọi lỗi field báo **cùng lúc** trong
`400 VALIDATION_FAILED` + `details.fields`):

- `code`: slug chữ thường/số/gạch ngang, duy nhất trong site (trùng → 409).
- `version`, `apiVersion`: semver; `apiVersion` không tương thích bị chặn.
- `hooks`: chỉ hook trong danh mục chuẩn (mục 3), không trùng.
- `adminExtensions`: xem mục 4.
- `permissions`: dạng `module.hanh-dong` (ví dụ `customer-crm.read`) — chỉ
  khai báo quyền extension thực sự cần.

Vòng đời theo site (org):

| Thao tác         | API                                            | Ghi chú                                                                    |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Đăng ký          | `POST .../extension-sdk/plugins`               | Chỉ ghi manifest, chưa chạy                                                |
| Cài              | `POST .../extension-sdk/plugins/:code/install` | Bắt đầu nhận hook + hiện admin extension                                   |
| Tắt / bật lại    | `POST .../plugins/:code/disable` · `/enable`   | Tắt là ngừng hook và ẩn điểm mở rộng                                       |
| Gỡ               | `POST .../plugins/:code/uninstall`             | Chỉ gỡ bản cài; đăng ký và dữ liệu plugin giữ nguyên, cài lại là dùng tiếp |
| Danh sách đã cài | `GET .../extension-sdk/installed`              | Kèm manifest và trạng thái                                                 |

Mọi thao tác cần quyền `extension-sdk.manage` (đọc: `extension-sdk.read`)
và đều cách ly theo site: plugin của site khác là 404.

## 3. Hook sự kiện (SDK-01)

Danh mục hook chuẩn: `GET .../extension-sdk/hooks`.

| Hook                                             | Khi nào                               | Chặn được? |
| ------------------------------------------------ | ------------------------------------- | ---------- |
| `beforeCreate` / `beforeUpdate` / `beforeDelete` | Trước khi tạo/sửa/xoá đối tượng       | Có         |
| `afterCreate` / `afterUpdate` / `afterDelete`    | Sau khi đối tượng đã thay đổi         | Không      |
| `orderCreated` / `orderPaid`                     | Đơn hàng mới / đã thanh toán          | Không      |
| `entryPublished`                                 | Bài nội dung CMS được xuất bản        | Không      |
| `siteProvisioned`                                | Site khách được cấp phát từ blueprint | Không      |

Đăng ký handler trong code (plugin phải đã cài + đang bật cho site đó, và
hook phải khai báo trong manifest):

```ts
const off = sdk.on(
	tenantId,
	"orderCreated",
	"sample-loyalty-badge",
	async (payload, context) => {
		// payload: dữ liệu sự kiện; context: { tenantId, hook, pluginCode }
	},
);

// Chặn một hành động sắp xảy ra (chỉ hook before*):
sdk.on(tenantId, "beforeDelete", "sample-loyalty-badge", (payload) => {
	if (isProtected(payload)) {
		return { block: true, reason: "Đối tượng đang được bảo vệ" };
	}
});
```

Ngữ nghĩa `emit(tenantId, hook, payload)`:

- Handler chạy **theo thứ tự đăng ký**, chỉ của plugin đang cài + bật
  (tắt/gỡ plugin là handler tự ngừng, không cần hủy đăng ký).
- Handler ném lỗi được **cách ly**: lỗi ghi vào `results[]` với
  `status: "error"`, các handler còn lại vẫn chạy, `emit` không vỡ.
- Handler `before*` trả `{ block: true, reason }` thì chuỗi dừng,
  kết quả `blocked: true` kèm `blockedBy` và `blockReason`.
- `on(...)` trả hàm hủy đăng ký handler.

## 4. Điểm mở rộng admin (SDK-02)

`adminExtensions[]` trong manifest, bốn loại:

| `type`   | Bắt buộc thêm        | Ý nghĩa                                                |
| -------- | -------------------- | ------------------------------------------------------ |
| `menu`   | `path` (bắt đầu `/`) | Mục menu trong admin dùng chung                        |
| `screen` | `component`          | Màn hình riêng, render bằng component `template_admin` |
| `action` | —                    | Hành động/nút trên màn hình chuẩn                      |
| `widget` | `component`          | Widget trên dashboard                                  |

`component` là tên component theo chuẩn `template_admin` — extension không
mang theo admin riêng. Frontend admin đọc
`GET .../extension-sdk/admin-extensions` để lấy tổng hợp điểm mở rộng của
mọi plugin đang cài + bật (đã sắp xếp ổn định theo loại, `order`, `key`)
rồi dựng menu/màn hình/widget từ cấu hình đó.

## 5. Extension mẫu hoàn chỉnh (SDK-07)

Manifest mẫu `SAMPLE_EXTENSION` (ở trên, mã `sample-loyalty-badge`) đăng ký
và cài được ngay trên chính sách hiện hành. Handler mẫu:

```ts
import { ExtensionSdkService } from "@mer/backend-modules";

export function registerLoyaltyBadge(
	sdk: ExtensionSdkService,
	tenantId: string,
) {
	sdk.on(
		tenantId,
		"orderCreated",
		"sample-loyalty-badge",
		async (payload) => {
			const order = payload as { customerId?: string; totalVnd?: number };
			if (!order.customerId) return;
			// Cộng điểm / gắn huy hiệu cho khách qua service của module sở hữu
			// dữ liệu (CRM/POS) — extension không truy cập thẳng database.
			return { badgeCheckedFor: order.customerId };
		},
	);
}
```

Quy trình đưa một extension vào vận hành:

1. Viết manifest + handler theo tài liệu này, chọn `apiVersion` bằng
   `currentVersion` trong policy.
2. Đăng ký manifest cho site khách, cài plugin, kiểm tra
   `admin-extensions` và hook trên môi trường thử.
3. Khi host nâng API: kiểm tra `checkApiCompatibility` — deprecated thì nâng
   `apiVersion` trước `sunsetDate`, khác major thì phải cập nhật extension
   trước khi nâng host cho site đó.
