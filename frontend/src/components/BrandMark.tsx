/**
 * Geometric 4-node QuadCode Brand Mark (zero hardcoded hex — reads CSS variables).
 * Symbolizes four peers and connected DSA patterns.
 */
export default function BrandMark({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M8 8H20V20H8V8Z"
        stroke="rgb(var(--accent-primary))"
        strokeWidth="1.75"
        strokeLinejoin="round"
        strokeOpacity="0.65"
      />
      <path
        d="M14 14L20 20"
        stroke="rgb(var(--accent-achievement))"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="8" cy="8" r="2.8" fill="rgb(var(--accent-primary))" />
      <circle cx="20" cy="8" r="2.6" fill="rgb(var(--text-primary))" fillOpacity="0.88" />
      <circle cx="8" cy="20" r="2.6" fill="rgb(var(--text-primary))" fillOpacity="0.88" />
      <circle cx="20" cy="20" r="3.1" fill="rgb(var(--accent-achievement))" />
    </svg>
  );
}
