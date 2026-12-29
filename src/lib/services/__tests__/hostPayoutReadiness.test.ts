import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

type Tables = {
  host: { host_uuid: string } | null;
  pan: { id: number } | null;
  bank: { status: string } | null;
  payout: Record<string, unknown> | null;
  /** users.phone (unverified profile copy) -- must not count. */
  userPhone: string | null;
  /** auth.users.phone, the OTP-verified number that counts. */
  authPhone: string | null;
};
let tables: Tables;

// Minimal chainable stand-in for the supabase query builder: every filter is a
// no-op returning the builder, and maybeSingle() resolves the table's fixture.
vi.mock("@/lib/supabase-admin", () => ({
  supabaseAdmin: {
    from(table: string) {
      let service: string | null = null;
      const builder: any = {
        select: () => builder,
        order: () => builder,
        limit: () => builder,
        eq: (col: string, value: string) => {
          if (col === "service_type") service = value;
          return builder;
        },
        maybeSingle: async () => {
          if (table === "host") return { data: tables.host, error: null };
          if (table === "host_payout_methods") return { data: tables.payout, error: null };
          if (table === "users") return { data: { phone: tables.userPhone }, error: null };
          return { data: service === "pan" ? tables.pan : tables.bank, error: null };
        },
      };
      return builder;
    },
    auth: {
      admin: {
        getUserById: async () => ({ data: { user: { phone: tables.authPhone } }, error: null }),
      },
    },
  },
}));

const verifiedBankRecord = vi.fn(async (..._a: unknown[]) => null as unknown);
vi.mock("@/lib/services/payoutIdentity", () => ({ verifiedBankRecord: (...a: unknown[]) => verifiedBankRecord(...a) }));

import { getHostPayoutReadiness, PayoutNotReadyError } from "../hostPayoutReadiness";

const fullPayout = {
  razorpay_account_id: "acc_1",
  razorpay_stakeholder_id: "sth_1",
  razorpay_product_id: "prd_1",
  status: "onboarding",
};

beforeEach(() => {
  tables = {
    host: { host_uuid: "h1" },
    pan: { id: 1 },
    bank: { status: "success" },
    payout: fullPayout,
    userPhone: "+919999999999",
    authPhone: "+919999999999",
  };
});

describe("getHostPayoutReadiness", () => {
  it("keeps the saved account verified when a later attempt on another number failed", async () => {
    tables.payout = null;
    tables.bank = { status: "failed" };
    tables.payout = { bank_account_number: "123456789012" };
    verifiedBankRecord.mockResolvedValueOnce({ ifsc: "HDFC0001234", holderName: "X" });
    expect((await getHostPayoutReadiness("u1")).bankVerified).toBe(true);
    expect(verifiedBankRecord).toHaveBeenCalledWith("u1", "123456789012");
  });

  it("still blocks when the failed attempt was on the saved account", async () => {
    tables.bank = { status: "failed" };
    tables.payout = { bank_account_number: "123456789012" };
    verifiedBankRecord.mockResolvedValueOnce(null);
    expect((await getHostPayoutReadiness("u1")).bankVerified).toBe(false);
  });

  it("is ready only with a verified PAN, verified bank and a created payout account", async () => {
    const r = await getHostPayoutReadiness("u1");
    expect(r).toMatchObject({ ready: true, blockers: [] });
  });

  it("blocks on a missing phone number before anything else", async () => {
    tables.userPhone = null;
    tables.authPhone = null;
    tables.pan = null;
    tables.bank = { status: "failed" };
    tables.payout = null;
    const r = await getHostPayoutReadiness("u1");
    expect(r.phoneAdded).toBe(false);
    expect(r.blockers).toEqual(["phone", "kyc", "bank", "payout"]);
  });

  it("asks only for the phone when everything else is verified but no payout account exists yet", async () => {
    tables.authPhone = null;
    tables.payout = null;
    const r = await getHostPayoutReadiness("u1");
    expect(r).toMatchObject({ ready: false, blockers: ["phone", "payout"] });
  });

  it("never sends a host with an existing payout account back through setup", async () => {
    tables.authPhone = null;
    tables.pan = null;
    tables.bank = { status: "failed" }; // e.g. a later throttled re-check
    const r = await getHostPayoutReadiness("u1");
    expect(r).toMatchObject({ ready: true, blockers: [] });
  });

  it("accepts a phone that is only on the auth user", async () => {
    tables.userPhone = null;
    tables.authPhone = "+919888888888";
    const r = await getHostPayoutReadiness("u1");
    expect(r).toMatchObject({ ready: true, phoneAdded: true, blockers: [] });
  });

  it("does not count a phone that is only on the unverified profile", async () => {
    tables.userPhone = "+919888888888";
    tables.authPhone = null;
    tables.payout = null;
    const r = await getHostPayoutReadiness("u1");
    expect(r).toMatchObject({ ready: false, phoneAdded: false, blockers: ["phone", "payout"] });
  });

  it("blocks on KYC first, in the order the host has to do things", async () => {
    tables.pan = null;
    tables.bank = { status: "failed" };
    tables.payout = null;
    const r = await getHostPayoutReadiness("u1");
    expect(r.ready).toBe(false);
    expect(r.blockers).toEqual(["kyc", "bank", "payout"]);
  });


  it("does not count a half-created or rejected payout account", async () => {
    tables.payout = { ...fullPayout, razorpay_product_id: null };
    expect((await getHostPayoutReadiness("u1")).blockers).toEqual(["payout"]);
    tables.payout = { ...fullPayout, status: "rejected" };
    expect((await getHostPayoutReadiness("u1")).blockers).toEqual(["payout"]);
    tables.bank = { status: "failed" };
    expect((await getHostPayoutReadiness("u1")).blockers).toEqual(["bank", "payout"]);
  });

  it("does not ask a registered business for a stakeholder, but still asks an individual", async () => {
    const noStakeholder = { ...fullPayout, razorpay_stakeholder_id: null, status: "active" };
    tables.payout = { ...noStakeholder, business_type: "llp" };
    expect((await getHostPayoutReadiness("u1")).ready).toBe(true);
    tables.payout = { ...noStakeholder, business_type: "individual" };
    expect((await getHostPayoutReadiness("u1")).blockers).toEqual(["payout"]);
    tables.payout = { ...noStakeholder, business_type: "llp", razorpay_product_id: null };
    expect((await getHostPayoutReadiness("u1")).blockers).toEqual(["payout"]);
  });

  it("treats a user who is not a host yet as not ready", async () => {
    tables.host = null;
    tables.payout = null;
    expect((await getHostPayoutReadiness("u1")).blockers).toEqual(["payout"]);
  });
});

describe("PayoutNotReadyError", () => {
  it("names what is missing", () => {
    expect(new PayoutNotReadyError(["kyc", "bank"]).message).toContain("verify your identity (pan)");
  });
});
