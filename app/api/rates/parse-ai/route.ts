import { NextRequest, NextResponse } from 'next/server';
import { parseNaturalLanguageRates } from '@/lib/rates/rateParser';
import { authenticateUserSession } from '@/lib/auth-guard';
import { checkRateLimit } from '@/lib/crypto';

export const maxDuration = 10;
const MAX_PARSE_INPUT_CHARS = 25_000;

export async function POST(req: NextRequest) {
  try {
    const auth = authenticateUserSession(req);
    if (!auth.authenticated || !auth.user) {
      return auth.errorResponse!;
    }

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || '127.0.0.1';
    const rateCheck = checkRateLimit(`parse-ai::${auth.user.uid}::${ip}`);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Rate limit exceeded. Please wait ${rateCheck.retryAfterSeconds} seconds before retrying.`,
          records: [],
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { text } = body;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please provide rate instruction text to parse.',
          records: [],
        },
        { status: 400 }
      );
    }

    if (text.length > MAX_PARSE_INPUT_CHARS) {
      return NextResponse.json(
        {
          success: false,
          error: `Rate instruction exceeds maximum allowed length (${MAX_PARSE_INPUT_CHARS} characters).`,
          records: [],
        },
        { status: 413 }
      );
    }

    const result = parseNaturalLanguageRates(text);
    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error('[rates/parse-ai] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to process natural-language rate instruction.',
        records: [],
      },
      { status: 500 }
    );
  }
}
