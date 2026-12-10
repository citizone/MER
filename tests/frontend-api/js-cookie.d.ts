// The frontend API client imports js-cookie, which ships no types; the
// frontend tsconfig tolerates it via allowJs, root tsc needs this shim
// when frontend-api tests import the real client.
declare module "js-cookie";
