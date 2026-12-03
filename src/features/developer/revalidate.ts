import "server-only";
import { revalidatePath } from "next/cache";

/**
 * Every page of the Developer interface. A Developer action can change what any of them shows:
 * an access change or AR upload adds an audit entry, and the user and AR pages show their own
 * lists. /developer has no layout of its own, so each page is named.
 */
export const DEVELOPER_PAGES = ["/developer", "/developer/ar", "/developer/audit-logs"] as const;

export function revalidateDeveloperPages() {
  for (const path of DEVELOPER_PAGES) revalidatePath(path);
}
