const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
// The app reuses the site's own rules (refunds, leave days, icons) from ../../src,
// so a rule changed there changes in both. Only files with no web or server
// imports may be used that way: see "Shared with the site" in README.md.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, "../../src")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = config;
