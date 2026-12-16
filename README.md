# Live monitoring dashboard

A real-time dashboard that stays responsive at thousands of events per second. It shows key figures, a latency chart and a list of recent events, and recovers by itself when the connection drops.

**Live demo:** https://live-dashboard-green.vercel.app

**PageSpeed Insights:** 100 for performance, accessibility, best practices and SEO, on [mobile](https://pagespeed.web.dev/analysis/https-live-dashboard-green-vercel-app/mhhcs7uqgzfm94ghjhvvsd?form_factor=mobile) and [desktop](https://pagespeed.web.dev/analysis/https-live-dashboard-green-vercel-app/mhhcs7uqgzfm94ghjhvvsd?form_factor=desktop). [See the results](#pagespeed-insights).

```bash
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. Requires Node 22.13 or newer. No backend is needed: a built-in simulator streams events by default.

## Contents

1. [Features](#features)
2. [Connecting to a real stream](#connecting-to-a-real-stream)
3. [Architecture](#architecture)
4. [Connection handling](#connection-handling)
5. [Pause, filters and correctness](#pause-filters-and-correctness)
6. [Performance](#performance)
7. [Security](#security)
8. [Edge cases](#edge-cases)
9. [Bonus features](#bonus-features)
10. [Commands](#commands)

## Features

- **Key figures:** total events, event rate, average latency, and counts by status
- **Latency chart:** average and peak over time, with a tooltip and a table view
- **Recent events:** a virtualized list that holds its position while you scroll
- **Controls:** pause and resume, time window (1, 5 or 15 minutes), service and status filters
- **Connection states:** connecting, live, paused, reconnecting and error, always visible
- Responsive layout, light and dark color schemes

## Connecting to a real stream

Copy `.env.example` to `.env` and set the address:

```
VITE_STREAM_URL=wss://stream.example.com/events
```

Each WebSocket text message must be one JSON object:

```json
{
  "type": "event",
  "id": "evt-1",
  "timestamp": 1765900000000,
  "service": "api",
  "status": "ok",
  "latencyMs": 84,
  "message": "Request completed"
}
```

| Field       | Rule                                                                           |
| ----------- | ------------------------------------------------------------------------------ |
| `id`        | 1 to 64 letters, digits, `_` or `-`. Must be unique: a repeated id is ignored. |
| `timestamp` | Milliseconds since 1970                                                        |
| `service`   | `api`, `auth`, `payments`, `search` or `notifications`                         |
| `status`    | `ok`, `warning` or `error`                                                     |
| `latencyMs` | 0 to 600,000                                                                   |
| `message`   | Text, shortened to 300 characters                                              |

The server should also send `{ "type": "heartbeat" }` every few seconds. A connection that is silent for 10 seconds counts as dropped.

The simulator is not a shortcut around this path. It sends the same JSON strings, including malformed ones, through the same connection, validation and buffering code.

## Architecture

```
transport            WebSocket in a Web Worker, or simulator. Delivers raw messages.
   │
streamClient         Connection state, timeouts, backoff. Knows nothing about the data.
   │
liveStream           Bounded inbox → validation → buffers. Publishes one snapshot per interval.
   │
useLiveStream        Starts and stops the stream with the React lifecycle.
   │
widgets              Each subscribes to only what it shows and derives its own figures.
```

```
src/
  components/   KpiCards, LiveChart, EventsList, ConnectionBar, Loading, ...
    ui/         Shared building blocks: Button, Panel, Placeholder, SelectFilter, ...
  hooks/        useLiveStream, useStore, useFeedPhase, ...
  services/     streamClient, liveStream, simulator, webSocketTransport, socketWorker, source, store
  types/        Event and stream types
  utils/        validate, buckets, selectors, ringBuffer, helpers, config
  test/         Test setup and a fake transport
```

**State.** Filters are ordinary React state in `App`. Live data sits outside React in small observable stores, read with `useSyncExternalStore`. It changes several times per second and is written by network callbacks, so keeping it in component state would re-render the whole page each time. A state library would add nothing here.

**Derived values are never stored.** The key figures, chart points and filtered list are computed from the current snapshot and filters by pure functions in `utils/selectors.ts`, so they cannot disagree.

**Error boundaries** come from `react-error-boundary`, because React has no function-component equivalent. Each panel, the key figures and the settings have their own, so one failure does not take down the page. **Reload panel** also downloads the chart again if its file failed to load. A last boundary around the whole app offers a page reload.

## Connection handling

| State        | Meaning                                                      |
| ------------ | ------------------------------------------------------------ |
| Connecting   | First attempt. Abandoned after 10 seconds without an answer. |
| Live         | Open and receiving events or heartbeats                      |
| Paused       | The view is frozen, collection continues                     |
| Reconnecting | Dropped. Shows a countdown and the attempt number.           |
| Error        | Eight attempts failed. Waits for **Retry now**.              |

- Delays double from 1 second up to 30 seconds. Each is randomized between half and the full value, so many clients do not reconnect at the same moment.
- The attempt counter resets only after a connection has been stable for 5 seconds. A server that accepts and immediately closes connections therefore still gets backoff, not a tight loop.
- Reconnection is immediate when the browser reports that it is back online.
- **Retry now** works only while waiting for the next attempt, so repeated clicks cannot open extra connections.
- Callbacks from a connection that has been replaced are ignored.

## Pause, filters and correctness

**Pausing freezes the view, not the stream.** Events are still collected within the usual limits, and a counter shows how many are new. Resuming jumps to the present with correct totals and no gap. Filters and the time window keep working on the frozen data. A failed connection is still reported while paused.

**Figures do not depend on the event buffer.** At 500 events per second, a buffer of 1,000 covers only two seconds, so counting it would give wrong totals. Events are instead added to one-second buckets holding counts, sums and peaks per service and status. Fifteen minutes of history is at most 900 small buckets, whatever the load.

**Events are grouped by arrival time,** not by their own `timestamp`. Timestamps come from the stream and cannot be trusted: one wrong server clock would put events in the future or the distant past. The trade-off is that events replayed after a reconnect count as new. If a server offered replay, the next step would be to use event time within a limited window.

**The clock keeps moving.** The time window slides even when no events arrive, so an outage appears as a gap in the chart and the event rate falls to zero.

## Performance

### What was done

| Problem                                            | Solution                                                                                                                                                       |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A message arrives every fraction of a millisecond  | Messages only go into an inbox. One timer validates them in a batch and publishes one snapshot, every 250 ms by default.                                       |
| The browser handles each socket message separately | The WebSocket runs in a Web Worker, which passes messages on in groups every 50 ms. It holds at most 2,000 between groups and counts any it drops.             |
| More data than can be processed                    | The inbox holds 2,000 messages per update. Beyond that the oldest are dropped, and the number is shown. Work per update is therefore capped.                   |
| One update re-rendering the page                   | `App`, the filter bar and the settings do not subscribe to live data. Each widget subscribes by itself, and each KPI card re-renders only if its text changed. |
| Chart redraws                                      | uPlot draws on a canvas and receives new data directly, without React creating any elements. It never gets more than 180 points.                               |
| Long lists                                         | Only the visible rows exist in the DOM. Rows are memoized and keyed by arrival number.                                                                         |
| Memory growth                                      | Ring buffers for the inbox and events, and a fixed number of buckets                                                                                           |

`useMemo` is used for figures derived from a snapshot, and `memo` where a parent can re-render without the child's data changing. Simple handlers are left plain.

### Measurements

Measured on production builds in headless Chrome at 1440 × 900 for 8 seconds per run, with a buffer of 1,000 events. The comparison builds differ from the real one only in the part named.

| Build                   | Events/s | Main thread busy | Frames/s | Frame time, p95 | DOM nodes |
| ----------------------- | -------- | ---------------- | -------- | --------------- | --------- |
| **As shipped**          | 500      | 7%               | 60       | 17 ms           | 298       |
| **As shipped**          | 5,000    | 9%               | 60       | 17 ms           | 298       |
| Update on every message | 500      | 21%              | 60       | 17 ms           | 299       |
| Update on every message | 5,000    | 27%              | 60       | 17 ms           | 298       |
| List not virtualized    | 500      | 38%              | 51       | 50 ms           | 10,326    |
| List not virtualized    | 5,000    | 92%              | 16       | 217 ms          | 10,241    |

**Reading the table.** Load rising tenfold barely changes the cost of the shipped build. Virtualization matters most. Batching cuts main-thread work to about a third; the gap would be wider on a real network, because the simulator sends in groups every 50 ms and React already merges updates within a group.

**Real WebSocket.** The table above uses the simulator. This one uses a local WebSocket server sending one message per event, before and after the socket moved into the worker:

| Processor         | Events/s | Busy, before | Busy, now | Frames/s, before | Frames/s, now |
| ----------------- | -------- | ------------ | --------- | ---------------- | ------------- |
| Normal            | 1,000    | 8%           | 7%        | 60               | 60            |
| Normal            | 5,000    | 20%          | 13%       | 60               | 60            |
| Normal            | 10,000   | 33%          | 17%       | 60               | 60            |
| Slowed four times | 1,000    | 39%          | 32%       | 60               | 61            |
| Slowed four times | 5,000    | 65%          | 44%       | 10               | 54            |

"Busy" is the main thread. Chrome's slowdown may not apply to the worker, so a real slow device could do somewhat worse. At 10,000 events per second about a fifth are dropped, and every one is counted. At 20,000 the feed falls about 4 seconds behind.

**Memory:** at 5,000 events per second, heap use after garbage collection was 4.5 MB after 30 seconds and 5.0 MB after 3.5 minutes and one million events. It varied between those and 5.7 MB, with no steady growth beyond the slowly filling history buckets.

### PageSpeed Insights

Google's report for the [live site](https://live-dashboard-green.vercel.app), 16 December 2026:

|                                                                                                                                | Performance | Accessibility | Best practices | SEO |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------- | ------------- | -------------- | --- |
| [Mobile](https://pagespeed.web.dev/analysis/https-live-dashboard-green-vercel-app/mhhcs7uqgzfm94ghjhvvsd?form_factor=mobile)   | 100         | 100           | 100            | 100 |
| [Desktop](https://pagespeed.web.dev/analysis/https-live-dashboard-green-vercel-app/mhhcs7uqgzfm94ghjhvvsd?form_factor=desktop) | 100         | 100           | 100            | 100 |

**Desktop**

![PageSpeed Insights desktop report: 100 in all four categories](docs/pagespeed-desktop.png)

**Mobile**

![PageSpeed Insights mobile report: 100 in all four categories](docs/pagespeed-mobile.png)

### Core Web Vitals

Worst result of two or three runs on the production build, served with gzip. The phone is simulated: 390 × 844, processor slowed four times, 1.6 Mbit/s with 150 ms delay.

| Metric                  | "Good" limit | Desktop | Phone  |
| ----------------------- | ------------ | ------- | ------ |
| LCP, loading            | 2.5 s        | 0.9 s   | 0.7 s  |
| INP, response to clicks | 200 ms       | 80 ms   | 104 ms |
| CLS, layout shift       | 0.1          | 0.001   | 0      |

INP was measured over ten clicks on the filters, pause and table buttons, at up to 5,000 events per second.

LCP measures the page header, which is part of `index.html` and appears before any JavaScript runs. Live data follows once the connection opens: after about 1 second on desktop and 2.2 seconds on the phone, including the simulator's 0.5 second connection delay. The chart library is loaded separately, so it does not delay the rest.

Lighthouse 13.8 scores 100 for performance, accessibility, best practices and SEO, on both its mobile and desktop presets.

These are lab measurements. Google's assessment uses data from real visitors.

These figures come from one Windows machine, so compare the ratios more than the absolute values. To look at renders yourself, run `npm run dev` and record with the Profiler in React DevTools while **Stream settings → Simulated load** is at 5,000.

## Security

Every message is treated as untrusted.

| Risk                          | Protection                                                                                                                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Malformed or hostile messages | `utils/validate.ts` checks type, size (4,096 characters) and every field against a range or a fixed list. It builds a new object from known fields only, so extra fields never get further. Invalid messages are counted and discarded. |
| Script injection              | Streamed text is rendered only as React text. `dangerouslySetInnerHTML` is not used, and no streamed value becomes a URL, style or class name that was not checked against a fixed list.                                                |
| Disguised text                | Control, zero-width and text-direction characters are removed.                                                                                                                                                                          |
| Flooding                      | Bounded inbox, bounded buffers and capped work per update                                                                                                                                                                               |
| Reconnection storms           | Backoff with jitter, a limit on attempts, and a manual retry                                                                                                                                                                            |
| Leaking credentials           | None are stored in the code. Stream addresses containing credentials or query parameters are refused, because URLs end up in logs.                                                                                                      |
| Leaking details               | Error messages never include server responses or addresses. The app writes nothing to the console.                                                                                                                                      |
| Anything missed above         | Production builds carry a strict Content-Security-Policy that only permits connections to this site and the configured stream.                                                                                                          |

The validator is hand-written because it runs for every message. The rules are few, and it adds no dependency.

**If the stream needs authentication,** do not put a token in `VITE_STREAM_URL`: every `VITE_` value is public in the built files. Prefer a same-site, HTTP-only session cookie, which browsers send with the WebSocket request. Otherwise fetch a short-lived token after sign-in, keep it in memory, and pass it to `socketWorker.ts` to send as the first message.

Streams must use `wss://`. Plain `ws://` is accepted only for localhost.

The `<meta>` policy does not cover the worker that opens the socket. The worker only connects to the address checked at startup.

`vercel.json` adds the headers that a `<meta>` tag cannot set: `frame-ancestors 'none'` against embedding, `nosniff`, a referrer policy and a permissions policy. On another host, configure the same headers there.

## Edge cases

The buttons under **Stream settings** let you try most of these.

| Case                                | Behavior                                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Dropped connection                  | Data stays visible, the status shows a countdown, then it reconnects                                                        |
| Server stays down                   | Stops after eight attempts and offers **Retry now**                                                                         |
| Silent connection                   | Treated as dropped after 10 seconds                                                                                         |
| No events                           | "Waiting for the first event", or a rate of zero once data exists                                                           |
| Nothing matches the filters         | Says so, separately from having no data                                                                                     |
| Malformed messages                  | Counted under "Rejected as invalid"                                                                                         |
| Burst of 20,000 messages            | The newest 2,000 are processed, the rest are counted as dropped                                                             |
| Background tab                      | Browsers slow timers down or nearly stop them. When the update timer is late, arriving messages trigger the update instead. |
| Events sent again after a reconnect | Counted once. The last 5,000 to 10,000 ids are remembered.                                                                  |
| Invalid `VITE_STREAM_URL`           | A clear configuration message instead of endless retries                                                                    |

## Bonus features

These go beyond the mandatory requirements:

- **Automated tests** with Vitest and React Testing Library: validation, selectors, memory limits, the connection state machine, batching, pause, and complete user flows
- **Before and after measurements** under load, above
- **Configurable update interval and buffer size** under Stream settings
- **Exponential backoff** with a visible countdown
- **Simulator controls** for load, bursts and outages, hidden when a real stream is configured

## Commands

| Command           | Purpose                                 |
| ----------------- | --------------------------------------- |
| `npm run dev`     | Development server                      |
| `npm run build`   | Type-check and build to `dist/`         |
| `npm run preview` | Serve the production build              |
| `npm run test`    | Run all tests once                      |
| `npm run lint`    | ESLint, including the React Hooks rules |
| `npm run format`  | Format with Prettier                    |
