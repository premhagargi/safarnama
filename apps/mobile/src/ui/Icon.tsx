/**
 * The house icons, drawn from the site's own set (src/components/ui/house-icons/paths.ts),
 * so an icon changed there changes here. No icon library.
 */
import { memo, useId, type ReactElement } from "react";
import Svg, { Circle, Defs, G, Mask, Path, Rect } from "react-native-svg";
import { ICON_FILLED, ICON_PATHS, opticalStroke, type FilledIconName, type HouseIconName, type IconNode } from "@/components/ui/house-icons/paths";
import { color as palette } from "~/theme/tokens";

export type IconName = HouseIconName;

type Pen = { fill: string; stroke: string; strokeWidth?: number; strokeLinecap?: "round"; strokeLinejoin?: "round"; strokeDasharray?: string };

function pen(node: IconNode, stroke: number, ink: string): Pen {
  return { fill: "none", stroke: ink, strokeWidth: node.w ?? stroke, strokeLinecap: "round", strokeLinejoin: "round", strokeDasharray: "dash" in node ? node.dash : undefined };
}

function shape(node: IconNode, key: string, props: Pen): ReactElement {
  if ("p" in node) return <Path key={key} d={node.p} {...props} />;
  if ("c" in node) return <Circle key={key} cx={node.c[0]} cy={node.c[1]} r={node.c[2]} {...props} />;
  const [x, y, width, height, rx] = node.r;
  return <Rect key={key} x={x} y={y} width={width} height={height} rx={rx} {...props} />;
}

const cuts = (n: IconNode) => n.m === "knock" || n.m === "hole";

/** Knocks and holes are cut out of everything drawn before them, with a mask. */
function draw(nodes: readonly IconNode[], stroke: number, ink: string, id: string) {
  const defs: ReactElement[] = [];
  let body: ReactElement[] = [];
  nodes.forEach((node, i) => {
    if (!cuts(node)) {
      body.push(shape(node, `n${i}`, node.m === "fill" ? { fill: ink, stroke: "none" } : pen(node, stroke, ink)));
      return;
    }
    const mask = `${id}${i}`;
    defs.push(
      <Mask key={mask} id={mask} maskUnits="userSpaceOnUse" x={-2} y={-2} width={28} height={28}>
        <Rect x={-2} y={-2} width={28} height={28} fill="#fff" />
        {shape(node, "cut", node.m === "hole" ? { fill: "#000", stroke: "none" } : pen(node, stroke, "#000"))}
      </Mask>
    );
    body = [
      <G key={mask} mask={`url(#${mask})`}>
        {body}
      </G>,
    ];
  });
  return { defs, body };
}

const hasFilled = (name: IconName): name is IconName & FilledIconName => name in ICON_FILLED;

/** Decorative by default: the words beside it, or the button's label, carry the meaning. */
export const Icon = memo(function Icon({ name, size = 22, color = palette.ink, filled = false, stroke }: { name: IconName; size?: number; color?: string; filled?: boolean; stroke?: number }) {
  const id = `i${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const nodes: readonly IconNode[] = filled && hasFilled(name) ? ICON_FILLED[name] : ICON_PATHS[name];
  const { defs, body } = draw(nodes, stroke ?? opticalStroke(size), color, id);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {defs.length > 0 ? <Defs>{defs}</Defs> : null}
      {body}
    </Svg>
  );
});
