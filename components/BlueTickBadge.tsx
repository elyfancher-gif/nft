export default function BlueTickBadge({
  size = 15,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      title="Blue tick verified"
      aria-label="Blue tick verified"
      className={`inline-flex shrink-0 items-center justify-center text-[#1d9bf0] ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="drop-shadow-[0_1px_2px_rgba(29,155,240,0.35)]"
      >
        <path
          fill="currentColor"
          d="M12 2.2l2.2 2.1 3-.3 1.2 2.8 2.7 1.4-.7 2.9.7 2.9-2.7 1.4-1.2 2.8-3-.3L12 21.8l-2.2-2.1-3 .3-1.2-2.8-2.7-1.4.7-2.9-.7-2.9 2.7-1.4 1.2-2.8 3 .3L12 2.2z"
        />
        <path
          d="M8.4 12.1l2.5 2.5 4.8-5"
          fill="none"
          stroke="white"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
