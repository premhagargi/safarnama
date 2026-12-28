/** What the page and its reading worker say to each other. */
import type { TextLine } from "@passport/core/types";
import type { Box } from "./pixels";
import type { Effort } from "./reader";

export type Ask = { id: number; data: ArrayBuffer; width: number; height: number; effort: Effort; known: Box[] };
export type Answer =
  | { kind: "loading"; share: number }
  | { kind: "ready" }
  | { kind: "broken"; why: "download" | "browser" }
  | { kind: "lines"; id: number; lines: TextLine[] }
  | { kind: "failed"; id: number };
