const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
// The admin app reuses the CRM's menu and icons from ../../src, so a page added to the CRM menu
// shows up in the app too. Only files with no web or server imports may be used that way.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, "../../src")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = config;
