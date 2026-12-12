import { ICON_PATHS, type AdminIconName, type IconNode } from "./icon-paths";

export type { AdminIconName };

/**
 * Optical stroke: thin strokes fade out at small sizes and look heavy at large
 * ones, so the pen gets a little bolder as the icon gets smaller.
 */
function opticalStroke(size: number): number {
  if (size <= 12) return 2.1;
  if (size <= 14) return 1.95;
  if (size <= 18) return 1.8;
  return 1.65;
}

function renderNode(node: IconNode, i: number) {
  if ("p" in node) return <path key={i} d={node.p} />;
  if ("c" in node) return <circle key={i} cx={node.c[0]} cy={node.c[1]} r={node.c[2]} />;
  const [x, y, width, height, rx] = node.r;
  return <rect key={i} x={x} y={y} width={width} height={height} rx={rx} />;
}

/** The CRM's in-house icon set. Decorative by default; give meaning with text, not icons alone. */
export function Icon({
  name,
  size = 16,
  className,
  strokeWidth,
}: {
  name: AdminIconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth ?? opticalStroke(size)}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name].map(renderNode)}
    </svg>
  );
}
