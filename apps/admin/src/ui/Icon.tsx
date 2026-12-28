import { useId, type ReactElement } from "react";
import Svg, { Circle, Defs, G, Mask, Path, Rect } from "react-native-svg";
import {
  ICON_FILLED,
  ICON_PATHS,
  opticalStroke,
  type FilledIconName,
  type HouseIconName,
  type IconNode,
} from "@/components/ui/house-icons/paths";

export type IconName = HouseIconName;

type Paint = { fill: string; stroke: string; strokeWidth?: number; strokeDasharray?: string };

function shape(node: IconNode, key: string, paint: Paint): ReactElement {
  const common = { ...paint, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if ("p" in node) return <Path key={key} d={node.p} {...common} />;
  if ("c" in node) return <Circle key={key} cx={node.c[0]} cy={node.c[1]} r={node.c[2]} {...common} />;
  const [x, y, width, height, rx] = node.r;
  return <Rect key={key} x={x} y={y} width={width} height={height} rx={rx} {...common} />;
}

function pen(node: IconNode, stroke: number, color: string): Paint {
  return { fill: "none", stroke: color, strokeWidth: node.w ?? stroke, strokeDasharray: "dash" in node ? node.dash : undefined };
}

/** The CRM's own icon set (the same shapes as on the site), drawn natively. */
export function Icon({ name, size = 22, color, filled = false }: { name: IconName; size?: number; color: string; filled?: boolean }) {
  const idBase = `oxi${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const nodes: readonly IconNode[] = filled && name in ICON_FILLED ? ICON_FILLED[name as FilledIconName] : ICON_PATHS[name];
  const stroke = opticalStroke(size);
  const defs: ReactElement[] = [];
  let body: ReactElement[] = [];
  nodes.forEach((node, i) => {
    if (node.m !== "knock" && node.m !== "hole") {
      body.push(shape(node, `n${i}`, node.m === "fill" ? { fill: color, stroke: "none" } : pen(node, stroke, color)));
      return;
    }
    const id = `${idBase}-${i}`;
    const erase: Paint = node.m === "hole" ? { fill: "#000", stroke: "none" } : pen(node, stroke, "#000");
    defs.push(
      <Mask key={id} id={id} maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28">
        <Rect x="-2" y="-2" width="28" height="28" fill="#fff" />
        {shape(node, "cut", erase)}
      </Mask>
    );
    body = [
      <G key={id} mask={`url(#${id})`}>
        {body}
      </G>,
    ];
  });
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" pointerEvents="none">
      {defs.length > 0 && <Defs>{defs}</Defs>}
      {body}
    </Svg>
  );
}
