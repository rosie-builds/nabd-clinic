import React from 'react';

/** Smooth area/line chart from two numeric series (no chart library). */
export function AreaChart({ series, width = 620, height = 190, labels = [] }) {
  const pad = { top: 12, right: 8, bottom: 22, left: 8 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const all = series.flatMap((s) => s.values);
  const max = Math.max(1, ...all);
  const step = innerW / Math.max(1, series[0].values.length - 1);

  const path = (values, close) => {
    const points = values.map((value, index) => [pad.left + index * step, pad.top + innerH - (value / max) * innerH]);
    let d = `M ${points[0][0]} ${points[0][1]}`;
    for (let i = 1; i < points.length; i += 1) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      const cx = (x0 + x1) / 2;
      d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
    }
    if (close) d += ` L ${pad.left + innerW} ${pad.top + innerH} L ${pad.left} ${pad.top + innerH} Z`;
    return d;
  };

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ height }}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <line key={f} x1={pad.left} x2={pad.left + innerW} y1={pad.top + innerH * f} y2={pad.top + innerH * f} stroke="var(--line2)" strokeWidth="1" />
      ))}
      {series.map((s) => (
        <g key={s.name}>
          {s.fill ? <path d={path(s.values, true)} fill={s.color} opacity="0.10" /> : null}
          <path d={path(s.values, false)} fill="none" stroke={s.color} strokeWidth="2.2" strokeDasharray={s.dashed ? '5 5' : undefined} strokeLinecap="round" />
          <circle cx={pad.left + (s.values.length - 1) * step} cy={pad.top + innerH - (s.values[s.values.length - 1] / max) * innerH} r="3.6" fill="#fff" stroke={s.color} strokeWidth="2.2" />
        </g>
      ))}
      {labels.map((label, index) => (
        <text key={label + index} x={pad.left + index * step} y={height - 6} textAnchor="middle" fontSize="9.5" fill="var(--faint)">{label}</text>
      ))}
    </svg>
  );
}

/** Donut with a centred total and a side legend. */
export function Donut({ segments, size = 150, thickness = 22, centerLabel = '', centerValue = '' }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
        {segments.map((segment) => {
          const length = (segment.value / total) * circumference;
          const circle = (
            <circle
              key={segment.label}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={thickness}
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
              strokeLinecap="butt"
            />
          );
          offset += length;
          return circle;
        })}
      </g>
      <text x={size / 2} y={size / 2 - 2} textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--ink)">{centerValue}</text>
      <text x={size / 2} y={size / 2 + 16} textAnchor="middle" fontSize="10" fill="var(--muted)">{centerLabel}</text>
    </svg>
  );
}

export function Sparkline({ values, color = 'var(--violet)', width = 96, height = 30 }) {
  const max = Math.max(1, ...values);
  const step = width / Math.max(1, values.length - 1);
  const d = values.map((value, index) => `${index === 0 ? 'M' : 'L'} ${index * step} ${height - (value / max) * (height - 4) - 2}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <path d={d} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
