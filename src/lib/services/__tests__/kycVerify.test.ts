import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const surepassPost = vi.fn();
const logKycRequest = vi.fn(async () => 1);
const rateLimit = vi.fn(async () => null as unknown);

vi.mock("@/lib/surepass", () => ({
  isSurepassConfigured: () => true,
  surepassPost: (...a: unknown[]) => surepassPost(...a),
  logKycRequest: (...a: unknown[]) => (logKycRequest as any)(...a),
  maskMiddle: (v: string) => v,
  sha256Hex: (v: string) => v,
}));
vi.mock("@/lib/rateLimit", () => ({ rateLimit: (...a: unknown[]) => (rateLimit as any)(...a) }));

// Every lookup resolves to "nothing on file"; inserts succeed.
vi.mock("@/lib/supabase-admin", () => {
  const b: any = new Proxy(() => b, {
    get: (_t, prop) => (prop === "then" ? undefined : prop === "maybeSingle" ? async () => ({ data: null, error: null }) : b),
    apply: () => b,
  });
  return { supabaseAdmin: { from: () => b } };
});

import { verifyBankAccount, verifyPanNumber } from "../kycVerify";

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body }) as Response;

beforeEach(() => {
  vi.clearAllMocks();
  rateLimit.mockResolvedValue(null);
  logKycRequest.mockResolvedValue(1);
});

describe("verifyPanNumber", () => {
  it("verifies when the name matches, and logs it", async () => {
    surepassPost.mockResolvedValue(reply(200, { success: true, data: { full_name: "DAKSH KUMAR BHASIN", client_id: "c1" } }));
    const r = await verifyPanNumber("u1", "ABCDE1234F", "Daksh Bhasin");
    expect(r.status).toBe("verified");
    expect(logKycRequest).toHaveBeenCalledWith(expect.objectContaining({ serviceType: "pan", status: "verified" }));
  });

  it("rejects a name mismatch", async () => {
    surepassPost.mockResolvedValue(reply(200, { success: true, data: { full_name: "SOMEONE ELSE" } }));
    expect((await verifyPanNumber("u1", "ABCDE1234F", "Daksh Bhasin")).status).toBe("rejected");
  });

  it("rejects initials-only against a real name", async () => {
    surepassPost.mockResolvedValue(reply(200, { success: true, data: { full_name: "ARUN BASU" } }));
    expect((await verifyPanNumber("u1", "ABCDE1234F", "A B")).status).toBe("rejected");
  });

  it("stops at the rate limit without calling SurePass", async () => {
    rateLimit.mockResolvedValue({ status: 429 });
    const r = await verifyPanNumber("u1", "ABCDE1234F", "Daksh Bhasin");
    expect(r.status).toBe("pending");
    expect(surepassPost).not.toHaveBeenCalled();
  });

  it.each([429, 500, 503])("treats provider %i as 'try later', not a rejection", async (code) => {
    surepassPost.mockResolvedValue(reply(code, { message: "boom" }));
    const r = await verifyPanNumber("u1", "ABCDE1234F", "Daksh Bhasin");
    expect(r.status).toBe("pending");
    expect(logKycRequest).not.toHaveBeenCalled();
  });

  it("treats a network failure as 'try later'", async () => {
    surepassPost.mockRejectedValue(new Error("timeout"));
    const r = await verifyPanNumber("u1", "ABCDE1234F", "Daksh Bhasin");
    expect(r.status).toBe("pending");
    expect(logKycRequest).not.toHaveBeenCalled();
  });

  it("still logs a real rejection (bad PAN, 4xx)", async () => {
    surepassPost.mockResolvedValue(reply(422, { message: "Invalid PAN" }));
    expect((await verifyPanNumber("u1", "ABCDE1234F", "Daksh Bhasin")).status).toBe("rejected");
    expect(logKycRequest).toHaveBeenCalledWith(expect.objectContaining({ status: "rejected" }));
  });
});

describe("verifyBankAccount", () => {
  it("does not log a network failure as a failed verification", async () => {
    surepassPost.mockRejectedValue(new Error("down"));
    const r = await verifyBankAccount("u1", "123456789012", "HDFC0001234", "Daksh Bhasin");
    expect(r).toMatchObject({ verified: false, rateLimited: true });
    expect(logKycRequest).not.toHaveBeenCalled();
  });

  it("does not log a provider 5xx as a failed verification", async () => {
    surepassPost.mockResolvedValue(reply(502, { message: "bad gateway" }));
    const r = await verifyBankAccount("u1", "123456789012", "HDFC0001234", "Daksh Bhasin");
    expect(r).toMatchObject({ verified: false, rateLimited: true });
    expect(logKycRequest).not.toHaveBeenCalled();
  });
});
