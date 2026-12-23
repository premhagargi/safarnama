const { withInfoPlist, withAndroidManifest, AndroidConfig } = require("expo/config-plugins");

/** Shown by iPhone when it asks for the camera. It says what happens to the picture, which is what people worry about. */
const REASON = "One X Destiny uses the camera to read your passport, so you don't have to type it. The reading happens on this phone.";

const withPassportScanner = (config, { cameraPermission = REASON } = {}) => {
  config = withInfoPlist(config, (c) => {
    c.modResults.NSCameraUsageDescription = c.modResults.NSCameraUsageDescription ?? cameraPermission;
    return c;
  });
  return withAndroidManifest(config, (c) => {
    AndroidConfig.Permissions.ensurePermissions(c.modResults, ["android.permission.CAMERA"]);
    return c;
  });
};

module.exports = withPassportScanner;
