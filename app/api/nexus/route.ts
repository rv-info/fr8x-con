import { NextRequest, NextResponse } from 'next/server';
import { getCases, getCaseById, saveCase, deleteCase } from '@/lib/db/cases';
import { getReviews, mapReviewRowsToCompanyDirectory, getReviewById, saveReview } from '@/lib/db/reviews';
import { getPosts, getPostById, mapPostRowToNexusTopic, savePost, deletePost } from '@/lib/db/posts';
import { authenticateUserSession, authenticateGodfatherOperator } from '@/lib/auth-guard';
import { getBlockedUserIds, isBlockedAuthor } from '@/lib/shared-content-access';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);

  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return (userAuth.errorResponse || gfAuth.errorResponse)!;
  }

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const callerUid = userAuth.user?.uid;
    const isOperator = gfAuth.authenticated;
    const blockedUids = await getBlockedUserIds(callerUid || gfAuth.operator?.uid);

    if (type === 'topics' || type === 'topic') {
      const posts = await getPosts({ limit: 50, tag: 'topic', viewerUid: callerUid, isOperator });
      const topics = posts.filter((post) => !isBlockedAuthor(post.author_uid || post.author_id, blockedUids)).map(mapPostRowToNexusTopic);
      return NextResponse.json({ success: true, topics }, { status: 200 });
    }

    if (type === 'reviews' || type === 'review') {
      const companyId = searchParams.get('companyId') || undefined;
      const reviewRows = await getReviews(companyId, 50);
      const reviews = await mapReviewRowsToCompanyDirectory(reviewRows);
      return NextResponse.json({ success: true, reviews }, { status: 200 });
    }

    if (type === 'cases' || type === 'case') {
      // Tenancy & Data Isolation: Regular members can ONLY inspect their own dispute/support cases
      const cases = isOperator
        ? await getCases()
        : await getCases({ userId: callerUid });
      return NextResponse.json({ success: true, cases }, { status: 200 });
    }

    // Default: return all Nexus collections with strict tenancy on confidential cases
    const casesPromise = isOperator
      ? getCases()
      : getCases({ userId: callerUid });

    const [posts, cases] = await Promise.all([
      getPosts({ limit: 50, tag: 'topic', viewerUid: callerUid, isOperator }),
      casesPromise,
    ]);
    const topics = posts.filter((post) => !isBlockedAuthor(post.author_uid || post.author_id, blockedUids)).map(mapPostRowToNexusTopic);
    const reviewRows = await getReviews(undefined, 50);
    const reviews = await mapReviewRowsToCompanyDirectory(reviewRows);

    return NextResponse.json({ success: true, topics, reviews, cases }, { status: 200 });
  } catch (err: any) {
    console.error('[API/nexus] GET error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch Nexus data' },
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
    if (!body) {
      return NextResponse.json(
        { success: false, error: 'Request body is required' },
        { status: 400 }
      );
    }

    const callerUid = userAuth.user?.uid || gfAuth.operator?.uid;
    const type = body.type || (body.topic ? 'topic' : body.review ? 'review' : body.case ? 'case' : null);

    // 1. Topic
    if (type === 'topic' || body.topic || body.title || body.content || body.text) {
      let topicData = body.topic || body;
      if (!topicData.id) {
        return NextResponse.json(
          { success: false, error: 'Topic ID is required' },
          { status: 400 }
        );
      }
      if (userAuth.authenticated && !gfAuth.authenticated) {
        const existing = await getPostById(topicData.id);
        if (existing && existing.author_uid !== userAuth.user!.uid && existing.author_id !== userAuth.user!.uid) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: You cannot modify another member\'s Nexus topic.' },
            { status: 403 }
          );
        }
        if (existing) {
          topicData = { ...existing, ...topicData };
          topicData.visibility ??= existing.visibility || 'public';
          topicData.visibleTo ??= existing.visible_to || [];
          topicData.isPublished ??= existing.is_published !== false;
        }
        topicData.authorUid = userAuth.user!.uid;
      } else if (callerUid && !topicData.authorUid) {
        topicData.authorUid = callerUid;
      }
      topicData.tags = Array.from(new Set([...(topicData.tags || []), 'topic']));
      const saved = await savePost(topicData);
      return NextResponse.json({ success: true, topic: saved }, { status: 200 });
    }

    // 2. Review
    if (type === 'review' || body.review || (body.targetCompanyId && body.rating)) {
      const reviewData = body.review || body;
      if (!reviewData.id) {
        return NextResponse.json(
          { success: false, error: 'Review ID is required' },
          { status: 400 }
        );
      }
      if (userAuth.authenticated && !gfAuth.authenticated) {
        const existing = await getReviewById(reviewData.id);
        if (existing && (existing as any).reviewer_id !== userAuth.user!.uid) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: You cannot modify another member\'s review.' },
            { status: 403 }
          );
        }
        reviewData.reviewerUid = userAuth.user!.uid;
      } else if (callerUid && !reviewData.reviewerUid) {
        reviewData.reviewerUid = callerUid;
      }
      const saved = await saveReview(reviewData);
      return NextResponse.json({ success: true, review: saved }, { status: 200 });
    }

    // 3. Blacklist Case
    if (type === 'case' || body.case || (body.counterpartyCompany && body.reason)) {
      const caseData = body.case || body;
      if (!caseData.id) {
        return NextResponse.json(
          { success: false, error: 'Case ID is required' },
          { status: 400 }
        );
      }
      if (userAuth.authenticated && !gfAuth.authenticated) {
        const existing = await getCaseById(caseData.id);
        if (existing && (existing as any).user_id !== userAuth.user!.uid) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: You cannot modify another member\'s case.' },
            { status: 403 }
          );
        }
        caseData.reporterUid = userAuth.user!.uid;
        caseData.user_id = userAuth.user!.uid;
      } else if (callerUid && !caseData.reporterUid) {
        caseData.reporterUid = callerUid;
        caseData.user_id = callerUid;
      }
      const saved = await saveCase(caseData);
      return NextResponse.json({ success: true, case: saved }, { status: 200 });
    }

    return NextResponse.json(
      { success: false, error: 'Unrecognized Nexus payload type. Specify topic, review, or case.' },
      { status: 400 }
    );
  } catch (err: any) {
    console.error('[API/nexus] POST error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to save Nexus item' },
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
    const id = searchParams.get('id');
    const type = searchParams.get('type') || 'topic';

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'ID is required to delete item' },
        { status: 400 }
      );
    }

    // Ownership check for non-operator callers
    if (userAuth.authenticated && !gfAuth.authenticated) {
      if (type === 'case') {
        const callerCases = await getCases({ userId: userAuth.user!.uid });
        const ownsCase = callerCases.some((c) => c.id === id);
        if (!ownsCase) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: You do not have permission to delete this case.' },
            { status: 403 }
          );
        }
      } else {
        const existing = await getPostById(id);
        if (
          existing &&
          existing.author_id !== userAuth.user!.uid &&
          existing.author_uid !== userAuth.user!.uid
        ) {
          return NextResponse.json(
            { success: false, error: 'Forbidden: You do not have permission to delete this post.' },
            { status: 403 }
          );
        }
      }
    }

    let deleted = false;
    if (type === 'case') {
      deleted = await deleteCase(id);
    } else {
      deleted = await deletePost(id);
    }

    return NextResponse.json({ success: deleted }, { status: 200 });
  } catch (err: any) {
    console.error('[API/nexus] DELETE error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to delete Nexus item' },
      { status: 500 }
    );
  }
}
