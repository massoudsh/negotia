import { NextResponse } from 'next/server.js';
import { withSession } from '../../../../../lib/auth.js';
import { getDealDocuments, registerDocument } from '../../../../../lib/store.js';

export const GET = withSession(async (_req, { params }) => {
  try {
    const { id } = await params;
    return NextResponse.json(getDealDocuments(id));
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
});

export const POST = withSession(async (req, { params }, user) => {
  try {
    const { id } = await params;
    return NextResponse.json(registerDocument(id, await req.json(), user.id), { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof SyntaxError ? 'ورودی سند معتبر نیست.' : err.message }, { status: 400 });
  }
});
