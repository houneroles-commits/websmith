/**
 * Job Lifecycle State Machine
 * Prevents invalid state transitions across the marketplace workflow.
 */
export const JOB_STATUSES = [
  'draft',
  'open',
  'in_review',
  'in_progress',
  'awaiting_approval',
  'completed',
  'disputed',
  'cancelled',
];

const ALLOWED_TRANSITIONS = {
  draft: ['open', 'cancelled'],
  open: ['in_review', 'in_progress', 'cancelled'],
  in_review: ['in_progress', 'open', 'cancelled'],
  in_progress: ['awaiting_approval', 'disputed', 'cancelled'],
  awaiting_approval: ['completed', 'in_progress', 'disputed'],
  disputed: ['completed', 'cancelled', 'in_progress'],
  completed: [],
  cancelled: [],
};

export function canTransitionJob(fromStatus, toStatus) {
  if (!JOB_STATUSES.includes(fromStatus) || !JOB_STATUSES.includes(toStatus)) {
    return false;
  }
  if (fromStatus === toStatus) return true;
  return (ALLOWED_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

export function assertJobTransition(fromStatus, toStatus) {
  if (!canTransitionJob(fromStatus, toStatus)) {
    const err = new Error(
      `Invalid job state transition from "${fromStatus}" to "${toStatus}".`
    );
    err.statusCode = 409;
    err.code = 'INVALID_STATE_TRANSITION';
    throw err;
  }
}

export function getAllowedNextStates(fromStatus) {
  return ALLOWED_TRANSITIONS[fromStatus] || [];
}
