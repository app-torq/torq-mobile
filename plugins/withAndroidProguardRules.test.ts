import { appendProguardRules, MARKER, PROGUARD_RULES } from './withAndroidProguardRules';

describe('withAndroidProguardRules', () => {
  it('keeps the no-arg constructor on RoomDatabase subclasses for R8 full mode', () => {
    expect(PROGUARD_RULES).toContain('-keep class * extends androidx.room.RoomDatabase');
    expect(PROGUARD_RULES).toContain('void <init>();');
  });

  it('appends rules once and stays idempotent on repeated prebuild runs', () => {
    const base = '# Existing ProGuard rules\n-keep class com.example.** { *; }\n';
    const first = appendProguardRules(base);
    expect(first).toContain(MARKER);
    expect(first).toContain(PROGUARD_RULES);

    const second = appendProguardRules(first);
    expect(second).toBe(first);
  });
});
