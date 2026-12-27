// Expo's Android code comes inside its npm packages. Gradle would still ask online repositories for each of those first, and the
// whole build fails when one of them answers "too many requests" instead of "not found".
const { withProjectBuildGradle } = require('expo/config-plugins');

const RULE = `
allprojects {
  repositories.withType(MavenArtifactRepository).configureEach { repository ->
    if (repository.url.scheme != 'file') repository.content {
      excludeGroupByRegex('expo\\\\.modules.*')
      excludeGroupByRegex('host\\\\.exp\\\\..*')
    }
  }
}
`;

module.exports = (config) => withProjectBuildGradle(config, (c) => {
  if (!c.modResults.contents.includes(RULE)) c.modResults.contents += RULE;
  return c;
});
