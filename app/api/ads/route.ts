import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator, authenticateUserSession } from '@/lib/auth-guard';
import { deleteAdCampaign, listAdAuditLogs, listAdCampaigns, saveAdCampaign, updateAdCampaign, writeAdAuditLog } from '@/lib/db/ad-campaigns';
import type { AdCampaignRecord } from '@/lib/db/ads';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = authenticateUserSession(req, { allowUnverified: true });
  const admin = authenticateGodfatherOperator(req);
  if (!user.authenticated && !admin.authenticated) return user.errorResponse || admin.errorResponse!;
  try {
    if (req.nextUrl.searchParams.get('audit') === '1') {
      if (!admin.authenticated) return NextResponse.json({ success: false, error: 'Administrator access required.' }, { status: 403 });
      return NextResponse.json({ success: true, auditLogs: await listAdAuditLogs() });
    }
    return NextResponse.json({ success: true, ads: await listAdCampaigns(user.user?.uid, admin.authenticated) });
  } catch (error) {
    console.error('[API/ads] GET failed:', error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not load campaigns.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = authenticateUserSession(req, { allowUnverified: true });
  const admin = authenticateGodfatherOperator(req);
  if (!user.authenticated && !admin.authenticated) return user.errorResponse || admin.errorResponse!;
  try {
    const body = await req.json() as Partial<AdCampaignRecord>;
    if (!body.id || !body.headline?.trim() || !body.businessName?.trim() || !body.destUrl?.trim()) {
      return NextResponse.json({ success: false, error: 'Campaign ID, business, headline, and destination are required.' }, { status: 400 });
    }
    const rawDest = body.destUrl.trim();
    const normalizedDest = /^https?:\/\//i.test(rawDest) ? rawDest : `https://${rawDest}`;
    let destination: URL;
    try { destination = new URL(normalizedDest); } catch { return NextResponse.json({ success: false, error: 'A valid destination URL is required.' }, { status: 400 }); }
    if (!['http:', 'https:'].includes(destination.protocol)) return NextResponse.json({ success: false, error: 'Destination must use HTTP or HTTPS.' }, { status: 400 });
    const normalizedCtas = Array.isArray(body.ctaButtons)
      ? body.ctaButtons.map((cta) => {
          const d = String(cta.destination || '').trim();
          if (cta.type === 'visit_website' || cta.type === 'learn_more' || cta.type === 'apply_now') {
            return { ...cta, destination: d ? (/^https?:\/\//i.test(d) ? d : `https://${d}`) : destination.toString() };
          }
          return cta;
        })
      : [];
    const now = new Date().toISOString();
    const campaign = {
      ...body,
      destUrl: destination.toString(),
      ctaButtons: normalizedCtas,
      id: String(body.id),
      userId: admin.authenticated ? (admin.operator?.uid || 'godfather') : user.user!.uid,
      status: admin.authenticated ? 'active' : body.isWorldwideRequested ? 'pending_godfather_approval' : 'submitted',
      paymentStatus: admin.authenticated ? 'waived_promotional' : 'pending_verification',
      impressions: 0,
      clicks: 0,
      ctr: 0,
      createdAt: now,
      updatedAt: now,
    } as AdCampaignRecord;
    const saved = await saveAdCampaign(campaign);
    if (admin.authenticated) await writeAdAuditLog({ campaignId: saved.id, adminId: admin.operator?.uid || 'godfather', adminEmail: admin.operator?.email || '', action: 'created', newStatus: 'active', reason: 'Official Godfather campaign published.' });
    return NextResponse.json({ success: true, ad: saved });
  } catch (error) {
    console.error('[API/ads] POST failed:', error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not save campaign.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const admin = authenticateGodfatherOperator(req);
  if (!admin.authenticated) return admin.errorResponse!;
  try {
    const { id, action, reason } = await req.json();
    if (typeof id !== 'string' || !id || typeof action !== 'string') return NextResponse.json({ success: false, error: 'Campaign and action are required.' }, { status: 400 });
    const campaigns: AdCampaignRecord[] = await listAdCampaigns(undefined, true);
    const current = campaigns.find((ad: AdCampaignRecord) => ad.id === id);
    if (!current) return NextResponse.json({ success: false, error: 'Campaign not found.' }, { status: 404 });
    const adminId = admin.operator?.uid || 'godfather';
    const adminEmail = admin.operator?.email || '';
    if (['approve', 'approve_worldwide', 'resume'].includes(action) && !['paid', 'waived_promotional'].includes(current.paymentStatus)) {
      return NextResponse.json({ success: false, error: 'Payment is not verified. Campaign cannot be activated.' }, { status: 409 });
    }
    const status = action === 'approve' || action === 'approve_worldwide' || action === 'resume' ? 'active'
      : action === 'pause' ? 'paused' : action === 'reject' ? 'rejected' : null;
    if (!status) return NextResponse.json({ success: false, error: 'Unsupported campaign action.' }, { status: 400 });
    const updated = await updateAdCampaign(id, {
      status,
      ...(action === 'approve_worldwide' ? { worldwideApprovalStatus: 'approved', isWorldwideRequested: true, geoScope: 'worldwide' } : {}),
      ...(action === 'reject' ? { worldwideApprovalStatus: current.isWorldwideRequested ? 'rejected' : undefined } : {}),
    }, {
      campaignId: id,
      adminId,
      adminEmail,
      action: action === 'approve_worldwide' ? 'worldwide_approved' : action === 'reject' ? 'rejected' : action === 'pause' ? 'paused' : action === 'resume' ? 'resumed' : 'approved',
      previousStatus: current.status,
      newStatus: status,
      reason: typeof reason === 'string' ? reason.slice(0, 1000) : undefined,
    });
    return NextResponse.json({ success: true, ad: updated });
  } catch (error) {
    console.error('[API/ads] PATCH failed:', error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not update campaign.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = authenticateGodfatherOperator(req);
  if (!admin.authenticated) return admin.errorResponse!;
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Campaign ID is required.' }, { status: 400 });
    const deleted = await deleteAdCampaign(id, { id: admin.operator?.uid || 'godfather', email: admin.operator?.email || '' });
    return NextResponse.json({ success: deleted });
  } catch (error) {
    console.error('[API/ads] DELETE failed:', error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Could not delete campaign.' }, { status: 500 });
  }
}
