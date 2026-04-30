/** Bangladesh national flag (5:3, dark green field with red sun shifted slightly left). */
export function BangladeshFlag({
  width = 40,
  height = 24,
  className,
}: {
  width?: number;
  height?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 60"
      width={width}
      height={height}
      role="img"
      aria-label="Flag of Bangladesh"
      className={className}
    >
      <rect width="100" height="60" fill="#006A4E" />
      <circle cx="45" cy="30" r="18" fill="#F42A41" />
    </svg>
  );
}
