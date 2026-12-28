/**
 * The fingerprint says which installed apps can take an update: those built from the same native code.
 * @type {import('expo/fingerprint').Config}
 */
module.exports = {
  // Expo takes up to 1,000 files in an update, so app.json leaves the exercise pictures out: the installed app has them.
  // Changing one therefore calls for a new app file.
  extraSources: [{ type: 'dir', filePath: 'assets/exercises', reasons: ['only in the app file'] }],
  // These don't end up in the app, so changing them doesn't.
  sourceSkips: [
    'ExpoConfigVersions', 'ExpoConfigRuntimeVersionIfString', 'EasJson', 'Easignore', 'AutolinkingConfigPaths', // Skipped by default too.
    'PackageJsonScriptsAll', 'GitIgnore',
  ],
};
