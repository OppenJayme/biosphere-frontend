import { describe, expect, it } from "vitest";
import { developerAuditDateRangeError, developerAuditHref, parseDeveloperAuditQuery } from "./audit-query";
import { isDeveloperNavActive } from "@/components/developer/DeveloperChrome";

describe("parseDeveloperAuditQuery", () => {
  it("reads valid filters from the URL", () => {
    expect(
      parseDeveloperAuditQuery({
        search: "  LOGIN ",
        result: "denied",
        module: "auth",
        fromDate: "2026-12-01",
        toDate: "2026-12-02",
        page: "3",
        limit: "50",
      }),
    ).toEqual({
      search: "LOGIN",
      result: "DENIED",
      module: "auth",
      fromDate: "2026-12-01",
      toDate: "2026-12-02",
      page: 3,
      limit: 50,
    });
  });

  it("drops malformed values and modules the Developer cannot view", () => {
    expect(
      parseDeveloperAuditQuery({
        result: "maybe",
        module: "specimens",
        fromDate: "12/01/2026",
        page: "-2",
        limit: "1000",
      }),
    ).toEqual({
      search: "",
      result: "",
      module: "",
      fromDate: "",
      toDate: "",
      page: 1,
      limit: 10,
    });
  });
});

describe("developerAuditHref", () => {
  const base = parseDeveloperAuditQuery({});

  it("is the bare page without filters", () => {
    expect(developerAuditHref(base)).toBe("/developer/audit-logs");
  });

  it("keeps the filters and replaces the changed fields", () => {
    const query = { ...base, module: "developer", result: "FAILED" as const, page: 2 };
    expect(developerAuditHref(query)).toBe("/developer/audit-logs?result=FAILED&module=developer&page=2");
    expect(developerAuditHref(query, { limit: 25 })).toBe(
      "/developer/audit-logs?result=FAILED&module=developer&limit=25&page=2",
    );
    expect(developerAuditHref(query, { page: 1 })).toBe("/developer/audit-logs?result=FAILED&module=developer");
  });
});

describe("developerAuditDateRangeError", () => {
  it("rejects a From date after the To date", () => {
    const query = parseDeveloperAuditQuery({ fromDate: "2026-12-02", toDate: "2026-12-01" });
    expect(developerAuditDateRangeError(query)).toMatch(/From date/);
    expect(developerAuditDateRangeError({ ...query, toDate: "2026-12-02" })).toBeNull();
  });
});

describe("isDeveloperNavActive", () => {
  it("marks User Management only on /developer itself", () => {
    expect(isDeveloperNavActive("/developer", "/developer")).toBe(true);
    expect(isDeveloperNavActive("/developer", "/developer/password")).toBe(false);
    expect(isDeveloperNavActive("/developer", "/developer/ar")).toBe(false);
  });

  it("marks a section on its own pages", () => {
    expect(isDeveloperNavActive("/developer/audit-logs", "/developer/audit-logs")).toBe(true);
    expect(isDeveloperNavActive("/developer/ar", "/developer/archive")).toBe(false);
  });
});
