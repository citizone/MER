#!/bin/bash

# Kiểm tra có đang ở branch develop không
current_branch=$(git symbolic-ref --short HEAD)

if [ "$current_branch" != "develop" ]
then
  echo "Lỗi: Bạn đang ở branch $current_branch. Hãy chuyển sang branch develop trước khi commit."
  exit 1
fi

#!/bin/bash

# File: commit.sh
# Usage: ./commit.sh "your commit message"

# Kiểm tra có thông điệp commit không
if [ -z "$1" ]
then
  echo "Lỗi: Bạn chưa nhập thông điệp commit"
  echo "Cách dùng: ./commit.sh \"Thông điệp commit của bạn\""
  exit 1
fi

# Thực hiện các lệnh git
git add .
git commit -m "$1"
git push origin develop

echo "✅ Đã commit và push thành công lên branch develop với message: \"$1\""
