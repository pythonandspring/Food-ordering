export default function BrandMark({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="brand__svg"
    >
      <rect
        x="1.5"
        y="1.5"
        width="29"
        height="29"
        rx="7"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <path
        d="M7.5 20.2c0-4.9 3.8-8.7 8.5-8.7s8.5 3.8 8.5 8.7H7.5Z"
        fill="currentColor"
      />
      <circle cx="16" cy="8.7" r="1.9" fill="var(--accent)" />
      <path
        d="M11.6 18.2c.8-2.3 2.5-3.7 4.4-4"
        stroke="var(--bg)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect x="6.5" y="21.9" width="19" height="2.2" rx="1.1" fill="var(--accent)" />
    </svg>
  );
}
