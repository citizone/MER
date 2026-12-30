# Khôi phục nhánh và dữ liệu
Commit thay khung có một parent giữ nguyên cây nguồn cũ. Để phục hồi mã nguồn, tạo nhánh từ develop, dùng git revert trên commit thay khung và review diff trước khi merge.

Chạy stack với volume riêng. Trước khi đổi schema ở môi trường có dữ liệu, sao lưu bằng pg_dump -Fc, khôi phục thử sang DB độc lập bằng pg_restore và kiểm tra migration cùng các truy vấn nghiệp vụ. Không trỏ scaffold vào DB cũ khi chưa có kế hoạch chuyển dữ liệu.
