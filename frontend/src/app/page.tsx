import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function Home() {
  const cookieStore = await cookies();
  const raw = cookieStore.get("authUser")?.value;
  let authorized = false;
  try {
    const session = raw ? JSON.parse(raw) : null;
    authorized = Boolean(
      session &&
        typeof session === "object" &&
        (session.token || session.sessionId) &&
        session.accountId &&
        session.orgId
    );
  } catch {
    authorized = false;
  }

  // A usable session goes to the dashboard; everyone else (no
  // cookie, or a corrupt one that would loop /login <-> /dashboard)
  // goes to the real login route. This used to redirect to a
  // nonexistent auth route — guests opening admin.mercms.shop/
  // landed on the 404 card.
  redirect(authorized ? "/dashboard" : "/login");
}
