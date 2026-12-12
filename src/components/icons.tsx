import React from 'react';

type P = { size?: number; className?: string; strokeWidth?: number };
const base = (size = 18, className = '', strokeWidth = 1.8) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className,
});

export const IconPulse = ({ size = 24, className = '' }: P) => (
  <svg {...base(size, className, 2)}><path d="M2 12h4l2.5-6 4 12 2.5-6H22" /></svg>
);
export const IconGrid = ({ size, className }: P) => (
  <svg {...base(size, className)}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
);
export const IconUsers = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
);
export const IconCalendar = ({ size, className }: P) => (
  <svg {...base(size, className)}><rect x="3" y="4.5" width="18" height="16.5" rx="2.5" /><path d="M8 2.5v4M16 2.5v4M3 10h18" /></svg>
);
export const IconStethoscope = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M5 3v6a4 4 0 0 0 8 0V3" /><path d="M3 3h4M11 3h4" /><path d="M9 13v3a5 5 0 0 0 10 0v-2" /><circle cx="19" cy="11" r="2.2" /></svg>
);
export const IconNote = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M5 3.5h9l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20V5A1.5 1.5 0 0 1 5.5 3.5Z" /><path d="M14 3.5V9h5M8 13h8M8 17h5" /></svg>
);
export const IconReceipt = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h3" /></svg>
);
export const IconChart = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M3 20h18" /><rect x="5" y="11" width="3.5" height="6" rx="1" /><rect x="10.5" y="6" width="3.5" height="11" rx="1" /><rect x="16" y="9" width="3.5" height="8" rx="1" /></svg>
);
export const IconSettings = ({ size, className }: P) => (
  <svg {...base(size, className)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.56V21a2 2 0 1 1-4 0v-.11a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06A2 2 0 1 1 3.17 16.9l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1H2a2 2 0 1 1 0-4h.11A1.7 1.7 0 0 0 3.67 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06A2 2 0 1 1 6.1 4.14l.06.06a1.7 1.7 0 0 0 1.87.34H8.1a1.7 1.7 0 0 0 1-1.56V3a2 2 0 1 1 4 0v.11a1.7 1.7 0 0 0 1 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1H21a2 2 0 1 1 0 4h-.11a1.7 1.7 0 0 0-1.56 1Z" /></svg>
);
export const IconPlus = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconSearch = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
);
export const IconChevronLeft = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><path d="m15 6-6 6 6 6" /></svg>
);
export const IconChevronRight = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><path d="m9 6 6 6-6 6" /></svg>
);
export const IconChevronDown = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><path d="m6 9 6 6 6-6" /></svg>
);
export const IconCheck = ({ size, className }: P) => (
  <svg {...base(size, className, 2.2)}><path d="m4 12.5 5 5L20 6.5" /></svg>
);
export const IconX = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconPrint = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 17h12v4H6z" /></svg>
);
export const IconDownload = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M12 3v12M7 11l5 5 5-5" /><path d="M4 20h16" /></svg>
);
export const IconUpload = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M12 16V4M7 8l5-5 5 5" /><path d="M4 20h16" /></svg>
);
export const IconEdit = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M4 20h4l11-11a2.8 2.8 0 0 0-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></svg>
);
export const IconTrash = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /><path d="M10 11v5M14 11v5" /></svg>
);
export const IconClock = ({ size, className }: P) => (
  <svg {...base(size, className)}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
);
export const IconPhone = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2Z" /></svg>
);
export const IconAlert = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 9v5M12 17.2v.1" /></svg>
);
export const IconArrow = ({ size, className }: P) => (
  <svg {...base(size, className, 2)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
export const IconWallet = ({ size, className }: P) => (
  <svg {...base(size, className)}><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 14.5h2" /><path d="M6 6V5a2 2 0 0 1 2.4-1.9l9 1.8" /></svg>
);
export const IconBuilding = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16" /><path d="M15 9h3a2 2 0 0 1 2 2v10M2 21h20M8 7h3M8 11h3M8 15h3" /></svg>
);
export const IconUser = ({ size, className }: P) => (
  <svg {...base(size, className)}><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>
);
export const IconCheckCircle = ({ size, className }: P) => (
  <svg {...base(size, className)}><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>
);
export const IconDoor = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M4 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17" /><path d="M2 21h20M13 12h.1" /></svg>
);
export const IconFilter = ({ size, className }: P) => (
  <svg {...base(size, className)}><path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" /></svg>
);
