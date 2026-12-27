// Adds the home screen widget to the Android app only. The package's own plugin would also add a second program to the iPhone app,
// which needs its own signing.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');
const withAndroidWidgets = require('expo-widgets/plugin/build/android/withAndroidWidgets').default;

/** Milliseconds between redraws while the app is closed, so that a new day shows. Android allows no less than half an hour. */
const REDRAW = 2 * 60 * 60 * 1000;

module.exports = (config, props) => {
  // Mods run last to first, so this one sees the files the next one writes.
  const later = withDangerousMod(config, ['android', (c) => {
    const folder = path.join(c.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    for (const name of fs.readdirSync(folder)) {
      const file = path.join(folder, name);
      const xml = fs.readFileSync(file, 'utf8');
      if (xml.includes('<appwidget-provider')) fs.writeFileSync(file, xml.replace('updatePeriodMillis="0"', `updatePeriodMillis="${REDRAW}"`));
    }
    return c;
  }]);
  return withAndroidWidgets(later, props);
};
