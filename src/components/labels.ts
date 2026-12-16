import { CircleCheck, CircleX, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { EventStatus, Service } from '../types/event';

export const STATUS_META: Readonly<Record<EventStatus, { label: string; icon: LucideIcon }>> = {
  ok: { label: 'Healthy', icon: CircleCheck },
  warning: { label: 'Warning', icon: TriangleAlert },
  error: { label: 'Error', icon: CircleX },
};

export const SERVICE_LABELS: Readonly<Record<Service, string>> = {
  api: 'API',
  auth: 'Auth',
  payments: 'Payments',
  search: 'Search',
  notifications: 'Notifications',
};
