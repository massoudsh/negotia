import { evaluateRehearsal, recordRehearsalReview } from './rehearsal.js';

export const demoPolicies = Object.freeze({ standard: Object.freeze({ maxDays: 2, maxCents: 2_570_000 }), strict: Object.freeze({ maxDays: 1, maxCents: 2_560_000 }) });

export function investorCase(routeId, policyId, changes = {}) {
  const policy = Object.hasOwn(demoPolicies, policyId) ? demoPolicies[policyId] : null;
  if (!policy) throw new RangeError('Unknown demo policy');
  const result = evaluateRehearsal({ scenarioId: 'rollover', routeId, changes });
  const other = evaluateRehearsal({ scenarioId: 'rollover', routeId: routeId === 'planned' ? 'expedited' : 'planned' });
  const budgetHeadroom = policy.maxCents - result.costs.totalCents;
  const scheduleHeadroom = policy.maxDays - result.delayDays;
  const issues = [
    ...(budgetHeadroom < 0 ? [{ id: 'budget', team: 'Finance', label: 'Selected route exceeds the cost cap', step: 1 }] : []),
    ...(scheduleHeadroom < 0 ? [{ id: 'timing', team: 'Logistics', label: 'Forecast exceeds the delay tolerance', step: 0 }] : []),
    ...result.queue.filter(({ blocking }) => blocking).map(({ id }) => ({ id, team: id === 'booking' ? 'Logistics' : 'Documentation', label: id === 'booking' ? 'Confirm selected route booking' : 'Reconcile packing-list quantity', step: id === 'booking' ? 0 : 2 })),
  ];
  return { ...result, routeId, policyId, policy, budgetHeadroom, scheduleHeadroom, issues, readyForReview: issues.length === 0, comparison: { costDelta: result.costs.totalCents - other.costs.totalCents, daysSaved: other.delayDays - result.delayDays } };
}

export function createInvestorMemo(result, input) {
  const { decision, note } = recordRehearsalReview(result, input);
  return {
    decision, note, routeId: result.routeId, policyId: result.policyId,
    totalCents: result.costs.totalCents, delayDays: result.delayDays,
    openIssues: result.issues.map(({ label }) => label),
  };
}
