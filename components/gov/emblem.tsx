/**
 * Stylised national emblem placeholder. In production replace `src` with the
 * official emblem asset from the Press Information Department.
 */
export function GovEmblem({ size = 48 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="Government of Bangladesh emblem"
    >
      <circle cx="50" cy="50" r="48" fill="#006A4E" />
      <circle cx="50" cy="50" r="44" fill="#fff" />
      <circle cx="50" cy="50" r="40" fill="#006A4E" />
      {/* water-lily centre */}
      <g transform="translate(50 50)">
        <ellipse cx="0" cy="-3" rx="6" ry="14" fill="#fff" />
        <ellipse cx="0" cy="-3" rx="6" ry="14" fill="#fff" transform="rotate(60)" />
        <ellipse cx="0" cy="-3" rx="6" ry="14" fill="#fff" transform="rotate(120)" />
        <circle cx="0" cy="0" r="4" fill="#F42A41" />
      </g>
      {/* rice stalks */}
      <g stroke="#fff" strokeWidth="1.5">
        <path d="M14 60 Q24 78 50 86 Q76 78 86 60" fill="none" />
        <path d="M22 64 l-2 -4 M28 70 l-2 -4 M36 75 l-2 -4 M50 80 l0 -4 M64 75 l2 -4 M72 70 l2 -4 M78 64 l2 -4" />
      </g>
    </svg>
  );
}
