import type { LatencyPoint } from '../utils/selectors';
import { formatInteger, formatLatency, formatTime } from '../utils/helpers';
import { ScrollRegion } from './ui/ScrollRegion';

export function LatencyTable({ points }: { points: readonly LatencyPoint[] }) {
  return (
    <ScrollRegion label="Latency table" className="table-scroll">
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
    </ScrollRegion>
  );
}
