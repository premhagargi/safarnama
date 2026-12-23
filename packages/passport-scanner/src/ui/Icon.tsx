import Svg, { Circle, Path } from "react-native-svg";

const PATHS = {
  close: "M6 6l12 12M18 6L6 18",
  back: "M19 12H5M11 6l-6 6 6 6",
  light: "M13 3L5 14h6l-1 7 8-11h-6z",
  check: "M5 12.500l4.500 4.500L19 7.500",
  edit: "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM14 6.500l3.500 3.500",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17",
  again: "M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4",
  go: "M9 5l7 7-7 7",
  left: "M19 12H5M11 6l-6 6 6 6",
  right: "M5 12h14M13 6l6 6-6 6",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  shutter: "M4 8h3.500L9 6h6l1.500 2H20v11H4z",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color, weight = 1.9 }: { name: IconName; size?: number; color: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={PATHS[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
      {name === "shutter" && <Circle cx={12} cy={13} r={3.200} stroke={color} strokeWidth={weight} />}
      {name === "image" && <Circle cx={9} cy={9} r={1.300} fill={color} />}
    </Svg>
  );
}
