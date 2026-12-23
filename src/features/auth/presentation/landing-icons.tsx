const paths = [
  ["M4 7h16v14H4z M8 7V5a4 4 0 0 1 8 0v2", "m9 14 2 2 4-4"],
  ["M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z", "M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0"],
  ["M3 5h18v16H3z M7 3v4m10-4v4M3 10h18", "m9 15 2 2 4-4"],
  ["M3 4h18v14H9l-6 4Z", "m12 7 1.3 2.6 2.8.4-2 2 .5 2.8-2.6-1.3-2.6 1.3.5-2.8-2-2 2.8-.4Z"],
  ["M2 5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6Z", "m9 15 6-6m-6 0h.1m5.9 6h.1"],
  ["M3 7V5l14-3v5M3 7h18v14H3Z", "M21 11h-5a3 3 0 0 0 0 6h5"],
];

export function ToolIcon({ index }: { index: number }) {
  const [outline, detail] = paths[index];
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={outline} />
      <path d={detail} stroke="var(--partner-orange)" />
    </svg>
  );
}

export function CoverageMapIcon() {
  return (
    <svg viewBox="0 0 180 100" fill="none" aria-hidden="true">
      <path stroke="var(--color-border)" strokeWidth="3"
        d="M9 0l34 100M35 0l35 100M0 43l96-34M0 70l109-39M123 0l-21 100M150 0l-22 100M178 0l-22 100M110 23l70 15M108 55l72 15M106 82l74 15" />
      <path stroke="var(--color-border-strong)" strokeWidth="6"
        d="M-5 97L81 64Q100 56 108 35L121-5M58-6l20 59q5 16 26 19l79 18" />
      <circle cx="90" cy="50" r="42" stroke="var(--partner-orange)" strokeWidth="2" />
      <path fill="var(--partner-orange)" d="M90 55S76 41 76 32a14 14 0 0 1 28 0c0 9-14 23-14 23Z" />
      <circle cx="90" cy="32" r="5" fill="var(--color-bg)" />
    </svg>
  );
}
