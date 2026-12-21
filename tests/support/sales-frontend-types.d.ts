// The frontend API client (frontend/src/lib/mer/api.ts) imports
// js-cookie, which ships no types; root tsc includes the frontend
// lib through the frontend-api suites, so declare the module here.
declare module "js-cookie";
