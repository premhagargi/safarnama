import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const { expo } = JSON.parse(readFileSync("app.json", "utf8")) as { expo: { plugins: (string | [string, Record<string, unknown>])[]; android: { blockedPermissions: string[] } } };
const name = (p: (typeof expo.plugins)[number]) => (typeof p === "string" ? p : p[0]);

describe("what the phone is asked for", () => {
  it("keeps the camera, which the passport scanner needs", () => {
    const picker = expo.plugins.find((p) => name(p) === "expo-image-picker") as [string, Record<string, unknown>];
    // `false` here doesn't mean "no words", it takes the camera away from the whole app on Android.
    expect(picker[1]).not.toHaveProperty("cameraPermission");
    expect(expo.android.blockedPermissions).not.toContain("android.permission.CAMERA");
  });
  it("asks for the camera in the scanner's words, so the scanner's plugin comes after the photo picker", () => {
    const order = expo.plugins.map(name);
    expect(order.indexOf("@onexdestiny/passport-scanner")).toBeGreaterThan(order.indexOf("expo-image-picker"));
  });
  it("never asks for the microphone", () => expect(expo.android.blockedPermissions).toContain("android.permission.RECORD_AUDIO"));
});
