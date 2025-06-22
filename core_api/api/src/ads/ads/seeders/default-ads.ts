import { CreateAdDto } from '../dto/create-ad.dto';
import { AdsLocation } from '../schemas/ads.schema'; // Import Mongoose enum from schema file
import { AdsTypeDocument } from '../../ads-type/schemas/ads-type.schema'; // Import Mongoose document type

// Define a type for the mapping of ad type keys to their full objects
type AdsTypeMap = { [key: string]: AdsTypeDocument }; // Use AdsTypeDocument

/**
 * @description
 * Generates the default list of ads to be seeded.
 * This function requires a map of ad types to correctly associate ads with their types.
 *
 * @param adsTypes - A map where keys are the ad type keys (e.g., 'BANNER_ADS')
 * and values are the corresponding AdsType Mongoose Document objects.
 * @returns An array of CreateAdDto objects ready for seeding.
 */
export const getDefaultAds = (adsTypes: AdsTypeMap): CreateAdDto[] => {
    const defaultAds: CreateAdDto[] = [];

    const bannerAdsType = adsTypes['BANNER_ADS'];
    const popupAdsType = adsTypes['POPUP_ADS'];
    const productAdsType = adsTypes['PRODUCT_ADS'];

    // --- Banner Ads ---
    if (bannerAdsType) {
       defaultAds.push(
          {
             name: 'Large Homepage Banner',
             key: 'HOME_BANNER_LARGE_01',
             sortOrder: 1,
             adsTypeId: bannerAdsType._id.toString(), // Use ._id.toString() for Mongoose ObjectId
             urlLink: 'https://example.com/banner-home-large',
             openNewTab: true,
             image: 'https://picsum.photos/1200/400?random=1',
             mobileImage: 'https://picsum.photos/600/200?random=1',
             location: AdsLocation.HOME_PAGE_TOP,
             expiredAt: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
             status: true,
          },
          {
             name: 'New Sidebar Banner',
             key: 'SIDEBAR_BANNER_01',
             sortOrder: 2,
             adsTypeId: bannerAdsType._id.toString(), // Use ._id.toString() for Mongoose ObjectId
             urlLink: 'https://example.com/sidebar-ad',
             openNewTab: false,
             image: 'https://picsum.photos/300/600?random=2',
             location: AdsLocation.SIDEBAR,
             expiredAt: new Date(new Date().setFullYear(new Date().getFullYear() + 2)),
             status: true,
          },
       );
    }

    // --- Popup Ads ---
    if (popupAdsType) {
       defaultAds.push({
          name: 'Special Offer Popup',
          key: 'SPECIAL_OFFER_POPUP',
          sortOrder: 1,
          adsTypeId: popupAdsType._id.toString(), // Use ._id.toString() for Mongoose ObjectId
          urlLink: 'https://example.com/special-offer',
          openNewTab: true,
          image: 'https://picsum.photos/600/400?random=3',
          status: true,
       });
    }

    // --- Product Ads ---
    if (productAdsType) {
       defaultAds.push({
          name: 'Product A Ad',
          key: 'PRODUCT_A_AD',
          sortOrder: 1,
          adsTypeId: productAdsType._id.toString(), // Use ._id.toString() for Mongoose ObjectId
          urlLink: 'https://example.com/product-a',
          openNewTab: false,
          image: 'https://picsum.photos/400/400?random=4',
          location: AdsLocation.PRODUCT_DETAIL,
          status: true,
       });
    }

    // You can easily add more default ads here in the future
    return defaultAds;
};