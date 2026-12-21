export { RealEstateModule } from "./real-estate.module";
export { RealEstateService } from "./application/real-estate.service";
export type {
	BlueprintRegistrar,
	BlueprintRegistration,
	BlueprintRegistrationStatus,
	CallOptions,
	CreateLeadInput,
	CreateListingInput,
	CreateProjectInput,
	CreatePropertyInput,
	ListLeadsQuery,
	ListListingsQuery,
	ListPropertiesQuery,
	RealEstateServiceDeps,
	RejectListingInput,
	RenewListingInput,
	SearchListingsQuery,
	SetFeaturedInput,
	UpdateLeadInput,
} from "./application/real-estate.service";
export { InMemoryRealEstateStore } from "./application/real-estate-store";
export type { RealEstateStore } from "./application/real-estate-store";
export {
	LEAD_STATUSES,
	LEAD_TRANSITIONS,
	LEGAL_STATUSES,
	LISTING_KINDS,
	LISTING_STATUSES,
	PROJECT_STATUSES,
	PROPERTY_DIRECTIONS,
	PROPERTY_TYPES,
	REAL_ESTATE_BLUEPRINT,
	REAL_ESTATE_CODE_PATTERN,
} from "./domain/real-estate";
export type {
	LeadStatus,
	LegalStatus,
	ListingKind,
	ListingSearchItem,
	ListingStatus,
	ProjectStatus,
	Property,
	PropertyDirection,
	PropertyListing,
	PropertyType,
	RealEstateLead,
	RealEstateProject,
} from "./domain/real-estate";
export { REAL_ESTATE_PERMISSION } from "./presentation/http/permission";
