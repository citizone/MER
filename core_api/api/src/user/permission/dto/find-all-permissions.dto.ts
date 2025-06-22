
export class FindAllPermissionsDto {
	page: number;
	limit: number;
	search?: string;
	group?: string;
	sortBy?: string;
	sortOrder: 'asc' | 'desc';
}