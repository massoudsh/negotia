import { NextResponse } from 'next/server.js';
import { withSession } from '../../../../../lib/auth.js';
import { savePackingList } from '../../../../../lib/store.js';

export const POST = withSession(async (req, { params }, user) => {
  try {
    const { id } = await params;
    return NextResponse.json(savePackingList(id, await req.json(), user.id), { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof SyntaxError ? 'ورودی لیست بسته‌بندی معتبر نیست.' : err.message }, { status: 400 });
  }
});
