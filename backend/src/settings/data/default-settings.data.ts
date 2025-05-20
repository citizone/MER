import { CreateSettingDto } from '@settings/dto/create-setting.dto';

export const defaultSettingsData: CreateSettingDto[] = [
	{
		key: 'site_name',
		value: 'My Awesome NestJS App',
		description: 'The main title of the website, displayed in the browser tab and header.',
	},
	{
		key: 'site_description',
		value: 'A fantastic application built with NestJS and love.',
		description: 'A short description of the website, used for SEO purposes.',
	},
	{
		key: 'admin_email',
		value: 'admin@example.com',
		description: 'The primary email address for administrative notifications.',
	},
	{
		key: 'items_per_page',
		value: 10,
		description: 'Default number of items to display on paginated lists.',
	},
	{
		key: 'maintenance_mode',
		value: false,
		description: 'Puts the site into maintenance mode, making it temporarily unavailable to users.',
	},
	{
		key: 'default_theme',
		value: 'light',
		description: 'The default theme for the user interface (e.g., "light" or "dark").',
	},
	{
		key: 'allow_registration',
		value: true,
		description: 'Controls whether new users can register on the site.',
	},
];