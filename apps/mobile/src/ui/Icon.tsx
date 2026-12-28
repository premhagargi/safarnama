/**
 * The house icons, drawn from the site's own set (src/components/ui/house-icons/paths.ts),
 * so an icon changed there changes here. No icon library.
 */
import { memo, useId, type ReactElement } from "react";
import Svg, { Circle, Defs, G, Mask, Path, Rect } from "react-native-svg";
import { ICON_FILLED, ICON_PATHS, opticalStroke, type FilledIconName, type HouseIconName, type IconNode } from "@/components/ui/house-icons/paths";
import { color as palette } from "~/theme/tokens";

/** Drawn for the app with the same pen and grid, for places the site has no icon for. */
const APP_PATHS = {
  bag: [{ p: "M6.3 8h11.4a1 1 0 0 1 1 1.1l-.8 9.6a2 2 0 0 1-2 1.8H8.1a2 2 0 0 1-2-1.8l-.8-9.6a1 1 0 0 1 1-1.1Z" }, { p: "M9 10.5V6.6a3 3 0 0 1 6 0v3.9" }],
  book: [{ p: "M12 6.6C10 5.2 7.4 4.6 4 4.6v12.8c3.4 0 6 .6 8 2 2-1.4 4.6-2 8-2V4.6c-3.4 0-6 .6-8 2Z" }, { p: "M12 6.6v12.8" }],
  bed: [{ p: "M3.5 19V6" }, { p: "M3.5 16h17v3" }, { p: "M20.5 16v-2.6a3.2 3.2 0 0 0-3.2-3.2H11.5V16" }, { c: [7.5, 12, 1.8] }],
  filters: [{ p: "M4 8h7.5" }, { p: "M16.5 8H20" }, { p: "M4 16h3.5" }, { p: "M12.5 16H20" }, { c: [14, 8, 2.5] }, { c: [10, 16, 2.5] }],
  arrowUpRight: [{ p: "M7.5 16.5 16.5 7.5" }, { p: "M9 7.5h7.5V15" }],
} satisfies Record<string, readonly IconNode[]>;

export type IconName = HouseIconName | keyof typeof APP_PATHS;
const isApp = (name: IconName): name is keyof typeof APP_PATHS => name in APP_PATHS;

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
  const nodes: readonly IconNode[] = filled && hasFilled(name) ? ICON_FILLED[name] : isApp(name) ? APP_PATHS[name] : ICON_PATHS[name];
  const { defs, body } = draw(nodes, stroke ?? opticalStroke(size), color, id);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {defs.length > 0 ? <Defs>{defs}</Defs> : null}
      {body}
    </Svg>
  );
});
