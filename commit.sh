#!/bin/bash

# ----- CẤU HÌNH -----
# Điền tên 2 remote của bạn đã cấu hình ở Bước 1 vào đây.
REMOTE_1="origin"
REMOTE_2="merxify"
# --------------------

# Lấy tên branch hiện tại
current_branch=$(git symbolic-ref --short HEAD)

# Kiểm tra xem có thông điệp commit được cung cấp không
if [ -z "$1" ]; then
  echo "❌ Lỗi: Bạn chưa nhập thông điệp commit."
  echo "👉 Cách dùng: ./commit.sh \"Thông điệp commit của bạn\""
  exit 1
fi

# Thực hiện git add và git commit
echo "🔄 Đang staging và commit..."
git add .
git commit -m "$1"

# Kiểm tra xem commit có thành công không
if [ $? -ne 0 ]; then
  echo "❌ Lỗi: Lệnh 'git commit' thất bại."
  exit 1
fi

echo "✅ Commit thành công tại branch '$current_branch' với message: \"$1\""
echo "---"

# Push lên remote thứ nhất
echo "🚀 Đang push lên remote '$REMOTE_1'..."
git push $REMOTE_1 $current_branch

if [ $? -ne 0 ]; then
  echo "❌ Lỗi: Push lên remote '$REMOTE_1' thất bại."
  exit 1 # Thoát nếu push đầu tiên lỗi
fi

echo "✅ Push thành công lên '$REMOTE_1'."
echo "---"

# Push lên remote thứ hai
echo "🚀 Đang push lên remote '$REMOTE_2'..."
git push $REMOTE_2 $current_branch

if [ $? -ne 0 ]; then
  echo "❌ Lỗi: Push lên remote '$REMOTE_2' thất bại."
  exit 1 # Thoát nếu push thứ hai lỗi
fi

echo "✅ Push thành công lên '$REMOTE_2'."
echo "---"
echo "🎉 Hoàn tất! Đã push thành công lên cả 2 repository."