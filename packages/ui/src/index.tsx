import type { ReactNode } from "react";
export function PageTitle({ children }: { children: ReactNode }) {
    return <h1>{children}</h1>;
}
export * from "./seo";
