import { useId, type ReactElement, type SVGProps } from "react";
import {
  ICON_FILLED,
  ICON_PATHS,
  opticalStroke,
  type FilledIconName,
  type HouseIconName,
  type IconNode,
} from "./paths";

export type { HouseIconName };

type ShapeProps = SVGProps<SVGPathElement & SVGCircleElement & SVGRectElement>;

function shape(node: IconNode, key: string, props: ShapeProps): ReactElement {
  if ("p" in node) return <path key={key} d={node.p} {...props} />;
  if ("c" in node) return <circle key={key} cx={node.c[0]} cy={node.c[1]} r={node.c[2]} {...props} />;
  const [x, y, width, height, rx] = node.r;
  return <rect key={key} x={x} y={y} width={width} height={height} rx={rx} {...props} />;
}

function penProps(node: IconNode, stroke: number, color: string): ShapeProps {
  return {
    fill: "none",
    stroke: color,
    strokeWidth: node.w ?? stroke,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    strokeDasharray: "dash" in node ? node.dash : undefined,
  };
}

/** Ink for a drawn node. Knocks and holes are cut out of everything drawn before them. */
function inkProps(node: IconNode, stroke: number): ShapeProps {
  if (node.m === "fill") return { fill: "currentColor", stroke: "none" };
  return penProps(node, stroke, "currentColor");
}

/** Black in a mask erases. Masks don't inherit the svg's caps, so they are set here. */
function eraseProps(node: IconNode, stroke: number): ShapeProps {
  if (node.m === "hole") return { fill: "#000", stroke: "none" };
  return penProps(node, stroke, "#000");
}

function hasCut(nodes: readonly IconNode[]): boolean {
  return nodes.some((n) => n.m === "knock" || n.m === "hole");
}

function renderNodes(nodes: readonly IconNode[], stroke: number, idBase: string) {
  if (!hasCut(nodes)) return { defs: [], body: nodes.map((n, i) => shape(n, `n${i}`, inkProps(n, stroke))) };

  const defs: ReactElement[] = [];
  let body: ReactElement[] = [];
  nodes.forEach((node, i) => {
    if (node.m !== "knock" && node.m !== "hole") {
      body.push(shape(node, `n${i}`, inkProps(node, stroke)));
      return;
    }
    const id = `${idBase}-${i}`;
    defs.push(
      <mask key={id} id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
        <rect x="-2" y="-2" width="28" height="28" fill="#fff" />
        {shape(node, "cut", eraseProps(node, stroke))}
      </mask>,
    );
    body = [
      <g key={id} mask={`url(#${id})`}>
        {body}
      </g>,
    ];
  });
  return { defs, body };
}

function isFilledName(name: HouseIconName): name is HouseIconName & FilledIconName {
  return name in ICON_FILLED;
}

/**
 * One X Destiny's in-house icon set, shared by the CRM and the guest account area.
 * Decorative by default; give meaning with text, not icons alone.
 * `filled` switches to the solid variant for selected and active states, where one exists.
 */
export function HouseIcon({
  name,
  size = 16,
  className,
  strokeWidth,
  filled = false,
}: {
  name: HouseIconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  filled?: boolean;
}) {
  const idBase = `oxi${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const nodes: readonly IconNode[] =
    filled && isFilledName(name) ? ICON_FILLED[name] : ICON_PATHS[name];
  const { defs, body } = renderNodes(nodes, strokeWidth ?? opticalStroke(size), idBase);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {defs.length > 0 && <defs>{defs}</defs>}
      {body}
    </svg>
  );
}
