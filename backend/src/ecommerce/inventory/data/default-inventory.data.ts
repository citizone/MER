// Ví dụ (có thể không dùng file này nếu tạo inventory tự động từ products)
export const defaultInitialInventoryData = [
   { productSku: 'ATN-BSC-CT-001', stockQuantity: 100, location: 'Kho Chính' },
   { productSku: 'QJN-SKN-FT-002', stockQuantity: 50 }, // Location không bắt buộc
   { productSku: 'XYZ-PREM-HD-003', stockQuantity: 75, location: 'Kho Phụ A' },
   { productSku: 'ABC-ECO-LT-004', stockQuantity: 200, location: 'Kho Chính' },
   { productSku: 'LMN-DLX-BW-005', stockQuantity: 25 },
   { productSku: 'CFG-ULT-RD-006', stockQuantity: 120, location: 'Kho Hàng Trưng Bày' },
   { productSku: 'TUV-STD-GR-007', stockQuantity: 80, location: 'Kho Chính' },
   { productSku: 'PQR-ENT-YL-008', stockQuantity: 0, location: 'Kho Phụ B' }, // Ví dụ hết hàng
   { productSku: 'VBN-MID-BL-009', stockQuantity: 60 },
   { productSku: 'HJK-PRO-WH-010', stockQuantity: 150, location: 'Kho Đối Tác' },
   { productSku: 'ATN-BSC-CT-011', stockQuantity: 30, location: 'Cửa Hàng Quận 1' }, // SKU có thể có biến thể
   { productSku: 'QJN-SKN-FT-012', stockQuantity: 5, location: 'Hàng Mẫu' }, // Số lượng ít
];