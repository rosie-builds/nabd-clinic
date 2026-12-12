import React from 'react';

function smoothPath(points: Array<[number, number]>) {
  if (points.length < 2) return '';
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const cx = (x0 + x1) / 2;
    d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
  }
  return d;
}

export function AreaChart({ data, height = 160, color = '#2456a6', labels = true, formatValue }: {
  data: Array<{ label: string; value: number }>;
  height?: number;
  color?: string;
  labels?: boolean;
  formatValue?: (value: number) => string;
}) {
  if (!data.length) return <div className="muted small" style={{ padding: '24px 0', textAlign: 'center' }}>—</div>;
  const width = 620;
  const padX = 8;
  const padTop = 14;
  const padBottom = labels ? 26 : 8;
  const max = Math.max(1, ...data.map((point) => point.value));
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;
  const points: Array<[number, number]> = data.map((point, index) => [
    padX + index * stepX,
    padTop + (1 - point.value / max) * (height - padTop - padBottom),
  ]);
  const line = smoothPath(points);
  const area = `${line} L ${points[points.length - 1]?.[0] ?? padX} ${height - padBottom} L ${padX} ${height - padBottom} Z`;
  const id = `grad-${color.replace('#', '')}`;
  const last = data[data.length - 1];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line key={ratio} x1={padX} x2={width - padX} y1={padTop + ratio * (height - padTop - padBottom)} y2={padTop + ratio * (height - padTop - padBottom)} stroke="#eef2f8" strokeWidth="1" />
      ))}
      <path d={area} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      {points.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r={index === points.length - 1 ? 4 : 0} fill="#fff" stroke={color} strokeWidth="2" />
      ))}
      {labels ? data.map((point, index) => (
        index % Math.ceil(data.length / 7) === 0 ? (
          <text key={point.label} x={padX + index * stepX} y={height - 8} fontSize="9.5" fill="#93a0b5" textAnchor="middle">{point.label}</text>
        ) : null
      )) : null}
      {last && formatValue ? <text x={width - padX} y={padTop + 2} fontSize="10" fill="#6d7c94" textAnchor="end">{formatValue(last.value)}</text> : null}
    </svg>
  );
}

export function BarList({ items, formatValue, emptyLabel }: {
  items: Array<{ label: string; value: number; color?: string; sub?: string }>;
  formatValue?: (value: number) => string;
  emptyLabel?: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  if (!items.length) return <div className="muted small" style={{ padding: '12px 0' }}>{emptyLabel || '—'}</div>;
  return (
    <div>
      {items.map((item, index) => (
        <div className="bar-row" key={`${item.label}-${index}`}>
          <div className="truncate" title={item.label}>{item.label}</div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${Math.max(3, (item.value / max) * 100)}%`, background: item.color || '#2456a6' }} />
          </div>
          <div className="num" style={{ textAlign: 'end', fontWeight: 600 }}>{formatValue ? formatValue(item.value) : item.value}</div>
        </div>
      ))}
    </div>
  );
}

export function Donut({ segments, size = 132, thickness = 13, centerLabel, centerValue }: {
  segments: Array<{ value: number; color: string; label?: string }>;
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: React.ReactNode;
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: '0 0 auto' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eef2f8" strokeWidth={thickness} />
        {segments.map((segment, index) => {
          const length = (segment.value / total) * circumference;
          const element = (
            <circle
              key={index}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={thickness}
              strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`}
              strokeDashoffset={-offset}
              strokeLinecap="round"
            />
          );
          offset += length;
          return element;
        })}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, lineHeight: 1.1 }}>{centerValue}</div>
          {centerLabel ? <div className="tiny muted">{centerLabel}</div> : null}
        </div>
      </div>
    </div>
  );
}
