/** A film frame with the tally light lit. */
export function Logo({ withName = true }: { withName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="1.5" y="4.5" width="23" height="17" rx="3.5" fill="none" stroke="#E7EAF2" strokeWidth="2" />
        <path d="M6 4.5v17M20 4.5v17" stroke="#E7EAF2" strokeWidth="1.5" strokeDasharray="2 2.5" />
        <circle cx="13" cy="13" r="3.2" fill="#FFB547" />
      </svg>
      {withName && <span className="text-[15px] font-semibold tracking-tight text-fg">EditEvo</span>}
    </span>
  )
}
