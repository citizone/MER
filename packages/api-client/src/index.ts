import createClient from "openapi-fetch";
import type { paths } from "./schema";
export const merClient = (baseUrl: string) => createClient<paths>({ baseUrl });
