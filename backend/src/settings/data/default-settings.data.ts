import { CreateSettingDto } from '@settings/dto/create-setting.dto';

export const defaultSettingsData: CreateSettingDto[] = [
	// --- General Site Information ---
	{
		key: 'site_name',
		value: 'My Awesome NestJS App',
		description: 'The main title of the website, displayed in the browser tab and header.',
	},
	{
		key: 'site_tagline',
		value: 'Building the future, one line of code at a time.',
		description: 'A short, catchy phrase or tagline for the website.',
	},
	{
		key: 'site_description',
		value: 'A fantastic application built with NestJS and love.',
		description: 'A short description of the website, used for SEO purposes and meta tags.',
	},
	{
		key: 'site_logo_url',
		value: '/assets/images/logo.png', // Default path, can be changed
		description: 'URL or path to the site logo image.',
	},
	{
		key: 'site_favicon_url',
		value: '/assets/images/favicon.ico', // Default path
		description: 'URL or path to the site favicon.',
	},
	{
		key: 'admin_email',
		value: 'admin@example.com',
		description: 'The primary email address for administrative notifications and contact.',
	},
	{
		key: 'default_language',
		value: 'en', // e.g., 'en', 'vi', 'fr'
		description: 'Default language for the website content and user interface.',
	},
	{
		key: 'timezone',
		value: 'UTC', // e.g., 'UTC', 'Asia/Ho_Chi_Minh', 'America/New_York'
		description: 'Default timezone for the application to handle dates and times correctly.',
	},
	{
		key: 'copyright_text',
		value: `© ${new Date().getFullYear()} My Awesome NestJS App. All rights reserved.`,
		description: 'Copyright notice displayed in the site footer.',
	},

	// --- User Management & Authentication ---
	{
		key: 'allow_registration',
		value: true,
		description: 'Controls whether new users can register on the site.',
	},
	{
		key: 'require_email_verification',
		value: true,
		description: 'If true, new users must verify their email address before full access.',
	},
	{
		key: 'default_user_role',
		value: 'subscriber', // e.g., 'subscriber', 'member', 'user'
		description: 'The default role assigned to new users upon registration.',
	},
	{
		key: 'enable_google_login',
		value: false,
		description: 'Allow users to sign in/sign up using their Google account.',
	},
	{
		key: 'enable_facebook_login',
		value: false,
		description: 'Allow users to sign in/sign up using their Facebook account.',
	},
	// Add more for other OAuth providers if needed (e.g., GitHub, Twitter)

	// --- Email Configuration ---
	{
		key: 'mailer_from_email',
		value: 'noreply@example.com',
		description: 'The \'From\' email address for system-generated emails (e.g., password resets, notifications).',
	},
	{
		key: 'mailer_from_name',
		value: 'My Awesome NestJS App Support',
		description: 'The \'From\' name displayed in system-generated emails.',
	},
	{
		key: 'mailer_transport', // 'smtp', 'sendmail', 'log' (for dev)
		value: 'log',
		description: 'Method used for sending emails. For production, typically "smtp". "log" prints emails to console.',
	},
	// Note: SMTP credentials (host, port, user, pass) should be in .env, not default settings.

	// --- Content Display & Pagination ---
	{
		key: 'items_per_page',
		value: 10,
		description: 'Default number of items to display on paginated lists (e.g., blog posts, products).',
	},
	{
		key: 'date_format',
		value: 'YYYY-MM-DD', // e.g., 'MM/DD/YYYY', 'DD.MM.YYYY'
		description: 'Default format for displaying dates across the site.',
	},
	{
		key: 'time_format',
		value: 'HH:mm:ss', // e.g., 'h:mm A'
		description: 'Default format for displaying times across the site.',
	},
	{
		key: 'default_theme',
		value: 'light', // e.g., "light", "dark", or a specific theme name
		description: 'The default theme for the user interface.',
	},

	// --- SEO & Analytics ---
	{
		key: 'google_analytics_id',
		value: '', // e.g., 'UA-XXXXXXXXX-Y' or 'G-XXXXXXXXXX'
		description: 'Google Analytics Tracking ID. Leave empty to disable.',
	},
	{
		key: 'default_meta_keywords',
		value: 'nestjs, app, awesome, web application',
		description: 'Default meta keywords for SEO (comma-separated). Less important nowadays but can be included.',
	},

	// --- Operational & Maintenance ---
	{
		key: 'maintenance_mode',
		value: false,
		description: 'Puts the site into maintenance mode, making it temporarily unavailable to most users.',
	},
	{
		key: 'maintenance_mode_message',
		value: 'Our site is currently undergoing scheduled maintenance. We should be back shortly. Thank you for your patience.',
		description: 'Message displayed to users when the site is in maintenance mode.',
	},

	// --- Security & Performance ---
	{
		key: 'session_timeout_minutes',
		value: 120, // 2 hours
		description: 'Duration in minutes before an inactive user session expires and they are logged out.',
	},
	{
		key: 'max_upload_size_mb',
		value: 5, // 5 Megabytes
		description: 'Maximum allowed file size for uploads in Megabytes.',
	},
	{
		key: 'allowed_upload_mimetypes',
		value: 'image/jpeg,image/png,image/gif,application/pdf',
		description: 'Comma-separated list of allowed MIME types for file uploads.',
	},
	{
		key: 'api_rate_limit_max_requests',
		value: 100,
		description: 'Maximum number of API requests allowed per window for a single IP/user.',
	},
	{
		key: 'api_rate_limit_window_seconds',
		value: 60, // 1 minute
		description: 'Time window in seconds for API rate limiting.',
	},

	// --- Legal & Compliance ---
	{
		key: 'terms_of_service_url',
		value: '/terms-of-service',
		description: 'URL to the Terms of Service page.',
	},
	{
		key: 'privacy_policy_url',
		value: '/privacy-policy',
		description: 'URL to the Privacy Policy page.',
	},
	{
		key: 'enable_cookie_consent',
		value: true,
		description: 'If true, display a cookie consent banner to new visitors (relevant for GDPR/CCPA).',
	},

	// --- Social Interaction (Example: Comments) ---
	{
		key: 'enable_comments',
		value: true,
		description: 'Allow users to post comments on relevant content (e.g., blog posts, articles).',
	},
	{
		key: 'require_comment_moderation',
		value: true,
		description: 'If true, new comments must be approved by an administrator before they are publicly visible.',
	},
	{
		key: 'comments_per_page',
		value: 20,
		description: 'Number of comments to display per page under a post/article.',
	},
];