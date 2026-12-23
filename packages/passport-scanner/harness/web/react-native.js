import { createElement } from "react";
import { StyleSheet, Text as WebText, TextInput as WebInput, useWindowDimensions as webDimensions } from "../../node_modules/react-native-web/dist/index.js";

export * from "../../node_modules/react-native-web/dist/index.js";
/** The drawing library asks for this on phones only. */
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => ({}) };

/** Browsers don't have the phone's text size setting, so the test page plays its part: ?text=1.6 */
const SCALE = Number(new URLSearchParams(location.search).get("text") ?? 1);
const grown = (style, max) => {
  const s = StyleSheet.flatten(style) ?? {};
  const by = Math.min(SCALE, max ?? Infinity);
  return { ...s, fontSize: (s.fontSize ?? 14) * by, ...(s.lineHeight ? { lineHeight: s.lineHeight * by } : null) };
};
export const Text = ({ style, maxFontSizeMultiplier, ...rest }) => createElement(WebText, { ...rest, style: grown(style, maxFontSizeMultiplier) });
export const TextInput = ({ style, maxFontSizeMultiplier, ...rest }) => createElement(WebInput, { ...rest, style: grown(style, maxFontSizeMultiplier) });
export const useWindowDimensions = () => ({ ...webDimensions(), fontScale: SCALE });
