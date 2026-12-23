/** The scanner, on phones whose build has its camera part. Nothing on the web or in a build without it. */
import { requireOptionalNativeModule } from "expo";
import type { ComponentType } from "react";
import type { PassportFlowProps } from "@onexdestiny/passport-scanner";
import { color, face } from "~/theme/tokens";

export const Scanner: ComponentType<PassportFlowProps> | null = requireOptionalNativeModule("PassportScanner")
  ? // The package asks for its camera part as it loads, so it is only loaded where that exists.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require("@onexdestiny/passport-scanner") as typeof import("@onexdestiny/passport-scanner")).PassportFlow
  : null;

export const scannerTheme: PassportFlowProps["theme"] = {
  calm: color.surface,
  calmButton: color.sunk,
  help: color.rose,
  done: color.sage,
  surface: color.surface,
  line: color.line,
  text: color.ink,
  textSoft: color.inkSoft,
  action: color.action,
  onAction: color.onAction,
  onCamera: color.cream,
  font: { regular: { fontFamily: face.regular }, medium: { fontFamily: face.semibold }, bold: { fontFamily: face.bold } },
};
