export const SERVICES = ['api', 'auth', 'payments', 'search', 'notifications'] as const;
export const STATUSES = ['ok', 'warning', 'error'] as const;

export type Service = (typeof SERVICES)[number];
export type EventStatus = (typeof STATUSES)[number];

export interface EventPayload {
  readonly id: string;
  readonly timestamp: number;
  readonly service: Service;
  readonly status: EventStatus;
  readonly latencyMs: number;
  readonly message: string;
}

export interface LiveEvent extends EventPayload {
  readonly seq: number;
  readonly receivedAt: number;
}

export type ParsedMessage =
  | { readonly kind: 'event'; readonly payload: EventPayload }
  | { readonly kind: 'heartbeat' }
  | { readonly kind: 'invalid' };
