import type { LatencyPoint } from '../utils/selectors';
import { formatInteger, formatLatency, formatTime } from '../utils/helpers';

export function LatencyTable({ points }: { points: readonly LatencyPoint[] }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Latency table">
      <table>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Average</th>
            <th scope="col">Peak</th>
            <th scope="col">Events</th>
          </tr>
        </thead>
        <tbody>
          {points.toReversed().map((point) => (
            <tr key={point.second}>
              <td>{formatTime(point.second * 1000)}</td>
              <td>{formatLatency(point.average)}</td>
              <td>{formatLatency(point.peak)}</td>
              <td>{formatInteger(point.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
