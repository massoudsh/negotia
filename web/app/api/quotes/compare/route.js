import { NextResponse } from 'next/server.js';
import { withSession } from '../../../../lib/auth.js';
import { compareSupplierQuotes } from '../../../../lib/store.js';

export const POST = withSession(async (req) => {
  try {
    const body = await req.json();
    return NextResponse.json({ quotes: compareSupplierQuotes(body?.quotes) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof SyntaxError ? 'ورودی مقایسه معتبر نیست.' : err.message }, { status: 400 });
  }
});
