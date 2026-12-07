const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = '# torq-mobile R8 keep rules';

const PROGUARD_RULES = `${MARKER}
# Under AGP 9 / R8 full mode, androidx.room:room-runtime:2.6.1 (pulled in by
# expo-background-task -> androidx.work:work-runtime-ktx) does not preserve the
# no-arg constructor of RoomDatabase subclasses such as WorkDatabase_Impl,
# causing WorkManagerInitializer to crash on launch with NoSuchMethodException.
-keep class * extends androidx.room.RoomDatabase {
  void <init>();
}
`;

function appendProguardRules(existing) {
  if (existing.includes(MARKER)) {
    return existing;
  }
  const separator = existing.length === 0 || existing.endsWith('\n') ? '\n' : '\n\n';
  return `${existing}${separator}${PROGUARD_RULES}`;
}

/** @type {import('@expo/config-plugins').ConfigPlugin} */
function withAndroidProguardRules(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro',
      );
      let existing = '';
      try {
        existing = await fs.promises.readFile(proguardPath, 'utf8');
      } catch (err) {
        if (err && err.code !== 'ENOENT') {
          throw err;
        }
      }
      const next = appendProguardRules(existing);
      if (next !== existing) {
        await fs.promises.writeFile(proguardPath, next, 'utf8');
      }
      return modConfig;
    },
  ]);
}

withAndroidProguardRules.MARKER = MARKER;
withAndroidProguardRules.PROGUARD_RULES = PROGUARD_RULES;
withAndroidProguardRules.appendProguardRules = appendProguardRules;

module.exports = withAndroidProguardRules;
