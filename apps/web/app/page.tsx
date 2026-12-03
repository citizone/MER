import { PageTitle } from "@mer/ui";
import { messages } from "@mer/i18n";
import { merClient } from "@mer/api-client";
export const dynamic = "force-dynamic";
export default async function Home() {
    const copy = messages.vi;
    const client = merClient(process.env.API_ORIGIN ?? "http://localhost:3001");
    const result = await client
        .GET("/api/v1/health", { signal: AbortSignal.timeout(3000) })
        .catch(() => undefined);
    return (
        <main>
            <PageTitle>{copy.title}</PageTitle>
            <p role="status">
                {result?.data?.status === "ok" ? copy.online : copy.offline}
            </p>
        </main>
    );
}
