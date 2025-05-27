// ./admin/vite.config.js (hoặc .ts)

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react'; // Hoặc plugin tương ứng của bạn (ví dụ: @vitejs/plugin-react-swc)

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [
		react(), // Hoặc plugin của bạn, ví dụ: pluginReactSwc() nếu bạn dùng @vitejs/plugin-react-swc
	],
	server: {
		host: true, // QUAN TRỌNG: Buộc Vite lắng nghe trên 0.0.0.0
		port: 3011, // Có thể đặt ở đây, hoặc để Vite nhận từ CLI
	                // Nếu bạn đặt ở đây, cờ --port từ CLI vẫn có thể ghi đè
		// watch: { // Tùy chọn: Có thể hữu ích cho Docker volumes trên một số hệ thống
		//   usePolling: true,
		// }
	},
});
