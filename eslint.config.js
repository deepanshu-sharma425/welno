// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Browsers have it, but Hermes, which runs the app on phones, doesn't.
    files: ['src/**'],
    rules: { 'no-restricted-properties': ['error', { property: 'toSorted', message: 'Use [...list].sort() instead.' }] },
  },
  {
    ignores: ['dist/*'],
  },
]);
