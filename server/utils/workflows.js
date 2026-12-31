export const ACCOUNT_STATUSES = ['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'DEACTIVATED'];
export const MODERATION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
export const ITEM_STATUSES = ['OPEN', 'CLAIM_PENDING', 'RECOVERED', 'CLOSED'];
export const CLAIM_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

const ACCOUNT_TRANSITIONS = {
  PENDING: ['ACTIVE', 'REJECTED', 'SUSPENDED', 'DEACTIVATED'],
  ACTIVE: ['SUSPENDED', 'DEACTIVATED'],
  REJECTED: ['ACTIVE', 'DEACTIVATED'],
  SUSPENDED: ['ACTIVE', 'DEACTIVATED'],
  DEACTIVATED: ['ACTIVE'],
};

const MODERATION_TRANSITIONS = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: ['REJECTED'],
  REJECTED: ['APPROVED'],
};

const ITEM_STATUS_TRANSITIONS = {
  OPEN: ['CLAIM_PENDING', 'RECOVERED', 'CLOSED'],
  CLAIM_PENDING: ['OPEN', 'RECOVERED', 'CLOSED'],
  RECOVERED: ['CLOSED'],
  CLOSED: [],
};

const CLAIM_TRANSITIONS = {
  PENDING: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransitionAccountStatus(currentStatus, nextStatus) {
  return Boolean(ACCOUNT_TRANSITIONS[currentStatus]?.includes(nextStatus));
}

export function checkActiveUserAccess(user) {
  if (!user) {
    return {
      allowed: false,
      statusCode: 401,
      code: 'AUTH_REQUIRED',
      error: 'Authentication required.',
    };
  }
  if (user.account_status === 'PENDING') {
    return {
      allowed: false,
      statusCode: 403,
      code: 'ACCOUNT_PENDING',
      error: 'Your student account is pending administrator verification.',
    };
  }
  if (user.account_status === 'REJECTED') {
    return {
      allowed: false,
      statusCode: 403,
      code: 'ACCOUNT_REJECTED',
      error: `Your student registration was rejected.${
        user.status_reason ? ` Reason: ${user.status_reason}` : ' Contact campus administration.'
      }`,
    };
  }
  if (user.account_status !== 'ACTIVE') {
    return {
      allowed: false,
      statusCode: 403,
      code: 'ACCOUNT_RESTRICTED',
      error: `Your account is ${String(user.account_status || 'restricted').toLowerCase()}.${
        user.status_reason ? ` Reason: ${user.status_reason}` : ' Contact campus administration.'
      }`,
    };
  }
  return { allowed: true };
}

export function checkAdminAccess(user) {
  if (!user || user.role !== 'ADMIN' || user.account_status !== 'ACTIVE') {
    return {
      allowed: false,
      statusCode: 403,
      error: 'Administrator access required.',
    };
  }
  return { allowed: true };
}

export function checkStudentAccess(user) {
  if (!user || user.role !== 'STUDENT') {
    return {
      allowed: false,
      statusCode: 403,
      code: 'STUDENT_ROLE_REQUIRED',
      error: 'This action is restricted to student accounts.',
    };
  }
  return { allowed: true };
}

export function canTransitionModerationStatus(currentStatus, nextStatus) {
  return Boolean(MODERATION_TRANSITIONS[currentStatus]?.includes(nextStatus));
}

export function canTransitionItemStatus(currentStatus, nextStatus) {
  return Boolean(ITEM_STATUS_TRANSITIONS[currentStatus]?.includes(nextStatus));
}

export function canTransitionClaimStatus(currentStatus, nextStatus) {
  return Boolean(CLAIM_TRANSITIONS[currentStatus]?.includes(nextStatus));
}

export function canStudentEditItem(item, activeClaimCount = 0) {
  if (!item) return { allowed: false, reason: 'Item not found.' };
  if (item.item_status === 'RECOVERED' || item.item_status === 'CLOSED') {
    return { allowed: false, reason: 'Recovered or closed reports cannot be edited.' };
  }
  if (Number(activeClaimCount) > 0) {
    return { allowed: false, reason: 'Reports with active claims cannot be edited.' };
  }
  return { allowed: true };
}

export function canStudentDeleteItem(item, activeClaimCount = 0) {
  if (!item) return { allowed: false, reason: 'Item not found.' };
  if (item.item_status === 'RECOVERED') {
    return { allowed: false, reason: 'Recovered item reports cannot be deleted.' };
  }
  if (Number(activeClaimCount) > 0) {
    return {
      allowed: false,
      reason: 'Cannot delete a report while a claim is pending or approved.',
    };
  }
  return { allowed: true };
}

export function canSubmitClaimOnItem(item, claimantUserId) {
  if (!item) return { allowed: false, reason: 'Item not found.' };
  if (item.moderation_status !== 'APPROVED') {
    return { allowed: false, reason: 'Only approved listings can be claimed.' };
  }
  if (item.report_type !== 'FOUND') {
    return { allowed: false, reason: 'Ownership claims can only be submitted on FOUND items.' };
  }
  if (item.item_status !== 'OPEN' && item.item_status !== 'CLAIM_PENDING') {
    return { allowed: false, reason: 'This item is no longer open for claims.' };
  }
  if (Number(item.user_id) === Number(claimantUserId)) {
    return { allowed: false, reason: 'You cannot submit a claim on your own report.' };
  }
  return { allowed: true };
}
