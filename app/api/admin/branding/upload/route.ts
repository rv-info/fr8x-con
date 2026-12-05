import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getDbClient } from '@/lib/supabase/server';
import { authenticateGodfatherOperator } from '@/lib/auth-guard';

export const maxDuration = 10;
export const dynamic = 'force-dynamic';

const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/gif',
  'image/svg+xml',
  'image/webp',
  'image/jpeg',
];

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
};

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB standard limit

/**
 * POST /api/admin/branding/upload
 * Centralized Icons & Branding asset upload endpoint.
 * Protected by Godfather administrative authentication.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const gfAuth = authenticateGodfatherOperator(req);
    if (!gfAuth.authenticated) {
      return gfAuth.errorResponse!;
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const assetId = formData.get('assetId') as string | null;

    if (!file || !assetId) {
      return NextResponse.json(
        { success: false, error: 'Bad Request: Both file and assetId are required.' },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { success: false, error: 'Unsupported format. Supported: PNG, GIF (animated), SVG, WebP, JPEG.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: 'File size exceeds 2MB maximum limit.' },
        { status: 400 }
      );
    }

    // Sanitize assetId strictly and reject empty results
    const safeAssetId = assetId.replace(/[^a-z0-9_-]/gi, '').toLowerCase();
    if (!safeAssetId) {
      return NextResponse.json(
        { success: false, error: 'Bad Request: Invalid assetId.' },
        { status: 400 }
      );
    }

    const destinationPath = `icons/${safeAssetId}.${ext}`;
    const supabase = getDbClient();
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    // Reject scriptable/XSS payloads in SVG uploads
    if (file.type === 'image/svg+xml') {
      const svgText = fileBuffer.toString('utf8');
      if (/<script\b|<foreignObject\b|<iframe\b|<object\b|<embed\b|\son[a-z]+\s*=|javascript:/i.test(svgText)) {
        return NextResponse.json(
          { success: false, error: 'Rejected: SVG contains disallowed active or scriptable content.' },
          { status: 400 }
        );
      }
    }

    // Upload to 'icons' storage bucket with upsert
    const { error: storageError } = await supabase.storage
      .from('icons')
      .upload(destinationPath, fileBuffer, {
        contentType: file.type,
        upsert: true,
      });

    let publicUrl = `/ART/ICONS/${safeAssetId}.${ext}`;
    if (!storageError) {
      const { data: urlData } = supabase.storage
        .from('icons')
        .getPublicUrl(destinationPath);
      if (urlData?.publicUrl) {
        publicUrl = urlData.publicUrl;
      }
    }

    // In local or node runtime, also persist directly to root ART repository
    try {
      const artCategory = safeAssetId.includes('logo') ? 'LOGOS' : safeAssetId.includes('empty') ? 'ILLUSTRATIONS' : 'ICONS';
      const rootArtPath = path.join(process.cwd(), 'ART', artCategory, `${safeAssetId}.${ext}`);
      const pubArtPath = path.join(process.cwd(), 'public', 'ART', artCategory, `${safeAssetId}.${ext}`);
      fs.mkdirSync(path.dirname(rootArtPath), { recursive: true });
      fs.mkdirSync(path.dirname(pubArtPath), { recursive: true });
      fs.writeFileSync(rootArtPath, fileBuffer);
      fs.writeFileSync(pubArtPath, fileBuffer);
    } catch {
      // Non-fatal if filesystem is restricted
    }

    // Record asset upload event in audit logs
    try {
      await supabase.from('audit_logs').insert({
        action: 'ASSET_ICON_REPLACED',
        target_id: safeAssetId,
        details: {
          assetId: safeAssetId,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          path: destinationPath,
          publicUrl,
          replacedAt: new Date().toISOString(),
        },
      });
    } catch {
      // Non-fatal
    }

    return NextResponse.json({
      success: true,
      assetId: safeAssetId,
      path: destinationPath,
      publicUrl,
      message: `Asset ${safeAssetId} successfully registered and updated.`,
    });
  } catch (error: any) {
    console.error('[branding/upload] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process branding asset upload.' },
      { status: 500 }
    );
  }
}
