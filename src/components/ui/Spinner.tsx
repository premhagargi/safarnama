import React from "react";

export function Spinner({
  size = 18,
  className = "",
  ...props
}: React.SVGProps<SVGSVGElement> & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`animate-spin ${className}`}
      aria-hidden="true"
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="2.5"
        className="opacity-20"
      />
      <path
        d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
        fill="currentColor"
        className="opacity-90"
      />
    </svg>
  );
}
