const { withMainActivity } = require('expo/config-plugins');

// react-native-health-connect registers both privacy actions on MainActivity.
// Convert them to our public route before React Native handles a launch or a new intent.
module.exports = (config) => withMainActivity(config, (mod) => {
  const activity = mod.modResults;
  if (activity.contents.includes('fun routeHealthPrivacy(')) return mod;
  const create = 'override fun onCreate(savedInstanceState: Bundle?) {';
  if (activity.language !== 'kt' || !activity.contents.includes(create) || activity.contents.includes('override fun onNewIntent(')) {
    throw new Error('Review Health Connect privacy routing for the new MainActivity template.');
  }
  activity.contents = activity.contents.replace(create, `private fun routeHealthPrivacy(request: android.content.Intent) {
    when (request.action) {
      "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE",
      "android.intent.action.VIEW_PERMISSION_USAGE" -> {
        request.action = android.content.Intent.ACTION_VIEW
        request.data = android.net.Uri.parse("fitnessapp:///privacy")
      }
    }
  }

  override fun onNewIntent(intent: android.content.Intent) {
    routeHealthPrivacy(intent)
    super.onNewIntent(intent)
  }

  ${create}
    routeHealthPrivacy(intent)`);
  return mod;
});
