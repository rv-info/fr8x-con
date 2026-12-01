import { NextRequest, NextResponse } from 'next/server';
import { getJobs, getJobApplications, saveJobApplication, updateJobApplicationStatus } from '@/lib/db/jobs';
import { authenticateUserSession, authenticateGodfatherOperator } from '@/lib/auth-guard';

export const dynamic = 'force-dynamic';
export const maxDuration = 10;

export async function GET(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get('jobId') || undefined;
    const callerUid = userAuth.user?.uid;
    const isOperator = gfAuth.authenticated;

    const allApps = await getJobApplications({ jobId });
    if (isOperator) {
      return NextResponse.json({ success: true, applications: allApps }, { status: 200 });
    }

    const jobs = await getJobs();
    const ownedJobIds = new Set(
      jobs
        .filter((j) => (j.company_id && j.company_id === userAuth.user?.companyId) || j.postedByUid === callerUid || j.posterUid === callerUid)
        .map((j) => j.id)
    );

    const visibleApps = allApps.filter(
      (app) => app.candidateUid === callerUid || ownedJobIds.has(app.jobId)
    );
    return NextResponse.json({ success: true, applications: visibleApps }, { status: 200 });
  } catch (err: any) {
    console.error('[API/jobs/applications] GET error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch job applications' },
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
    if (!body || !body.jobId) {
      return NextResponse.json(
        { success: false, error: 'Valid application payload with jobId is required' },
        { status: 400 }
      );
    }

    const callerUid = userAuth.user?.uid || gfAuth.operator?.uid;
    const saved = await saveJobApplication({
      ...body,
      candidateUid: userAuth.authenticated ? userAuth.user!.uid : body.candidateUid || callerUid,
    });
    return NextResponse.json({ success: true, application: saved }, { status: 200 });
  } catch (err: any) {
    console.error('[API/jobs/applications] POST error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to submit job application' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || !body.id || !body.status) {
      return NextResponse.json(
        { success: false, error: 'Application id and status are required' },
        { status: 400 }
      );
    }

    if (userAuth.authenticated && !gfAuth.authenticated) {
      const apps = await getJobApplications({});
      const target = apps.find((a) => a.id === body.id);
      if (!target) {
        return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 });
      }
      const jobs = await getJobs();
      const job = jobs.find((j) => j.id === target.jobId);
      const isJobOwner = job && ((job.company_id && job.company_id === userAuth.user?.companyId) || job.postedByUid === userAuth.user!.uid || job.posterUid === userAuth.user!.uid);
      if (!isJobOwner) {
        return NextResponse.json({ success: false, error: 'Forbidden: Only the job owner can update application status.' }, { status: 403 });
      }
    }

    const updated = await updateJobApplicationStatus(body.id, body.status);
    return NextResponse.json({ success: true, application: updated }, { status: 200 });
  } catch (err: any) {
    console.error('[API/jobs/applications] PATCH error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update application status' },
      { status: 500 }
    );
  }
}
