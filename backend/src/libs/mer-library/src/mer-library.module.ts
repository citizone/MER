import { Module } from '@nestjs/common';
import { MerUtilsService } from '@mer-library/mer-library.service';

// Nếu bạn muốn các service trong thư viện này có sẵn ở mọi nơi
// mà không cần import MerLibraryModule vào từng module cụ thể,
// bạn có thể đánh dấu nó là @Global(). Tuy nhiên, hãy cẩn thận khi dùng @Global().
// @Global()
@Module({
	providers: [MerUtilsService],
	exports: [MerUtilsService], // Xuất service để các module khác có thể inject
})
export class MerLibraryModule {}

