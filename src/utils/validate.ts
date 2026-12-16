import {
  SERVICES,
  STATUSES,
  type EventStatus,
  type ParsedMessage,
  type Service,
} from '../types/event';
import { MAX_LATENCY_MS, MAX_MESSAGE_CHARS, MAX_TEXT_CHARS } from './config';

const INVALID: ParsedMessage = { kind: 'invalid' };
const HEARTBEAT: ParsedMessage = { kind: 'heartbeat' };
const MAX_DATE_MS = 8.64e15;
const ID_PATTERN = /^[\w-]{1,64}$/;
const INVISIBLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu;

const serviceNames: ReadonlySet<unknown> = new Set(SERVICES);
const statusNames: ReadonlySet<unknown> = new Set(STATUSES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isService(value: unknown): value is Service {
  return serviceNames.has(value);
}

function isStatus(value: unknown): value is EventStatus {
  return statusNames.has(value);
}

function isNumberBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && value >= min && value <= max;
}

export function sanitizeText(text: string): string {
  return text.replace(INVISIBLE_CHARACTERS, ' ').trim().slice(0, MAX_TEXT_CHARS);
}

export function parseMessage(raw: unknown): ParsedMessage {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_CHARS) return INVALID;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return INVALID;
  }
  if (!isRecord(data)) return INVALID;
  if (data.type === 'heartbeat') return HEARTBEAT;
  if (data.type !== 'event') return INVALID;

  const { id, timestamp, service, status, latencyMs, message } = data;
  if (
    typeof id !== 'string' ||
    !ID_PATTERN.test(id) ||
    !isNumberBetween(timestamp, 0, MAX_DATE_MS) ||
    !isService(service) ||
    !isStatus(status) ||
    !isNumberBetween(latencyMs, 0, MAX_LATENCY_MS) ||
    typeof message !== 'string'
  ) {
    return INVALID;
  }

  const text = sanitizeText(message);
  if (text === '') return INVALID;
  return { kind: 'event', payload: { id, timestamp, service, status, latencyMs, message: text } };
}
