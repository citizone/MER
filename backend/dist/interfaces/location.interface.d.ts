export interface IGeocodingResult {
    lat: number;
    lng: number;
    formattedAddress: string;
}
export interface ILocationSuggestion {
    placeId: string;
    description: string;
}
export interface ISearchResult {
    results: IEnhancedCompany[];
    pagination: {
        total: number;
        page: number;
        limit: number;
        pages: number;
    };
    center: IGeocodingResult;
    search?: {
        originalRadius: number;
        actualRadius: number;
        wasRadiusIncreased: boolean;
    };
}
export interface ISearchCompanyParams {
    location: string;
    name?: string;
    type?: string;
    business_specialty?: string;
    page?: number;
    limit?: number;
    radiusKm?: number;
}
export interface IEnhancedUser {
    _id: any;
    first_name?: string;
    last_name?: string;
    email?: string;
    profession?: string;
    license_number?: string;
    license_state?: string;
    role?: string;
    address?: {
        address_line1?: string;
        city?: string;
        state?: string;
        zip_code?: string;
        country?: string;
    };
    distance?: number;
    [key: string]: any;
}
export interface IEnhancedCompany {
    _id: any;
    name?: string;
    business_specialty?: string;
    type?: string;
    website_url?: string;
    email?: string;
    phone?: string;
    fax?: string;
    status?: string;
    address?: {
        address_line1?: string;
        address_line2?: string;
        city?: string;
        state?: string;
        zip_code?: string;
        country?: string;
    };
    distance?: number;
    professionalUsers?: IEnhancedUser[];
    [key: string]: any;
}
