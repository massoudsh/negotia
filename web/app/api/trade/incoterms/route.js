import { NextResponse } from 'next/server.js';
import { withSession } from '../../../../lib/auth.js';
import { INCOTERMS, COST_LABELS } from '../../../../../src/trade/incoterms.js';

export const GET = withSession(async () => NextResponse.json({
  incoterms: Object.entries(INCOTERMS).map(([key, value]) => ({ key, label: value.label, sellerPays: value.sellerPays, buyerPays: value.buyerPays })),
  costLabels: COST_LABELS,
}));
