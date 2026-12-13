/** A film frame with the tally light lit. Inherits text colour, so it works on the black nav and on white. */
export function Logo({ withName = true, className = 'text-fg' }: { withName?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="1.5" y="4.5" width="23" height="17" rx="3.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M6 4.5v17M20 4.5v17" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2.5" />
        <circle cx="13" cy="13" r="3.2" fill="#00A0F5" />
      </svg>
      {withName && <span className="text-[15px] font-semibold tracking-tight">EditEvo</span>}
    </span>
  )
}
