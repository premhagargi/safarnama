import { requireNativeModule, requireNativeView } from "expo";
import type { ComponentType, Ref } from "react";
import type { ViewProps } from "react-native";
import type { Frame } from "./core";

export type Permission = { granted: boolean; canAskAgain: boolean };
export type Photo = { uri: string; width: number; height: number };
export type Taken = Photo & { frame: Frame };
export type LensInfo = { fieldOfView: number; nearest: number; maxZoom: number; hasTorch: boolean };
export type CameraFault = "no-camera" | "camera-unavailable";

export type CameraHandle = { takePhotoAsync(): Promise<Taken> };
export type CameraProps = ViewProps & {
  ref?: Ref<CameraHandle>;
  active: boolean;
  turn: number;
  torch: boolean;
  zoom: number;
  onFrame(e: { nativeEvent: Frame }): void;
  onReady(e: { nativeEvent: LensInfo }): void;
  onFault(e: { nativeEvent: { code: CameraFault } }): void;
};

type Scanner = {
  getPermissionAsync(): Promise<Permission>;
  requestPermissionAsync(): Promise<Permission>;
  /** Cuts the page out of a scan photo, straightens it, and deletes the full photo. Corners are shares of the picture. */
  cutPhotoAsync(uri: string, corners: number[], longest: number, quality: number): Promise<Photo & { bytes: number }>;
  discardAsync(uri: string): Promise<boolean>;
  discardAllAsync(): Promise<void>;
};

export const scanner = requireNativeModule<Scanner>("PassportScanner");
export const PassportCamera = requireNativeView("PassportScanner") as ComponentType<CameraProps>;
