/** An animated tick shown when a booking succeeds. Decoration only. */
export function SuccessCheck() {
  return (
    <span className="success-check" aria-hidden>
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
