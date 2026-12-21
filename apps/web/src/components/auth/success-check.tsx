export function SuccessCheck() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mb-1 size-14"
    >
      <circle cx="12" cy="12" r="10" pathLength="1" className="success-check-circle stroke-border" />
      <path d="M7.5 12.5l3 3 6-6.5" pathLength="1" className="success-check-mark stroke-foreground" />
    </svg>
  );
}
