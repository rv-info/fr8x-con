import { NextRequest, NextResponse } from 'next/server';
import { bulkSaveRates, getRatesByIds } from '@/lib/db/rates';
import { authenticateGodfatherOperator, authenticateUserSession } from '@/lib/auth-guard';
import { redis } from '@/lib/redis';
import { scanAndValidateUpload } from '@/lib/security/file-scanner';

const MAX_BULK_ROWS = 500;
const MAX_CSV_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const userAuth = authenticateUserSession(req, { allowUnverified: true });
  const gfAuth = authenticateGodfatherOperator(req);
  if (!userAuth.authenticated && !gfAuth.authenticated) {
    return userAuth.errorResponse || gfAuth.errorResponse!;
  }

  try {
    const callerUid = userAuth.user?.uid || gfAuth.operator?.uid || 'unknown';
    const rateLimit = await redis.checkRateLimit({
      action: 'rates_bulk_mutation',
      identifier: callerUid,
      limit: 20,
      windowSeconds: 60,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json({ success: false, error: 'Rate limit exceeded. Please wait before submitting another rate batch.' }, { status: 429 });
    }

    let rates: unknown;
    let sourceFile: File | null = null;
    if (req.headers.get('content-type')?.includes('multipart/form-data')) {
      const formData = await req.formData();
      const ratesPayload = formData.get('rates');
      const uploadedFile = formData.get('sourceFile');
      if (uploadedFile instanceof File) sourceFile = uploadedFile;
      if (typeof ratesPayload === 'string') {
        try { rates = JSON.parse(ratesPayload); } catch { rates = null; }
      }
    } else {
      const body = await req.json().catch(() => null);
      rates = body?.rates ?? body;
    }

    if (!Array.isArray(rates) || rates.length === 0) {
      return NextResponse.json({ success: false, error: 'Array of rates is required.' }, { status: 400 });
    }
    if (rates.length > MAX_BULK_ROWS) {
      return NextResponse.json({ success: false, error: `Bulk rate updates are capped at ${MAX_BULK_ROWS} rows per request.` }, { status: 413 });
    }

    if (sourceFile) {
      if (sourceFile.size > MAX_CSV_BYTES) {
        return NextResponse.json({ success: false, error: 'CSV file exceeds the 5 MB upload limit.' }, { status: 413 });
      }
      const scan = await scanAndValidateUpload({
        fileName: sourceFile.name,
        claimedMimeType: sourceFile.type || 'text/csv',
        purpose: 'freight_document',
        buffer: Buffer.from(await sourceFile.arrayBuffer()),
      });
      if (scan.scanStatus !== 'CLEAN' || !scan.isAvailable) {
        return NextResponse.json({
          success: false,
          error: scan.quarantineReason || 'CSV file failed security inspection.',
          scanStatus: scan.scanStatus,
        }, { status: 400 });
      }
    }

    const normalizedRates = rates.filter((rate): rate is Record<string, unknown> => Boolean(rate) && typeof rate === 'object' && !Array.isArray(rate));
    if (normalizedRates.length !== rates.length || normalizedRates.some((rate) => typeof rate.id !== 'string' || !rate.id.trim())) {
      return NextResponse.json({ success: false, error: 'Each rate must have a valid id.' }, { status: 400 });
    }

    const existingRows = await getRatesByIds(normalizedRates.map((rate) => String(rate.id)));
    const existingById = new Map(existingRows.map((row) => [row.id, row]));
    const isOperator = gfAuth.authenticated;

    if (!isOperator && normalizedRates.some((rate) => {
      const existing = existingById.get(String(rate.id));
      return existing && existing.owner_uid !== userAuth.user?.uid && existing.created_by !== userAuth.user?.uid;
    })) {
      return NextResponse.json({ success: false, error: 'Forbidden: one or more selected rates belong to another account.' }, { status: 403 });
    }

    if (!isOperator && normalizedRates.some((rate) => !existingById.has(String(rate.id))) && !sourceFile) {
      return NextResponse.json({ success: false, error: 'A scanned CSV file is required when importing new rates.' }, { status: 400 });
    }

    const safeRates = normalizedRates.map((rate) => {
      const existing = existingById.get(String(rate.id));
      if (isOperator) return rate;

      return {
        ...rate,
        ownerUid: existing?.owner_uid || userAuth.user!.uid,
        createdBy: existing?.created_by || userAuth.user!.uid,
        isOwner: true,
        isSelfPosted: true,
      };
    });

    const saved = await bulkSaveRates(safeRates);
    return NextResponse.json({ success: true, count: saved.length }, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to bulk save rates.';
    console.error('[API/rates/bulk] POST error:', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
