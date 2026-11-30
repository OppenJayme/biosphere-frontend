import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/env", () => ({ env: { NEXT_PUBLIC_API_URL: "http://curator.test" } }));
vi.mock("@/lib/session", () => ({
  verifySession: vi.fn().mockResolvedValue({ id: "synthetic-developer" }),
  getAccessToken: vi.fn().mockResolvedValue("synthetic-token"),
}));

import { revalidatePath } from "next/cache";
import { approveInvitationAction, reconcileInvitationAction, requestInvitationAction } from "./actions";
import { loadInvitationTable } from "./api";
import { UNCONFIRMED_REQUEST, UNCONFIRMED_RESULT } from "./form";
import { parseInvitationListQuery } from "./types";

const REQUEST_ID = "11111111-1111-4111-8111-111111111111";

function requestBody(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST_ID,
    email: "ana@usc.edu.ph",
    fullName: "Ana Reyes",
    role: "CURATOR",
    status: "PENDING",
    approverRole: "DEVELOPER",
    requestedBy: { id: "22222222-2222-4222-8222-222222222222", fullName: "Maria Santos", role: "CURATOR" },
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
    createdAccountId: null,
    createdAt: "2026-11-29T00:00:00.000Z",
    canReview: true,
    canCancel: false,
    bootstrap: false,
    needsCheck: false,
    canReconcile: false,
    ...overrides,
  };
}

function pageBody(items: unknown[], counts: Record<string, number>, total = items.length) {
  return {
    items,
    total,
    page: 1,
    limit: 10,
    counts: { needsAction: 0, open: 0, decided: 0, all: 0, ...counts },
    bootstrapAvailable: false,
  };
}

const approve = () => approveInvitationAction(REQUEST_ID, {}, new FormData());

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("approveInvitationAction", () => {
  it("reports success with the address the invitation went to", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(requestBody({ status: "APPROVED" }))));

    expect(await approve()).toEqual({ success: "Approved. A password-setup invitation was sent to ana@usc.edu.ph." });
  });

  it("lost response: the approval succeeded remotely, so it never says it failed or invites a retry", async () => {
    // The backend approved and emailed, then the connection dropped before the reply arrived.
    const remoteApproval = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", remoteApproval);

    const result = await approve();

    expect(remoteApproval).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ message: UNCONFIRMED_RESULT, uncertain: true });
    expect(result.message).not.toMatch(/could not be saved|try again\./i);
    // The list is refreshed so the real status shows on reload.
    expect(revalidatePath).toHaveBeenCalledWith("/users");
    expect(revalidatePath).toHaveBeenCalledWith("/developer");
  });

  it("an unreadable success reply is also unconfirmed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ unexpected: true })));

    expect(await approve()).toEqual({ message: UNCONFIRMED_RESULT, uncertain: true });
  });

  it("a 503 without the backend's NOT_SENT guarantee does not claim the request is still waiting", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ message: "Service Unavailable" }, { status: 503 })),
    );

    const result = await approve();

    expect(result).toEqual({ message: UNCONFIRMED_RESULT, uncertain: true });
  });

  it("UNCONFIRMED from the backend asks for a status check", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({ message: "We could not confirm…", outcome: "UNCONFIRMED" }, { status: 500 }),
      ),
    );

    expect(await approve()).toEqual({ message: UNCONFIRMED_RESULT, uncertain: true });
  });

  it("NOT_SENT from the backend says a retry is safe", async () => {
    const message = "The invitation email could not be sent. Try again later.";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ message, outcome: "NOT_SENT" }, { status: 503 })),
    );

    expect(await approve()).toEqual({ message: `${message} Nothing was sent, so you can try again.` });
  });

  it("a refusal shows the backend's reason", async () => {
    const message = "You cannot review your own request.";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ message }, { status: 403 })));

    expect(await approve()).toEqual({ message });
  });
});

describe("requestInvitationAction", () => {
  function form() {
    const data = new FormData();
    data.set("fullName", "Ana Reyes");
    data.set("email", "ana@usc.edu.ph");
    data.set("role", "CURATOR");
    return data;
  }

  it("keeps what was typed when the result is unconfirmed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    const result = await requestInvitationAction({ values: { email: "", fullName: "", role: "CURATOR" } }, form());

    expect(result).toEqual({
      values: { email: "ana@usc.edu.ph", fullName: "Ana Reyes", role: "CURATOR" },
      message: UNCONFIRMED_REQUEST,
      uncertain: true,
    });
  });
});

describe("reconcileInvitationAction", () => {
  it("says the account was confirmed when the check linked it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(requestBody({ status: "APPROVED" }))));

    const result = await reconcileInvitationAction(REQUEST_ID, {}, new FormData());

    expect(result.success).toMatch(/^Confirmed: the invitation to ana@usc\.edu\.ph was sent/);
  });

  it("says nothing was sent when the check reopened the request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(requestBody({ status: "PENDING" }))));

    const result = await reconcileInvitationAction(REQUEST_ID, {}, new FormData());

    expect(result.success).toMatch(/nothing was sent .* waiting for approval again/);
  });
});

describe("loadInvitationTable", () => {
  it("asks the backend to filter and page, and opens on an old pending request behind 120 decided ones", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json(pageBody([requestBody()], { needsAction: 1, open: 1, decided: 120, all: 121 })));
    vi.stubGlobal("fetch", fetchMock);

    const table = await loadInvitationTable(parseInvitationListQuery({}));

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("/account-invitations?view=needs-action&page=1&limit=10");
    expect(table?.view).toBe("needs-action");
    expect(table?.page.items.map((item) => item.id)).toEqual([REQUEST_ID]);
    expect(table?.page.counts.decided).toBe(120);
  });

  it("falls back to all open requests when none need this person", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(pageBody([], { open: 3, decided: 2, all: 5 })))
      .mockResolvedValueOnce(Response.json(pageBody([requestBody({ canReview: false })], { open: 3, decided: 2, all: 5 }, 3)));
    vi.stubGlobal("fetch", fetchMock);

    const table = await loadInvitationTable(parseInvitationListQuery({}));

    expect((fetchMock.mock.calls[1] as [string])[0]).toContain("view=open");
    expect(table?.view).toBe("open");
    expect(table?.page.total).toBe(3);
  });

  it("uses the view and page from the URL as given", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(pageBody([], { decided: 30, all: 30 }, 30)));
    vi.stubGlobal("fetch", fetchMock);

    await loadInvitationTable(parseInvitationListQuery({ invites: "decided", invitesPage: "3", invitesLimit: "25" }));

    expect((fetchMock.mock.calls[0] as [string])[0]).toContain("view=decided&page=3&limit=25");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("parseInvitationListQuery", () => {
  it("falls back on unknown or out-of-range values", () => {
    expect(parseInvitationListQuery({ invites: "everything", invitesPage: "-2", invitesLimit: "999" })).toEqual({
      view: undefined,
      page: 1,
      limit: 10,
    });
  });
});
