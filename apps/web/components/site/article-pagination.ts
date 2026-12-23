/**
 * Crawlable pagination for the article listing (/bai-viet) and its
 * category pages. The old "load more" button kept every article past
 * the first screen out of the server HTML, so crawlers never saw a
 * listing link to them (111 static articles, 17 linked from
 * /bai-viet). Real pagination URLs — /bai-viet/trang/2,
 * /bai-viet/danh-muc/<slug>/trang/2 — put every article on exactly
 * one listing page with a normal dofollow anchor, while search/tag
 * filtering stays client-side on top.
 *
 * Page 1 keeps the editorial layout (5 featured + 12 grid = 17);
 * later pages are plain 12-card grids. Page 1's URL is the listing
 * itself, never /trang/1 (that path redirects to the listing).
 */
export const ARTICLE_FEATURED_COUNT = 5;
export const ARTICLE_GRID_PAGE_SIZE = 12;
export const ARTICLE_FIRST_PAGE_SIZE =
	ARTICLE_FEATURED_COUNT + ARTICLE_GRID_PAGE_SIZE;

export function articleTotalPages(total: number): number {
	if (total <= ARTICLE_FIRST_PAGE_SIZE) return 1;
	return (
		1 +
		Math.ceil((total - ARTICLE_FIRST_PAGE_SIZE) / ARTICLE_GRID_PAGE_SIZE)
	);
}

/** [start, end) slice of the newest-first list shown on `page`. */
export function articlePageRange(
	total: number,
	page: number,
): { start: number; end: number; page: number; totalPages: number } {
	const totalPages = articleTotalPages(total);
	const clamped = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
	if (clamped === 1)
		return {
			start: 0,
			end: Math.min(total, ARTICLE_FIRST_PAGE_SIZE),
			page: 1,
			totalPages,
		};
	const start =
		ARTICLE_FIRST_PAGE_SIZE + (clamped - 2) * ARTICLE_GRID_PAGE_SIZE;
	return {
		start,
		end: Math.min(total, start + ARTICLE_GRID_PAGE_SIZE),
		page: clamped,
		totalPages,
	};
}

/** Pagination href under a listing base ("/bai-viet" or a category). */
export function articlePageHref(basePath: string, page: number): string {
	return page <= 1 ? basePath : `${basePath}/trang/${page}`;
}
