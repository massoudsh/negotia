import { NextResponse } from 'next/server.js';
import { withSession } from '../../../../../lib/auth.js';
import { getComplianceReview } from '../../../../../lib/store.js';

export const POST = withSession(async (req, { params }) => {
  try {
    const { id } = await params;
    return NextResponse.json(getComplianceReview(id, await req.json().catch(() => ({}))));
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 404 });
  }
});
