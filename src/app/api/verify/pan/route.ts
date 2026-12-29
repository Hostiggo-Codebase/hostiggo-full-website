import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUserId, UnauthorizedError } from "@/lib/auth-server";
import { PAN_RE, verifyPanNumber } from "@/lib/services/kycVerify";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { maskMiddle } from "@/lib/surepass";
import { findHostUuid } from "@/lib/services/admin-writes";
import { findPayoutConflict } from "@/lib/services/payoutIdentity";

export const dynamic = "force-dynamic";

// PAN Comprehensive -- direct number lookup, no document photo. `success:
// true` from SurePass is the verified signal. The lookup itself lives in
// src/lib/services/kycVerify.ts, shared with the payout-methods edit flow.
export async function POST(req: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId(req);

    const body = await req.json().catch(() => ({}));
    const idNumber = String(body?.idNumber ?? "").trim().toUpperCase();
    if (!PAN_RE.test(idNumber)) {
      return NextResponse.json({ error: "Enter a valid PAN (e.g. ABCDE1234F)." }, { status: 400 });
    }
    // Required, not optional -- otherwise omitting it would skip the
    // name-vs-PAN check in verifyPanNumber.
    const fullName = String(body?.fullName ?? "").trim().slice(0, 100);
    if (fullName.length < 2) {
      return NextResponse.json({ error: "Enter your full name as it appears on your PAN." }, { status: 400 });
    }

    // Same rule as the payout settings: once a PAN is verified it is the one
    // payouts use, so a second PAN can't silently replace it.
    const { data: onFile } = await supabaseAdmin
      .from("kyc_requests")
      .select("masked_id")
      .eq("user_id", userId)
      .eq("service_type", "pan")
      .eq("status", "verified")
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (onFile?.masked_id && onFile.masked_id !== maskMiddle(idNumber)) {
      return NextResponse.json({ error: "Your PAN is already verified and can't be changed here." }, { status: 400 });
    }

    // One person, one account: refuse a PAN another host already uses, before
    // spending a SurePass lookup on it.
    const conflict = await findPayoutConflict(await findHostUuid(userId), { pan: idNumber });
    if (conflict) return NextResponse.json({ error: conflict }, { status: 409 });

    const { status, reason, providerReference } = await verifyPanNumber(userId, idNumber, fullName);

    // Second of the two conditions needed to auto-onboard a host to
    // Razorpay Route may now be met -- see maybeAutoOnboardHostToRoute.
    // No-op for non-hosts or hosts missing the other condition; never
    // blocks this response.
    let onboardingError: string | null = null;
    if (status === "verified") {
      const { maybeAutoOnboardHostToRoute, saveVerifiedPayoutDetails } = await import(
        "@/lib/services/hostRouteOnboarding"
      );
      await saveVerifiedPayoutDetails(userId, { accountHolderName: fullName, panNumber: idNumber });
      onboardingError = await maybeAutoOnboardHostToRoute(userId);
    }

    return NextResponse.json({ data: { status, reason, providerReference, onboardingError } });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    console.error("[api/verify/pan] unexpected error:", err);
    return NextResponse.json(
      { error: "Verification failed unexpectedly. Please try again." },
      { status: 500 },
    );
  }
}
