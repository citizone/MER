const path = require('path');
const { defineConfig } = require('@vue/cli-service');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = defineConfig({
	transpileDependencies: ['vuetify'],
	lintOnSave: false,
	publicPath: "/",
	css: {
		extract: false,
	},
	configureWebpack: {
		plugins: [
			new CopyWebpackPlugin({
				patterns: [
					{
						from: path.resolve(__dirname, 'src/assets/css'),
						to: path.resolve(__dirname, 'dist/css'),
					},
				],
			}),
		],
	},
	devServer: {
		allowedHosts: ['shop.citizone.store'],
		client: {
			webSocketURL: 'wss://shop.citizone.store/ws',
		},
	}
});