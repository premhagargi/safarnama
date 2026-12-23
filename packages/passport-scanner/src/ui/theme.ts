import type { TextStyle } from "react-native";

/** Colours by the job they do. The app can hand in its own. */
export type ScannerTheme = {
  calm: string;
  calmButton: string;
  help: string;
  helpButton: string;
  done: string;
  doneButton: string;
  surface: string;
  line: string;
  text: string;
  textSoft: string;
  action: string;
  onAction: string;
  camera: string;
  onCamera: string;
  cameraButton: string;
  frame: string;
  frameHelp: string;
  frameDone: string;
  font: { regular: TextStyle; medium: TextStyle; bold: TextStyle };
};

export const defaultTheme: ScannerTheme = {
  calm: "#fffdf9",
  calmButton: "#f6ecdf",
  help: "#f7c9d1",
  helpButton: "#fbdfe4",
  done: "#cfe3d2",
  doneButton: "#e3efe4",
  surface: "#fffdf9",
  line: "#eadfce",
  text: "#27262d",
  textSoft: "#4a4851",
  action: "#c42746",
  onAction: "#ffffff",
  camera: "#1d1b20",
  onCamera: "#fff6ea",
  cameraButton: "#3a373f",
  frame: "#fffdf9",
  frameHelp: "#f3b94a",
  frameDone: "#9ed0ad",
  font: { regular: { fontWeight: "400" }, medium: { fontWeight: "600" }, bold: { fontWeight: "700" } },
};
