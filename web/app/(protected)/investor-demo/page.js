import { notFound } from 'next/navigation';
import { isDemoMode } from '../../../lib/store.js';
import InvestorWalkthrough from './walkthrough.js';

export default function InvestorDemoPage() {
  if (!isDemoMode()) notFound();
  return <InvestorWalkthrough />;
}
