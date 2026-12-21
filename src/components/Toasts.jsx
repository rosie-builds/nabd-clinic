import React from 'react';

export default function Toasts({ items }) {
  if (!items.length) return null;
  return (
    <div className="toast-wrap">
      {items.map((item) => (
        <div className="toast" key={item.id} style={item.kind === 'error' ? { background: '#dc2626', color: '#fff' } : undefined}>
          {item.text}
        </div>
      ))}
    </div>
  );
}
