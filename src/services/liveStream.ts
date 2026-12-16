import type { EventPayload, LiveEvent } from '../types/event';
import type {
  ConnectionState,
  DataSnapshot,
  StreamHealth,
  StreamSettings,
  Transport,
} from '../types/stream';
import { addToBuckets, toSecond, type Bucket } from '../utils/buckets';
import { DEFAULT_SETTINGS, INBOX_CAPACITY, RECENT_IDS_PER_GENERATION } from '../utils/config';
import { createRecentIds } from '../utils/recentIds';
import { createRingBuffer } from '../utils/ringBuffer';
import { parseMessage } from '../utils/validate';
import { createStore, type ReadableStore } from './store';
import { createStreamClient } from './streamClient';

export interface LiveStream {
  connection: ReadableStore<ConnectionState>;
  snapshot: ReadableStore<DataSnapshot>;
  health: ReadableStore<StreamHealth>;
  isPaused: ReadableStore<boolean>;
  settings: ReadableStore<StreamSettings>;
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  retryNow: () => void;
  configure: (settings: Partial<StreamSettings>) => void;
}

interface InboxItem {
  readonly raw: unknown;
  readonly receivedAt: number;
}

export function createLiveStream(
  transport: Transport,
  createHistory: () => readonly EventPayload[] = () => [],
): LiveStream {
  const pastEvents = createHistory().map((event, index) => ({
    ...event,
    seq: index + 1,
    receivedAt: event.timestamp,
  }));
  const createdAt = Date.now();
  const startedAt = pastEvents[0]?.receivedAt ?? createdAt;
  const settings = createStore<StreamSettings>(DEFAULT_SETTINGS);
  const isPaused = createStore(false);
  const health = createStore<StreamHealth>({
    accepted: pastEvents.length,
    rejected: 0,
    duplicates: 0,
    dropped: 0,
  });
  const inbox = createRingBuffer<InboxItem>(INBOX_CAPACITY);
  const history = createRingBuffer<LiveEvent>(DEFAULT_SETTINGS.bufferSize);
  const recentIds = createRecentIds(RECENT_IDS_PER_GENERATION);
  pastEvents.forEach(history.push);
  let buckets: readonly Bucket[] =
    pastEvents.length > 0 ? addToBuckets([], pastEvents, createdAt) : [];
  const snapshot = createStore<DataSnapshot>({
    now: createdAt,
    startedAt,
    accepted: pastEvents.length,
    events: history.toArray().reverse(),
    buckets,
  });
  let droppedSinceUpdate = 0;
  let lastUpdateAt = createdAt;
  let updateTimer: ReturnType<typeof setInterval> | null = null;

  const client = createStreamClient({
    transport,
    onMessage: (raw) => {
      const receivedAt = Date.now();
      if (inbox.push({ raw, receivedAt })) droppedSinceUpdate += 1;
      // Background tabs slow timers down, so a late update runs on message arrival instead.
      const isTimerLate = receivedAt - lastUpdateAt >= settings.get().updateIntervalMs * 2;
      if (isTimerLate) update();
    },
    onDropped: (count) => {
      droppedSinceUpdate += count;
    },
  });

  const publish = () => {
    snapshot.set({
      now: Date.now(),
      startedAt,
      accepted: health.get().accepted,
      events: history.toArray().reverse(),
      buckets,
    });
  };

  const processInbox = () => {
    const batch = inbox.drain();
    if (batch.length === 0) return;

    let { accepted, rejected, duplicates } = health.get();
    const events: LiveEvent[] = [];
    for (const { raw, receivedAt } of batch) {
      const message = parseMessage(raw);
      if (message.kind === 'invalid') {
        rejected += 1;
      } else if (message.kind === 'event') {
        if (!recentIds.add(message.payload.id)) {
          duplicates += 1;
          continue;
        }
        accepted += 1;
        events.push({ ...message.payload, seq: accepted, receivedAt });
      }
    }

    if (events.length > 0) {
      events.forEach(history.push);
      buckets = addToBuckets(buckets, events, Date.now());
    }
    const previous = health.get();
    if (
      accepted !== previous.accepted ||
      rejected !== previous.rejected ||
      duplicates !== previous.duplicates ||
      droppedSinceUpdate > 0
    ) {
      health.set({
        accepted,
        rejected,
        duplicates,
        dropped: previous.dropped + droppedSinceUpdate,
      });
      droppedSinceUpdate = 0;
    }
  };

  const update = () => {
    lastUpdateAt = Date.now();
    processInbox();
    if (isPaused.get()) return;
    const shown = snapshot.get();
    const hasNewEvents = shown.accepted !== health.get().accepted;
    const hasClockMoved = toSecond(shown.now) !== toSecond(Date.now());
    if (hasNewEvents || hasClockMoved) publish();
  };

  const stopUpdates = () => {
    if (updateTimer !== null) clearInterval(updateTimer);
    updateTimer = null;
  };

  const startUpdates = () => {
    stopUpdates();
    updateTimer = setInterval(update, settings.get().updateIntervalMs);
  };

  return {
    connection: client.connection,
    snapshot,
    health,
    isPaused,
    settings,
    start: () => {
      lastUpdateAt = Date.now();
      startUpdates();
      client.start();
    },
    stop: () => {
      stopUpdates();
      client.stop();
    },
    pause: () => isPaused.set(true),
    resume: () => {
      isPaused.set(false);
      processInbox();
      publish();
    },
    retryNow: client.retryNow,
    configure: (changes) => {
      settings.set({ ...settings.get(), ...changes });
      history.resize(settings.get().bufferSize);
      if (updateTimer !== null) startUpdates();
      if (!isPaused.get()) publish();
    },
  };
}
