'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { chartLayout, historySeries, keyboardOrder, pointLabel } from '@/lib/price-history';
import { formatDay, formatPrice, formatPricePerKg, priceTypeLabel } from '@/lib/prices';
import styles from './PriceHistory.module.scss';

/** Height of the chart, and its margins: room for the prices on the left and the dates below. */
const HEIGHT = 260;
const MARGINS = { top: 16, right: 20, bottom: 36, left: 64 };

/** Width before the chart is measured (server rendering), and width under which fewer dates are written. */
const DEFAULT_WIDTH = 640;
const NARROW = 480;

/** Next point for each key of the keyboard; another key is left to the browser. */
const MOVES = {
  ArrowRight: (index) => index + 1,
  ArrowDown: (index) => index + 1,
  ArrowLeft: (index) => index - 1,
  ArrowUp: (index) => index - 1,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/**
 * Horizontal shift of the bubble, so that it stays inside the chart: on the right of a point near the left edge, on
 * its left near the right edge, centred otherwise. (A point near the top gets its bubble below it.)
 */
function bubbleShift(x, width) {
  if (x < width * 0.3) {
    return '-12px';
  }
  return x > width * 0.7 ? 'calc(-100% + 12px)' : '-50%';
}

/** Marker of a point: its shape tells the sellers apart without the colour. */
function Marker({ shape, x, y, color, size = 5 }) {
  const props = { fill: color, stroke: '#fff', strokeWidth: 1.5 };
  if (shape === 'square') {
    return <rect x={x - size} y={y - size} width={size * 2} height={size * 2} {...props} />;
  }
  if (shape === 'triangle') {
    const h = size * 1.25;
    return <polygon points={`${x},${y - h} ${x + h},${y + h * 0.8} ${x - h},${y + h * 0.8}`} {...props} />;
  }
  if (shape === 'diamond') {
    const h = size * 1.3;
    return <polygon points={`${x},${y - h} ${x + h},${y} ${x},${y + h} ${x - h},${y}`} {...props} />;
  }
  return <circle cx={x} cy={y} r={size} {...props} />;
}

/**
 * Line chart of the price history of one package size (US-C3), drawn in SVG to the width of the page.
 *
 * - The price axis starts at zero (RG-12).
 * - Hovering or touching a point, or reaching it with the keyboard, shows its date, seller, price and price per kg.
 *   The chart is one stop of the Tab key; the arrows go from one record to the next, Home and End to the first and
 *   the latest, Escape hides the bubble.
 * - Each point is named for screen readers; the table of the records repeats everything as text.
 *
 * @param {object} props
 * @param {{ label: string, history: object[] }} props.format
 */
export default function HistoryChart({ format }) {
  const frameRef = useRef(null);
  const pointRefs = useRef(new Map());
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [current, setCurrent] = useState(null);
  const [shown, setShown] = useState(null);
  const captionId = useId();
  const helpId = useId();

  // The chart is drawn in pixels, so the text keeps its size on a phone: it follows the width of its frame.
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(frameRef.current);
    return () => observer.disconnect();
  }, []);

  const narrow = width < NARROW;
  const layout = chartLayout(
    historySeries(format.history),
    { width, height: HEIGHT, ...MARGINS, left: narrow ? 52 : MARGINS.left },
    narrow ? 2 : 4,
  );
  const order = keyboardOrder(layout.series);
  // Until a point is chosen, the latest record is the one reached with the Tab key.
  const focusable = current ?? order.at(-1);
  const pointOf = (key) => {
    const [seriesIndex, index] = key.split('-').map(Number);
    return { series: layout.series[seriesIndex], point: layout.series[seriesIndex].points[index] };
  };

  function choose(key) {
    setCurrent(key);
    setShown(key);
    pointRefs.current.get(key)?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setShown(null);
      return;
    }
    const move = MOVES[event.key];
    if (!move) {
      return;
    }
    event.preventDefault();
    const next = move(order.indexOf(focusable), order.length);
    choose(order[Math.min(Math.max(next, 0), order.length - 1)]);
  }

  const bubble = shown ? pointOf(shown) : null;
  const bubbleStyle = bubble && {
    left: bubble.point.x,
    top: bubble.point.y,
    transform: `translate(${bubbleShift(bubble.point.x, width)}, ${bubble.point.y < 80 ? '14px' : 'calc(-100% - 14px)'})`,
  };

  return (
    <figure className={styles.figure}>
      <figcaption id={captionId} className={styles.caption}>
        Évolution du prix du {format.label.toLowerCase()}, par enseigne
      </figcaption>

      <ul className={styles.legend} aria-label="Enseignes">
        {layout.series.map((series) => (
          <li key={series.id}>
            <svg width="16" height="16" aria-hidden="true" focusable="false">
              <Marker shape={series.marker} x={8} y={8} color={series.color} />
            </svg>
            {series.name}
          </li>
        ))}
      </ul>

      <div ref={frameRef} className={styles.chart}>
        <svg
          width={width}
          height={HEIGHT}
          role="group"
          aria-labelledby={captionId}
          aria-describedby={helpId}
          onKeyDown={handleKeyDown}
          onMouseLeave={() => setShown(null)}
        >
          <g aria-hidden="true">
            {layout.priceTicks.map((tick) => (
              <g key={tick.value}>
                <line
                  className={tick.value === 0 ? styles.axis : styles.grid}
                  x1={layout.plot.left}
                  x2={layout.plot.right}
                  y1={tick.y}
                  y2={tick.y}
                />
                <text className={styles.tick} x={layout.plot.left - 8} y={tick.y} textAnchor="end" dy="0.35em">
                  {tick.label}
                </text>
              </g>
            ))}
            {layout.dateTicks.map((tick, index) => (
              <text
                key={tick.day}
                className={styles.tick}
                x={tick.x}
                y={layout.plot.bottom + 22}
                textAnchor={index === 0 ? 'start' : index === layout.dateTicks.length - 1 ? 'end' : 'middle'}
              >
                {tick.label}
              </text>
            ))}
            {layout.series
              .filter((series) => series.points.length > 1)
              .map((series) => (
                <polyline
                  key={series.id}
                  className={styles.line}
                  stroke={series.color}
                  points={series.points.map((point) => `${point.x},${point.y}`).join(' ')}
                />
              ))}
          </g>

          {layout.series.map((series, seriesIndex) =>
            series.points.map((point, index) => {
              const key = `${seriesIndex}-${index}`;
              return (
                <g
                  key={key}
                  ref={(element) => {
                    if (element) {
                      pointRefs.current.set(key, element);
                    } else {
                      pointRefs.current.delete(key);
                    }
                  }}
                  className={`${styles.point} ${shown === key ? styles.shown : ''}`}
                  role="img"
                  aria-label={pointLabel(point)}
                  tabIndex={key === focusable ? 0 : -1}
                  onFocus={() => {
                    setCurrent(key);
                    setShown(key);
                  }}
                  onBlur={() => setShown((value) => (value === key ? null : value))}
                  onMouseEnter={() => setShown(key)}
                  onClick={() => setShown(key)}
                >
                  {/* Larger invisible area: easier to hover or touch. */}
                  <circle className={styles.hit} cx={point.x} cy={point.y} r={14} />
                  <circle className={styles.ring} cx={point.x} cy={point.y} r={10} />
                  <Marker shape={series.marker} x={point.x} y={point.y} color={series.color} />
                </g>
              );
            }),
          )}
        </svg>

        {bubble && (
          // Repeats the name of the point, already read by screen readers: hidden from them.
          <div className={styles.bubble} style={bubbleStyle} aria-hidden="true">
            <strong>{formatDay(bubble.point.recordedOn)}</strong>
            <span>
              {bubble.series.name}
              {bubble.point.priceType !== 'retailer' && ` (${priceTypeLabel(bubble.point.priceType).toLowerCase()})`}
            </span>
            <span>
              {formatPrice(bubble.point.price)} · {formatPricePerKg(bubble.point.pricePerKg)}
            </span>
          </div>
        )}
      </div>

      <p id={helpId} className="visually-hidden">
        Utilisez les flèches pour passer d’un relevé à l’autre.
      </p>
    </figure>
  );
}
