import React from 'react';

const S = ({ children, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

export const Icon = {
  dashboard: (p) => <S {...p}><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></S>,
  patients: (p) => <S {...p}><circle cx="9" cy="8" r="3.4" /><path d="M2.5 20c.6-3.4 3.3-5.4 6.5-5.4s5.9 2 6.5 5.4" /><path d="M17 5.2a3 3 0 0 1 0 5.6M18.5 14.6c2 .7 3.3 2.4 3.6 4.9" /></S>,
  calendar: (p) => <S {...p}><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></S>,
  invoice: (p) => <S {...p}><path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1Z" /><path d="M9 8h6M9 12h4" /></S>,
  stock: (p) => <S {...p}><path d="M4 8h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" /><path d="M4 8V6a2 2 0 0 1 2-2h9l3 4" /><path d="M9 13h6" /></S>,
  doctors: (p) => <S {...p}><circle cx="12" cy="8" r="3.4" /><path d="M4.5 20c.7-3.6 3.8-5.6 7.5-5.6s6.8 2 7.5 5.6" /></S>,
  reports: (p) => <S {...p}><path d="M3 17l4-5 3 3 4-6 3 4 4-5" /></S>,
  settings: (p) => <S {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4Z" /></S>,
  key: (p) => <S {...p}><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 4l3 3M14 7l3 3" /></S>,
  info: (p) => <S {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></S>,
  bell: (p) => <S {...p}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></S>,
  plus: (p) => <S {...p}><path d="M12 5v14M5 12h14" /></S>,
  download: (p) => <S {...p}><path d="M12 3v12M7 11l5 5 5-5M4 21h16" /></S>,
  search: (p) => <S {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></S>,
  moon: (p) => <S {...p}><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></S>,
  sun: (p) => <S {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></S>,
  pulse: (p) => <S {...p}><path d="M2 12h4l2-5 3 10 2.5-7 2 4h6" /></S>,
  print: (p) => <S {...p}><path d="M6 9V3h12v6M6 18H4v-6h16v6h-2" /><rect x="6" y="14" width="12" height="7" rx="1" /></S>,
};
