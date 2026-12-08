import { DEPENDENCIES_INFO_MARKER, patchAppBuildGradle } from './withAndroidFdroidBuild';

const SAMPLE_BUILD_GRADLE = `android {
    namespace 'tech.torqapp.mobile'
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

describe('withAndroidFdroidBuild', () => {
  it('disables dependenciesInfo and strips debug signingConfig from release only', () => {
    const patched = patchAppBuildGradle(SAMPLE_BUILD_GRADLE);

    expect(patched).toContain(DEPENDENCIES_INFO_MARKER);
    expect(patched).toContain('includeInApk = false');
    expect(patched).toContain('includeInBundle = false');

    // debug buildType keeps its signingConfig
    expect(patched).toMatch(/debug\s*\{\s*signingConfig signingConfigs\.debug/);
    // release buildType no longer forces debug signing
    expect(patched).not.toMatch(/release\s*\{[\s\S]*signingConfig signingConfigs\.debug/);
  });

  it('is idempotent on repeated prebuild runs', () => {
    const first = patchAppBuildGradle(SAMPLE_BUILD_GRADLE);
    const second = patchAppBuildGradle(first);
    expect(second).toBe(first);
  });
});
