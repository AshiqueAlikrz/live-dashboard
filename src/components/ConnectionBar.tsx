import { CirclePause, CircleX, LoaderCircle, Pause, Play, Radio, RotateCw } from 'lucide-react';
import { useCountdown } from '../hooks/useCountdown';
import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import type { ConnectionState, DisplayStatus } from '../types/stream';
import { CONNECTION } from '../utils/config';
import { PendingCount } from './PendingCount';

const STATUS_META = {
  connecting: { label: 'Connecting', icon: LoaderCircle },
  live: { label: 'Live', icon: Radio },
  paused: { label: 'Paused', icon: CirclePause },
  reconnecting: { label: 'Reconnecting', icon: LoaderCircle },
  error: { label: 'Connection failed', icon: CircleX },
} as const;

function describe(connection: ConnectionState, isPaused: boolean, seconds: number | null): string {
  switch (connection.status) {
    case 'error':
      return `Stopped after ${CONNECTION.maxAttempts} attempts. Data shown may be out of date.`;
    case 'reconnecting': {
      const when = seconds ? `retrying in ${seconds} s` : 'retrying now';
      const prefix = isPaused ? 'Connection lost, ' : '';
      return `${prefix}${when} (attempt ${connection.attempt} of ${CONNECTION.maxAttempts})`;
    }
    case 'connecting':
      return 'Opening the live feed';
    case 'live':
      return isPaused ? 'The view is frozen. Events are still collected.' : 'Receiving events';
  }
}

interface ConnectionDetailProps {
  connection: ConnectionState;
  isPaused: boolean;
}

function ConnectionDetail({ connection, isPaused }: ConnectionDetailProps) {
  return describe(connection, isPaused, useCountdown(connection.retryAt));
}

export function ConnectionBar({ stream }: { stream: LiveStream }) {
  const connection = useStore(stream.connection);
  const isPaused = useStore(stream.isPaused);

  const status: DisplayStatus =
    isPaused && connection.status !== 'error' ? 'paused' : connection.status;
  const { label, icon: Icon } = STATUS_META[status];
  const isBusy = status === 'connecting' || status === 'reconnecting';
  const canRetry = connection.status === 'error' || connection.retryAt !== null;

  return (
    <div className="connection" data-status={status}>
      <span className="connection-status" role="status">
        <Icon size={16} className={isBusy ? 'spin' : ''} aria-hidden="true" />
        {label}
      </span>
      <span className="connection-detail">
        <ConnectionDetail key={connection.retryAt} connection={connection} isPaused={isPaused} />
        {isPaused && <PendingCount stream={stream} />}
      </span>
      {canRetry && (
        <button type="button" className="button" onClick={stream.retryNow}>
          <RotateCw size={15} aria-hidden="true" />
          Retry now
        </button>
      )}
      <button
        type="button"
        className="button button-primary"
        onClick={isPaused ? stream.resume : stream.pause}
      >
        {isPaused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
        {isPaused ? 'Resume' : 'Pause'}
      </button>
    </div>
  );
}
