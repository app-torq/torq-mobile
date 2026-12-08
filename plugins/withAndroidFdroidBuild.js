const { withAppBuildGradle } = require('@expo/config-plugins');

const DEPENDENCIES_INFO_MARKER = '// torq-mobile F-Droid dependenciesInfo';

const DEPENDENCIES_INFO_BLOCK = `    ${DEPENDENCIES_INFO_MARKER}
    dependenciesInfo {
        includeInApk = false
        includeInBundle = false
    }`;

/**
 * Configures android/app/build.gradle for F-Droid & reproducible release builds:
 * 1. Disables Google's encrypted dependency metadata block (dependenciesInfo),
 *    which F-Droid rejects because it embeds a Google-key-encrypted signing block.
 * 2. Removes the default debug signingConfig from the release buildType so
 *    assembleRelease produces a clean app-release-unsigned.apk for F-Droid or
 *    our external apksigner step.
 */
function patchAppBuildGradle(contents) {
  let next = contents;

  if (!next.includes(DEPENDENCIES_INFO_MARKER)) {
    const androidBlockMatch = next.match(/android\s*\{/);
    if (androidBlockMatch && typeof androidBlockMatch.index === 'number') {
      const insertAt = androidBlockMatch.index + androidBlockMatch[0].length;
      next = `${next.slice(0, insertAt)}\n${DEPENDENCIES_INFO_BLOCK}\n${next.slice(insertAt)}`;
    }
  }

  // Strip debug signingConfig inside the release buildType only (keep debug buildType intact).
  next = next.replace(
    /(release\s*\{[\s\S]*?)^\s*signingConfig\s+signingConfigs\.debug\s*\r?\n/m,
    '$1',
  );

  return next;
}

/** @type {import('@expo/config-plugins').ConfigPlugin} */
function withAndroidFdroidBuild(config) {
  return withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language === 'groovy') {
      modConfig.modResults.contents = patchAppBuildGradle(modConfig.modResults.contents);
    }
    return modConfig;
  });
}

withAndroidFdroidBuild.DEPENDENCIES_INFO_MARKER = DEPENDENCIES_INFO_MARKER;
withAndroidFdroidBuild.patchAppBuildGradle = patchAppBuildGradle;

module.exports = withAndroidFdroidBuild;
