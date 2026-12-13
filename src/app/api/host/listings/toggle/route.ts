import { NextRequest, NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth-server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { assertListingOwnedBy } from "@/lib/services/admin-writes";
import {
  getHostPayoutReadiness,
  PAYOUT_BLOCKER_MESSAGES,
  type PayoutBlocker,
} from "@/lib/services/hostPayoutReadiness";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/host/listings/toggle
 * Toggle listing pause/unpause status (is_active)
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { listingId, isActive } = body;

    if (!listingId || isActive === undefined) {
      return NextResponse.json(
        { error: "listingId and isActive are required" },
        { status: 400 },
      );
    }
    const authedUserId = await requireUserId(req);
    if (authedUserId instanceof NextResponse) return authedUserId;
    await assertListingOwnedBy(Number(listingId), authedUserId);

    // A listing that has been delisted (see ../[listingId]/delist) must not
    // be switched back on from the pause toggle.
    let payoutBlockers: PayoutBlocker[] = [];
    if (isActive) {
      // A listing is only visible to guests while its host can be paid. Until
      // payouts are complete it stays in "Pending payout", and goes live by
      // itself once they are (the database enforces this too, see
      // 20261213000001_pending_payout_listings.sql), so refuse here with what is
      // still missing instead of pretending the switch worked.
      payoutBlockers = (await getHostPayoutReadiness(authedUserId)).blockers;
      if (payoutBlockers.length > 0) {
        return NextResponse.json(
          {
            error: `Your listing goes live as soon as your payout setup is complete. Next step: ${PAYOUT_BLOCKER_MESSAGES[payoutBlockers[0]]}.`,
            code: "PAYOUT_NOT_READY",
            blockers: payoutBlockers,
          },
          { status: 409 },
        );
      }
      const { data: row, error: rowErr } = await supabaseAdmin
        .from("listings")
        .select("delisted_at")
        .eq("listing_id", listingId)
        .maybeSingle();
      if (rowErr) throw rowErr;
      if (row?.delisted_at) {
        return NextResponse.json(
          { error: "This listing has been removed. Contact support to restore it." },
          { status: 409 },
        );
      }
    }

    // Update listing active status
    const { data, error } = await supabaseAdmin
      .from("listings")
      .update({ is_active: isActive })
      .eq("listing_id", listingId)
      .select("listing_id, is_active, title");

    if (error) {
      console.error("[PATCH /api/host/listings/toggle] Error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data || data.length === 0) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    return NextResponse.json({
      data: {
        listingId: data[0].listing_id,
        isActive: data[0].is_active,
        title: data[0].title,
      },
    });
  } catch (err: any) {
    console.error("[PATCH /api/host/listings/toggle] Exception:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
