import { NextRequest, NextResponse } from 'next/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';
import { getAllUsers, updateUser, getUserByIdentifier } from '@/lib/db/users';
import { createAdminClient } from '@/lib/supabase/server';
import { UserProfile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function mapToGodfatherUserProfile(u: any): UserProfile {
  const email = (u.email || '').trim().toLowerCase();
  const displayName =
    u.display_name ||
    u.displayName ||
    `${u.first_name || u.firstName || ''} ${u.last_name || u.lastName || ''}`.trim() ||
    email;

  const company = u.company_name || u.company || '';
  const companyId = u.company_id || u.companyId || '';
  const role = u.role || 'freight_forwarder';
  const isVerified = Boolean(u.is_verified || u.email_verified || u.isVerified);
  const hasGoldenTick = Boolean(u.has_golden_tick || u.hasGoldenTick);
  const plan = u.plan || 'trial';

  const mobile = u.mobile || u.phone || '';
  const designation = u.designation || '';

  const city = u.city || '';
  const state = u.state || '';
  const country = u.country || 'India';
  const location = u.location || [city, state, country].filter(Boolean).join(', ');

  return {
    uid: u.uid || u.id || `usr_${Date.now()}`,
    email,
    firstName: u.first_name || u.firstName || displayName.split(' ')[0] || '',
    lastName: u.last_name || u.lastName || displayName.split(' ').slice(1).join(' ') || '',
    displayName,
    designation,
    company: company || '',
    companyId: companyId || '',
    city,
    state,
    country,
    location,
    address: u.address || u.formatted_address || [city, country].filter(Boolean).join(', '),
    formattedAddress: u.formatted_address || u.address || [city, country].filter(Boolean).join(', '),
    timezone: u.timezone || 'Asia/Kolkata',
    mobile,
    phone: mobile,
    isdCode: u.isd_code || u.isdCode || '+91',
    whatsappSameAsMobile: u.whatsapp_same_as_mobile ?? true,
    preferredContactMethod: u.preferredContactMethod || 'email',
    contactAvailability: u.contactAvailability || 'Mon-Fri 09:00 - 18:00 IST',
    plan,
    hasGoldenTick,
    isVerified,
    email_verified: isVerified,
    role,
    status: u.status || 'active',
    isPlanExpired: Boolean(u.isPlanExpired),
    experiences: Array.isArray(u.experiences) ? u.experiences : [],
    educations: Array.isArray(u.educations) ? u.educations : [],
    certifications: Array.isArray(u.certifications) ? u.certifications : [],
    gstn: u.gstn || u.gstin || undefined,
    pan: u.pan || undefined,
    createdAt: u.created_at || u.createdAt || new Date().toISOString(),
    updatedAt: u.updated_at || u.updatedAt || new Date().toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const { authenticated, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated) return errorResponse!;

  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const roleFilter = (searchParams.get('role') || '').trim().toLowerCase();
    const companyFilter = (searchParams.get('company') || '').trim().toLowerCase();
    const statusFilter = (searchParams.get('status') || '').trim().toLowerCase();

    // Authoritative PostgreSQL query
    const dbUsers = await getAllUsers();
    let users = dbUsers.map(mapToGodfatherUserProfile);

    // Apply filters
    if (q) {
      users = users.filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.company.toLowerCase().includes(q) ||
          (u.designation && u.designation.toLowerCase().includes(q)) ||
          (u.mobile && u.mobile.includes(q)) ||
          (u.gstn && u.gstn.toLowerCase().includes(q))
      );
    }

    if (roleFilter && roleFilter !== 'all') {
      users = users.filter((u) => u.role.toLowerCase() === roleFilter);
    }

    if (companyFilter && companyFilter !== 'all') {
      users = users.filter((u) => u.company.toLowerCase().includes(companyFilter));
    }

    if (statusFilter && statusFilter !== 'all') {
      users = users.filter((u) => u.status?.toLowerCase() === statusFilter);
    }

    return NextResponse.json({
      success: true,
      users,
      total: users.length,
    });
  } catch (error: any) {
    console.error('[API/godfather/users] GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const { authenticated, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated) return errorResponse!;

  try {
    const body = await req.json();
    const { uid, email, isVerified, hasGoldenTick, status, plan, designation, mobile, company } = body;

    const identifier = uid || email;
    if (!identifier) {
      return NextResponse.json({ success: false, error: 'User UID or email required.' }, { status: 400 });
    }

    const updated = await updateUser(identifier, {
      is_verified: isVerified,
      has_golden_tick: hasGoldenTick,
      status,
      plan,
      designation,
      mobile,
      company_name: company,
    });

    return NextResponse.json({
      success: true,
      message: `User ${updated.display_name || identifier} updated successfully by Godfather.`,
      user: mapToGodfatherUserProfile(updated),
    });
  } catch (error: any) {
    console.error('[API/godfather/users] PUT error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { authenticated, operator, errorResponse } = authenticateGodfatherOperator(req);
  if (!authenticated || !operator) return errorResponse!;

  try {
    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);
    const uid = String(body?.uid || searchParams.get('uid') || '').trim();
    const email = String(body?.email || searchParams.get('email') || '').trim().toLowerCase();
    const reason = String(body?.reason || 'Removed from records by Godfather Super Admin').trim();

    if (!uid && !email) {
      return NextResponse.json({ success: false, error: 'User UID or email is required.' }, { status: 400 });
    }

    if (
      (uid && uid === operator.uid) ||
      (email && email === operator.email.toLowerCase())
    ) {
      return NextResponse.json(
        { success: false, error: 'Cannot delete the currently signed-in Godfather operator.' },
        { status: 403 }
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Supabase admin client is unavailable.' },
        { status: 503 }
      );
    }

    const existing = await getUserByIdentifier(uid || email).catch(() => null);
    const targetId = String(existing?.id || existing?.uid || uid || '').trim();
    const targetEmail = String(existing?.email || email || '').trim().toLowerCase();
    const targetRole = String(existing?.role || '').trim().toLowerCase();

    if (targetRole === 'godfather' || targetRole === 'godfather_owner') {
      return NextResponse.json(
        { success: false, error: 'Protected Godfather owner accounts cannot be deleted.' },
        { status: 403 }
      );
    }

    if (targetId) {
      const { error: profileErr } = await admin.from('profiles').delete().eq('id', targetId);
      if (profileErr) {
        return NextResponse.json({ success: false, error: profileErr.message }, { status: 500 });
      }
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
        const { error: authErr } = await admin.auth.admin.deleteUser(targetId);
        if (authErr && !String(authErr.message || '').toLowerCase().includes('not found')) {
          return NextResponse.json({ success: false, error: authErr.message }, { status: 500 });
        }
      }
    } else if (targetEmail) {
      const { error: profileErr } = await admin.from('profiles').delete().ilike('email', targetEmail);
      if (profileErr) {
        return NextResponse.json({ success: false, error: profileErr.message }, { status: 500 });
      }
    }

    await (admin.from('audit_logs') as any).insert({
      actor_uid: operator.uid,
      action: 'GODFATHER_USER_DELETED',
      target_entity: 'profiles',
      target_id: targetId || targetEmail,
      entity: 'profiles',
      entity_id: targetId || targetEmail,
      new_data: {
        uid: targetId,
        email: targetEmail,
        reason,
        deletedBy: operator.email,
        deletedAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({
      success: true,
      message: `User ${targetEmail || targetId} permanently removed from records.`,
      uid: targetId,
    });
  } catch (error: any) {
    console.error('[API/godfather/users] DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to delete user.' }, { status: 500 });
  }
}
