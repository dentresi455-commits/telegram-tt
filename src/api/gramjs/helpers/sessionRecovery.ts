import { PermAuthKeyInvalidError } from '../../../lib/gramjs/errors/Common';
import { RPCError } from '../../../lib/gramjs/errors/RPCBaseErrors';

const TERMINAL_AUTH_ERRORS = new Set([
  'AUTH_KEY_UNREGISTERED', 'AUTH_KEY_INVALID', 'AUTH_KEY_DUPLICATED',
  'SESSION_REVOKED', 'SESSION_EXPIRED', 'USER_DEACTIVATED', 'USER_DEACTIVATED_BAN',
]);

export function isTerminalSessionError(error: unknown) {
  return error instanceof PermAuthKeyInvalidError
    || (error instanceof RPCError && TERMINAL_AUTH_ERRORS.has(error.errorMessage));
}

export function getSessionRetryDelay(attempt: number) {
  return Math.min(1000 * 2 ** Math.min(attempt, 5), 30000);
}
