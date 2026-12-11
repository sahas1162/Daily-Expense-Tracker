import React, { useId } from 'react';

export default function BrandLogo({ size = 28 }) {
  const clipId = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="2.5" y="2.5" width="24.5" height="26.5" rx="5.5" />
        </clipPath>
      </defs>
      <rect x="2.5" y="2.5" width="24.5" height="26.5" rx="5.5" fill="#f7f5eb" />
      <rect
        x="2.5"
        y="2.5"
        width="4.2"
        height="26.5"
        fill="#85a188"
        clipPath={`url(#${clipId})`}
      />
      <rect
        x="2.5"
        y="2.5"
        width="24.5"
        height="26.5"
        rx="5.5"
        stroke="#294a38"
        strokeWidth="2"
      />
      <circle cx="10.2" cy="9.2" r="1.2" fill="#85a188" />
      <line x1="13.2" y1="9.2" x2="19.5" y2="9.2" stroke="#85a188" strokeWidth="2" strokeLinecap="round" />
      <line x1="21.8" y1="9.2" x2="23.8" y2="9.2" stroke="#85a188" strokeWidth="2" strokeLinecap="round" />
      <circle cx="10.2" cy="14.5" r="1.2" fill="#85a188" />
      <line x1="13.2" y1="14.5" x2="18.2" y2="14.5" stroke="#85a188" strokeWidth="2" strokeLinecap="round" />
      <line x1="21.8" y1="14.5" x2="23.8" y2="14.5" stroke="#85a188" strokeWidth="2" strokeLinecap="round" />
      <circle cx="10.2" cy="19.8" r="1.2" fill="#85a188" />
      <line x1="13.2" y1="19.8" x2="17" y2="19.8" stroke="#85a188" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M18.2 29.5c-1.8-4.2.4-8.8 5.6-10.4 3-.9 5.4-.5 5.9-.3.3.5.7 3-.3 6-1.5 4.8-5.9 6.6-11.2 4.7Z"
        fill="#85a188"
      />
      <path
        d="m21.3 24.7 1.8 1.8 3.6-3.7"
        stroke="#f7f5eb"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
