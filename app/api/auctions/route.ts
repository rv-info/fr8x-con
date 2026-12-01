import { NextRequest, NextResponse } from 'next/server';
import { getAuctions, getAuctionById, saveAuction, cancelAuction, mapAuctionRowToItem, updateAuctionLifecycleStatus } from '@/lib/db/auctions';
import { authenticateUserSession, authenticateGodfatherOperator } from '@/lib/auth-guard';
import { resolveAuctionLifecycleStatus } from '@/lib/auctions/lifecycle';
import { getDbClient } from '@/lib/supabase/server';

export async function GET(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const searchParams = new URL(req.url).searchParams;
    const requestedLimit = Number(searchParams.get('limit') || 50);
    const requestedOffset = Number(searchParams.get('offset') || 0);
    const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(Math.trunc(requestedLimit), 1), 50) : 50;
    const offset = Number.isFinite(requestedOffset) ? Math.min(Math.max(Math.trunc(requestedOffset), 0), 100_000) : 0;
    const pageRows = await getAuctions({ offset, limit: limit + 1 });
    const rawAuctions = pageRows.slice(0, limit);
    const callerUid = userAuth.user?.uid || gfAuth.operator?.uid || '';
    const isOperator = gfAuth.authenticated;

    // General auctions are discoverable to verified members.  A specific
    // auction is visible only to its creator, an explicitly invited bidder,
    // or an operator.  This is also enforced at bid submission time.
    const isVisibleToCaller = (auction: any) => {
      if (isOperator) return true;
      if (auction.creator_uid === callerUid || auction.creator_id === callerUid) return true;
      const isPublishedAndPaid = Boolean(auction.is_published ?? auction.isPublished) &&
        ['paid', 'waived_promotional'].includes(String(auction.payment_status || auction.paymentStatus || '').toLowerCase());
      if (!isPublishedAndPaid) return false;
      if (String(auction.auction_type || auction.auctionType || '').toLowerCase() === 'general bidding') return true;
      const selected = Array.isArray(auction.selected_bidders)
        ? auction.selected_bidders
        : Array.isArray(auction.selectedBidders) ? auction.selectedBidders : [];
      return selected.some((bidder: any) =>
        [bidder?.id, bidder?.uid, bidder?.userId, bidder?.user_id]
          .filter(Boolean)
          .some((id) => String(id).toLowerCase() === callerUid.toLowerCase())
      );
    };

    // Deduplicate by primary key only; distinct tenders may share a route and date.
    const seenIds = new Set<string>();
    const visibleAuctions = [];

    for (const row of rawAuctions) {
      const lifecycleStatus = resolveAuctionLifecycleStatus(row);
      if (lifecycleStatus !== row.status) {
        try {
          await updateAuctionLifecycleStatus(row.id, lifecycleStatus);
        } catch (error) {
          console.error('[API/auctions] lifecycle status persistence failed', { auctionId: row.id, lifecycleStatus, error });
        }
      }
      const a = mapAuctionRowToItem(row, lifecycleStatus);
      if (!a || !a.id) continue;
      if (!isVisibleToCaller(a)) continue;
      const id = String(a.id);
      // Filter out any dummy seed IDs
      if (['RA-2026-0842', 'GB-2026-0311', 'RA-2026-0901', 'RA-2026-0788'].includes(id)) {
        continue;
      }

      if (seenIds.has(id)) continue;
      seenIds.add(id);
      visibleAuctions.push(a);
    }

    // Attach persisted bids from auction_bids so creators & bidders see live bids across refreshes
    const visibleIds = visibleAuctions.map((a: any) => String(a.id)).filter(Boolean);
    if (visibleIds.length > 0) {
      const { data: bidRows } = await getDbClient()
        .from('auction_bids')
        .select('*')
        .in('auction_id', visibleIds.slice(0, 50))
        .order('amount', { ascending: true })
        .limit(200);

      if (Array.isArray(bidRows) && bidRows.length > 0) {
        const bidsByAuction = new Map<string, any[]>();
        for (const b of bidRows) {
          const aid = String(b.auction_id);
          const list = bidsByAuction.get(aid) || [];
          list.push(b);
          bidsByAuction.set(aid, list);
        }
        for (const a of visibleAuctions as any[]) {
          const auctionBids = bidsByAuction.get(String(a.id)) || [];
          const isCreatorOrOp = isOperator || a.creatorUid === callerUid || a.creator_uid === callerUid;
          const visibleBids = isCreatorOrOp
            ? auctionBids
            : auctionBids.filter((b: any) => String(b.bidder_uid) === callerUid);
          a.bids = visibleBids.map((b: any) => ({
            id: b.id,
            auctionId: b.auction_id,
            bidderUid: b.bidder_uid,
            bidderName: b.bidder_name || '',
            bidderCompany: b.bidder_company || '',
            grandTotalUSD: Number(b.grand_total_usd ?? b.amount ?? 0),
            amount: Number(b.amount ?? b.grand_total_usd ?? 0),
            currency: b.currency || 'USD',
            charges: Array.isArray(b.charges) ? b.charges : (b.details?.charges || []),
            notes: b.notes || b.remarks || b.details?.notes || '',
            rank: b.rank || 1,
            submittedAt: b.submitted_at || b.created_at,
            status: b.status || 'active',
            evidenceDocket: b.details?.evidenceDocket || undefined,
          }));
          if (auctionBids.length > (a.bidsSubmittedCount || 0)) {
            a.bidsSubmittedCount = auctionBids.length;
          }
        }
      }
    }

    return NextResponse.json({ success: true, auctions: visibleAuctions, limit, offset, nextOffset: offset + rawAuctions.length, hasMore: pageRows.length > limit }, { status: 200 });
  } catch (err: any) {
    console.error('[API/auctions] GET error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch reverse auctions' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || !body.id) {
      return NextResponse.json(
        { success: false, error: 'Valid auction payload with id is required' },
        { status: 400 }
      );
    }

    const callerUid = userAuth.user?.uid || gfAuth.operator?.uid;
    let payload: Record<string, any> = body;

    // Ownership & BOLA check for non-operator callers
    if (userAuth.authenticated && !gfAuth.authenticated) {
      const existing = await getAuctionById(body.id);
      if (existing) {
        const isOwner = existing.creator_uid === userAuth.user!.uid || (existing as any).creator_id === userAuth.user!.uid;
        if (!isOwner) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: You do not have permission to modify another enterprise’s auction.' },
            { status: 403 }
          );
        }
        payload = { ...existing, ...body };
      }
      payload.creatorUid = userAuth.user!.uid;
      if (userAuth.user?.companyId) {
        payload.creatorCompany = userAuth.user.companyId;
      }
    } else if (callerUid && !payload.creatorUid && !payload.creator_uid) {
      payload.creatorUid = callerUid;
    }

    // Server-enforced creator and owning company exclusion from selected_bidders
    const creatorUid = String(payload.creatorUid || payload.creator_uid || callerUid || '');
    const creatorCompany = String(
      payload.creatorCompany || payload.creator_company ||
      (userAuth.user as any)?.company ||
      userAuth.user?.companyId ||
      ''
    ).trim().toLowerCase();

    const rawSelected = Array.isArray(payload.selectedBidders)
      ? payload.selectedBidders
      : Array.isArray(payload.selected_bidders)
      ? payload.selected_bidders
      : [];

    const seenBidderIds = new Set<string>();
    const sanitizedSelectedBidders: any[] = [];

    for (const b of rawSelected) {
      if (!b) continue;
      const bId = String(b.id || b.uid || b.userId || b.user_id || '').trim();
      const bComp = String(b.company || b.company_name || b.companyName || '').trim().toLowerCase();

      // Exclude auction creator user ID and owning company accounts
      if (bId && bId.toLowerCase() === creatorUid.toLowerCase()) continue;
      if (creatorCompany && bComp && creatorCompany === bComp) continue;

      // Deduplicate multiple invitations
      const dedupeKey = bId.toLowerCase() || bComp;
      if (dedupeKey && seenBidderIds.has(dedupeKey)) continue;
      if (dedupeKey) seenBidderIds.add(dedupeKey);

      sanitizedSelectedBidders.push(bId ? { ...b, id: bId.toLowerCase() } : b);
    }

    payload.selectedBidders = sanitizedSelectedBidders;
    payload.selected_bidders = sanitizedSelectedBidders;
    const auctionTypeValue = String(payload.auctionType || payload.auction_type || 'Specific bidder').toLowerCase();
    if (auctionTypeValue !== 'specific bidder' && auctionTypeValue !== 'general bidding') {
      return NextResponse.json({ success: false, error: 'Auction type must be General bidding or Specific bidder.' }, { status: 400 });
    }
    const auctionType = auctionTypeValue === 'general bidding' ? 'General bidding' : 'Specific bidder';
    payload.auctionType = auctionType;
    payload.auction_type = auctionType;
    const isPublishingLive = Boolean(payload.isPublished ?? payload.is_published) || String(payload.status || '').toLowerCase() === 'live';
    const auctionTypeWasSubmitted = Object.prototype.hasOwnProperty.call(body, 'auctionType') || Object.prototype.hasOwnProperty.call(body, 'auction_type');
    if (isPublishingLive && auctionType === 'Specific bidder' && sanitizedSelectedBidders.length === 0 && auctionTypeWasSubmitted) {
      return NextResponse.json({ success: false, error: 'Invitation-only auctions require at least one eligible bidder before publishing live.' }, { status: 400 });
    }
    const inviteeUids = Array.from(new Set(sanitizedSelectedBidders
      .map((bidder) => String(bidder?.id || bidder?.uid || bidder?.userId || bidder?.user_id || '').trim())
      .filter(Boolean)));
    if (isPublishingLive && auctionType === 'Specific bidder' && auctionTypeWasSubmitted && inviteeUids.length === 0) {
      return NextResponse.json({ success: false, error: 'Invitation-only auctions require valid bidder account IDs before publishing live.' }, { status: 400 });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    // Disallow back-dated bidding
    const startDate = payload.startDate || payload.start_date;
    if (startDate && startDate < todayStr) {
      return NextResponse.json(
        { success: false, error: 'Back-dated bidding is strictly prohibited. Please select today or a future date.' },
        { status: 400 }
      );
    }

    if (payload.shipment?.cargoReadyDate && payload.shipment.cargoReadyDate < todayStr) {
      return NextResponse.json(
        { success: false, error: 'Cargo-ready date cannot be in the past. Please select today or a future date.' },
        { status: 400 }
      );
    }

    if (String(payload.status || '').toLowerCase() === 'live' && !['paid', 'waived_promotional'].includes(String(payload.paymentStatus || payload.payment_status || '').toLowerCase())) {
      return NextResponse.json({ success: false, error: 'Auction cannot go live until payment is verified or promotional access is applied.' }, { status: 409 });
    }
    payload.status = resolveAuctionLifecycleStatus({
      status: payload.status,
      start_date: startDate,
      start_time: payload.startTime || payload.start_time,
      timezone: payload.timezone,
      duration_minutes: payload.durationMinutes || payload.duration_minutes,
      end_date_time: payload.endDateTime || payload.end_date_time,
      is_published: payload.isPublished ?? payload.is_published,
      payment_status: payload.paymentStatus || payload.payment_status,
    });
    const saved = await saveAuction(payload);
    let inviteNotificationsSent = 0;
    if (
      auctionType === 'Specific bidder' &&
      saved.is_published &&
      ['paid', 'waived_promotional'].includes(String(saved.payment_status || '').toLowerCase()) &&
      inviteeUids.length > 0
    ) {
      const route = [payload.shipment?.pol, payload.shipment?.pod].filter(Boolean).join(' → ');
      const notificationRows = inviteeUids.map((recipientUid) => ({
        id: `auction-invite-${saved.id}-${recipientUid}`,
        user_id: recipientUid,
        type: 'auction_invitation',
        category: 'auction',
        title: `Invitation to bid: ${saved.title}`,
        description: route ? `You are invited to bid on ${route}.` : 'You are invited to submit a bid on this reverse auction.',
        target_url: `/auctions/${encodeURIComponent(saved.id)}`,
        related_id: saved.id,
        read: false,
        metadata: { auctionId: saved.id, auctionType: 'Specific bidder', route },
        created_at: new Date().toISOString(),
      }));
      try {
        const { error: notificationError } = await getDbClient()
          .from('notifications')
          .upsert(notificationRows, { onConflict: 'id', ignoreDuplicates: true });
        if (notificationError) {
          console.error('[API/auctions] invitation notification delivery failed', { auctionId: saved.id, error: notificationError.message });
        } else {
          inviteNotificationsSent = inviteeUids.length;
        }
      } catch (notificationError) {
        console.error('[API/auctions] invitation notification delivery failed', { auctionId: saved.id, error: notificationError });
      }
    }
    return NextResponse.json({ success: true, auction: saved, inviteNotificationsSent }, { status: 200 });
  } catch (err: any) {
    console.error('[API/auctions] POST error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to save auction' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get('id');

    if (!id) {
      const body = await req.json().catch(() => null);
      id = body?.id;
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Auction ID is required to cancel bidding' },
        { status: 400 }
      );
    }

    // Ownership & state transition check (BOLA prevention)
    const existing = await getAuctionById(id);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Auction not found' },
        { status: 404 }
      );
    }

    if (userAuth.authenticated && !gfAuth.authenticated) {
      const isOwner = existing.creator_uid === userAuth.user!.uid || (existing as any).creator_id === userAuth.user!.uid;
      if (!isOwner) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: You do not have permission to cancel another enterprise’s auction.' },
          { status: 403 }
        );
      }
    }

    if (existing.status === 'Cancelled') {
      return NextResponse.json(
        { success: false, error: 'Auction is already cancelled.' },
        { status: 400 }
      );
    }

    // Making bidding inactive and marked as cancelled (preserving audit record)
    await cancelAuction(id);

    return NextResponse.json(
      {
        success: true,
        message: 'Auction cancelled and marked inactive.',
        auctionId: id,
        status: 'Cancelled',
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error('[API/auctions] DELETE error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to cancel auction' },
      { status: 500 }
    );
  }
}
