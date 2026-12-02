import { notFound } from 'next/navigation';
import { isDemoMode } from '../../../lib/store.js';
import Rehearsal from './rehearsal.js';

export default function TradeLabPage() {
  if (!isDemoMode()) notFound();
  return <Rehearsal />;
}
