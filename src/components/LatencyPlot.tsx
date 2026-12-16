import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { formatInteger, formatLatency, formatTime } from '../utils/helpers';
import type { LatencyPoint } from '../utils/selectors';

interface Hover {
  readonly index: number;
  readonly left: number;
}

const TOOLTIP_WIDTH = 150;

// uPlot breaks the line at null (no data) and draws across undefined (hidden by a filter).
function toPlotData(points: readonly LatencyPoint[]): uPlot.AlignedData {
  const toValue = (value: number | null, hasData: boolean) => value ?? (hasData ? undefined : null);
  return [
    points.map((point) => point.second),
    points.map((point) => toValue(point.average, point.hasData)),
    points.map((point) => toValue(point.peak, point.hasData)),
  ];
}

function createOptions(
  element: HTMLElement,
  onHover: (hover: Hover | null) => void,
): uPlot.Options {
  const styles = getComputedStyle(element);
  const color = (name: string) => styles.getPropertyValue(name).trim();
  const axis: uPlot.Axis = {
    stroke: color('--text-secondary'),
    font: '12px system-ui, sans-serif',
    grid: { stroke: color('--grid'), width: 1 },
    ticks: { show: false },
  };
  return {
    width: element.clientWidth,
    height: element.clientHeight,
    legend: { show: false },
    cursor: { y: false, drag: { x: false, y: false }, points: { size: 8 } },
    scales: {
      x: { time: true, range: (_plot, min, max) => [min, max] },
      y: { range: (_plot, _min, max) => [0, Math.max(50, max * 1.1)] },
    },
    axes: [
      {
        ...axis,
        space: 90,
        size: 32,
        grid: { show: false },
        values: (_plot, seconds) => seconds.map((second) => formatTime(second * 1000)),
      },
      {
        ...axis,
        size: 64,
        values: (_plot, values) => values.map((value) => `${formatInteger(value)} ms`),
      },
    ],
    series: [
      {},
      { label: 'Average', stroke: color('--series-1'), width: 2, points: { show: false } },
      { label: 'Peak', stroke: color('--series-2'), width: 2, points: { show: false } },
    ],
    hooks: {
      setCursor: [
        ({ cursor }) => {
          const { idx, left } = cursor;
          onHover(
            typeof idx === 'number' && left !== undefined && left >= 0
              ? { index: idx, left }
              : null,
          );
        },
      ],
    },
  };
}

export function LatencyPlot({ points }: { points: readonly LatencyPoint[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const plotRef = useRef<uPlot | null>(null);
  const isDark = useMediaQuery('(prefers-color-scheme: dark)');
  const data = useMemo(() => toPlotData(points), [points]);
  const [hover, setHover] = useState<Hover | null>(null);
  // Reads the latest data when the plot is created, without recreating it on every update.
  const getData = useEffectEvent(() => data);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const plot = new uPlot(createOptions(container, setHover), getData(), container);
    plotRef.current = plot;
    const observer = new ResizeObserver(() =>
      plot.setSize({ width: container.clientWidth, height: container.clientHeight }),
    );
    observer.observe(container);
    return () => {
      observer.disconnect();
      plot.destroy();
      plotRef.current = null;
    };
  }, [isDark]);

  useEffect(() => {
    plotRef.current?.setData(data);
  }, [data]);

  const point = hover && points[hover.index];
  return (
    <div className="plot">
      <div
        ref={containerRef}
        className="plot-canvas"
        role="img"
        aria-label="Average and peak latency over time. Use Show table for the values."
      />
      {hover && point && <PlotTooltip point={point} left={hover.left} />}
    </div>
  );
}

function PlotTooltip({ point, left }: { point: LatencyPoint; left: number }) {
  const offset = left > TOOLTIP_WIDTH + 20 ? left + 64 - TOOLTIP_WIDTH - 12 : left + 64 + 12;
  return (
    <div className="tooltip" style={{ transform: `translateX(${offset}px)`, width: TOOLTIP_WIDTH }}>
      <span className="tooltip-time">{formatTime(point.second * 1000)}</span>
      {point.count === 0 ? (
        <span>{point.hasData ? 'No matching events' : 'No data'}</span>
      ) : (
        <>
          <span className="legend-average">
            <strong>{formatLatency(point.average)}</strong> average
          </span>
          <span className="legend-peak">
            <strong>{formatLatency(point.peak)}</strong> peak
          </span>
          <span>
            <strong>{formatInteger(point.count)}</strong> events
          </span>
        </>
      )}
    </div>
  );
}
