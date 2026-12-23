const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const scanner = path.resolve(__dirname, "..");
config.watchFolders = [scanner];
// The scanner's own node_modules are for its tests. Everything it needs here comes from this app, once.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
const own = path.join(scanner, "node_modules").replace(/[/\\]/g, "[/\\\\]");
config.resolver.blockList = [new RegExp(`^${own}[/\\\\].*`)];

module.exports = config;
