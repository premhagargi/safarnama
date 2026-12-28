/* global __dirname */
const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expo,
  { ignores: ["dist/**", "android/**", "ios/**", ".expo/**"] },
  { settings: { "import/resolver": { typescript: { project: __dirname } } } },
]);
