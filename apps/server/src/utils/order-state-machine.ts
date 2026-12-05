import {
  ORDER_STATUS,
  ORDER_STATUS_TRANSITIONS,
  ORDER_TYPE,
  ROLES,
  type OrderStatus,
  type OrderType,
  type Role,
} from '../constants';
import { BadRequestError, ForbiddenError } from './errors';

const ALLOWED_ROLES_FOR_TARGET_STATUS: Record<OrderStatus, Role[]> = {
  [ORDER_STATUS.PENDING]: [],
  [ORDER_STATUS.COOKING]: [ROLES.ADMIN, ROLES.MANAGER, ROLES.KITCHEN],
  [ORDER_STATUS.READY]: [ROLES.ADMIN, ROLES.MANAGER, ROLES.KITCHEN],
  [ORDER_STATUS.SERVED]: [ROLES.ADMIN, ROLES.MANAGER, ROLES.WAITER],
  [ORDER_STATUS.ASSIGNED]: [ROLES.ADMIN, ROLES.MANAGER],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [ROLES.ADMIN, ROLES.MANAGER, ROLES.DELIVERY],
  [ORDER_STATUS.DELIVERED]: [ROLES.ADMIN, ROLES.MANAGER, ROLES.DELIVERY],
  [ORDER_STATUS.COMPLETED]: [ROLES.ADMIN, ROLES.MANAGER],
  [ORDER_STATUS.CANCELLED]: [ROLES.ADMIN, ROLES.MANAGER],
  [ORDER_STATUS.VOIDED]: [ROLES.ADMIN],
};

const DISALLOWED_STATUSES_BY_TYPE: Record<OrderType, OrderStatus[]> = {
  [ORDER_TYPE.DINE_IN]: [
    ORDER_STATUS.ASSIGNED,
    ORDER_STATUS.OUT_FOR_DELIVERY,
    ORDER_STATUS.DELIVERED,
  ],
  [ORDER_TYPE.DELIVERY]: [ORDER_STATUS.SERVED],
  [ORDER_TYPE.TAKEAWAY]: [
    ORDER_STATUS.SERVED,
    ORDER_STATUS.ASSIGNED,
    ORDER_STATUS.OUT_FOR_DELIVERY,
    ORDER_STATUS.DELIVERED,
  ],
};

export interface ValidateTransitionParams {
  fromStatus: OrderStatus;
  toStatus: OrderStatus;
  orderType: OrderType;
  userRole: Role;
}

export function validateOrderTransition({
  fromStatus,
  toStatus,
  orderType,
  userRole,
}: ValidateTransitionParams): void {
  if (fromStatus === toStatus) {
    throw new BadRequestError(`Order is already ${toStatus}`);
  }

  const allowedNext = ORDER_STATUS_TRANSITIONS[fromStatus] ?? [];
  if (!allowedNext.includes(toStatus)) {
    throw new BadRequestError(
      `Invalid order status transition from '${fromStatus}' to '${toStatus}'`,
    );
  }

  // Only takeaway can jump directly from ready -> completed (counter pickup)
  if (
    fromStatus === ORDER_STATUS.READY &&
    toStatus === ORDER_STATUS.COMPLETED &&
    orderType !== ORDER_TYPE.TAKEAWAY
  ) {
    throw new BadRequestError(
      `Only takeaway orders can transition directly from 'ready' to 'completed'`,
    );
  }

  const disallowedForType = DISALLOWED_STATUSES_BY_TYPE[orderType] ?? [];
  if (disallowedForType.includes(toStatus)) {
    throw new BadRequestError(
      `Status '${toStatus}' is not valid for '${orderType}' orders`,
    );
  }

  const allowedRoles = ALLOWED_ROLES_FOR_TARGET_STATUS[toStatus] ?? [];
  if (!allowedRoles.includes(userRole)) {
    throw new ForbiddenError(
      `Role '${userRole}' cannot transition an order to '${toStatus}'`,
    );
  }
}
