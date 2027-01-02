import {
  clampCoord,
  countOpenMarks,
  countOpenMarksByView,
  DAMAGE_MAP_MIN_API_VERSION,
  type DamageMark,
  defaultKindForArea,
  filterDamageMarks,
  isMarkKind,
  isOutlineView,
  markKindColor,
  markKindTone,
  outlineViewBox,
  pointFromTouch,
  resolveOutlineType,
  roundCoord,
} from './helpers';

function makeMark(overrides: Partial<DamageMark> = {}): DamageMark {
  return {
    id: 1,
    vehicle_id: 10,
    view: 'top',
    x: 0.5,
    y: 0.5,
    kind: 'damage',
    note: 'Scratch on bonnet',
    fixed: false,
    finding_id: null,
    finding: null,
    attachments: [],
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
    ...overrides,
  };
}

describe('damageMap helpers', () => {
  it('requires API level 38', () => {
    expect(DAMAGE_MAP_MIN_API_VERSION).toBe(38);
  });

  it('validates outline views and mark kinds', () => {
    expect(isOutlineView('top')).toBe(true);
    expect(isOutlineView('left')).toBe(true);
    expect(isOutlineView('rear')).toBe(true);
    expect(isOutlineView('underbody')).toBe(false);
    expect(isOutlineView(null)).toBe(false);

    expect(isMarkKind('damage')).toBe(true);
    expect(isMarkKind('rust')).toBe(true);
    expect(isMarkKind('leak')).toBe(true);
    expect(isMarkKind('dent')).toBe(false);
  });

  it('resolves outline type and viewBox dimensions', () => {
    expect(resolveOutlineType('motorcycle')).toBe('motorcycle');
    expect(resolveOutlineType('van')).toBe('van');
    expect(resolveOutlineType('car')).toBe('car');
    expect(resolveOutlineType('tractor')).toBe('car');
    expect(resolveOutlineType(undefined)).toBe('car');

    expect(outlineViewBox('car', 'top')).toEqual({ width: 400, height: 200 });
    expect(outlineViewBox('car', 'front')).toEqual({ width: 200, height: 180 });
    expect(outlineViewBox('motorcycle', 'top')).toEqual({ width: 400, height: 140 });
    expect(outlineViewBox('motorcycle', 'left')).toEqual({ width: 400, height: 240 });
    expect(outlineViewBox('motorcycle', 'rear')).toEqual({ width: 140, height: 240 });
    expect(outlineViewBox('van', 'top')).toEqual({ width: 440, height: 200 });
    expect(outlineViewBox('van', 'left')).toEqual({ width: 440, height: 220 });
    expect(outlineViewBox('van', 'right')).toEqual({ width: 440, height: 220 });
    expect(outlineViewBox('van', 'front')).toEqual({ width: 200, height: 230 });
    expect(outlineViewBox('van', 'rear')).toEqual({ width: 200, height: 230 });
  });

  it('maps kinds to tones and colors, handling unknown values safely', () => {
    expect(markKindTone('damage')).toBe('danger');
    expect(markKindTone('rust')).toBe('warning');
    expect(markKindTone('leak')).toBe('info');
    expect(markKindTone('unknown')).toBe('neutral');

    expect(markKindColor('damage')).toBe('#ef4444');
    expect(markKindColor('rust')).toBe('#f97316');
    expect(markKindColor('leak')).toBe('#38bdf8');
    expect(markKindColor('unknown')).toBe('#a1a1aa');
  });

  it('picks default mark kind from condition area', () => {
    expect(defaultKindForArea('underbody_rust')).toBe('rust');
    expect(defaultKindForArea('leaks')).toBe('leak');
    expect(defaultKindForArea('body_paint')).toBe('damage');
    expect(defaultKindForArea('interior')).toBe('damage');
    expect(defaultKindForArea(null)).toBe('damage');
  });

  it('clamps, rounds, and converts touch points to normalized 0..1 coordinates', () => {
    expect(clampCoord(-0.5)).toBe(0);
    expect(clampCoord(1.5)).toBe(1);
    expect(clampCoord(Number.NaN)).toBe(0.5);
    expect(roundCoord(0.123456)).toBe(0.1235);

    expect(pointFromTouch(100, 50, 400, 200)).toEqual({ x: 0.25, y: 0.25 });
    expect(pointFromTouch(-20, 300, 400, 200)).toEqual({ x: 0, y: 1 });
    expect(pointFromTouch(50, 50, 0, 200)).toBeNull();
  });

  it('counts open marks globally and by view', () => {
    const marks = [
      makeMark({ id: 1, view: 'top', fixed: false }),
      makeMark({ id: 2, view: 'top', fixed: true }),
      makeMark({ id: 3, view: 'left', fixed: false }),
      makeMark({ id: 4, view: 'left', fixed: false }),
      makeMark({ id: 5, view: 'unknown', fixed: false }),
    ];

    expect(countOpenMarks(marks)).toBe(4);
    expect(countOpenMarksByView(marks)).toEqual({
      top: 1,
      left: 2,
      right: 0,
      front: 0,
      rear: 0,
    });
  });

  it('filters marks by view, kind, fixed flag, and alwaysIncludeId', () => {
    const marks = [
      makeMark({ id: 1, view: 'top', kind: 'damage', fixed: false }),
      makeMark({ id: 2, view: 'top', kind: 'rust', fixed: false }),
      makeMark({ id: 3, view: 'top', kind: 'leak', fixed: true }),
      makeMark({ id: 4, view: 'left', kind: 'damage', fixed: false }),
    ];

    expect(
      filterDamageMarks(marks, { view: 'top', kind: 'all', showFixed: false }).map((m) => m.id),
    ).toEqual([1, 2]);

    expect(
      filterDamageMarks(marks, { view: 'top', kind: 'rust', showFixed: false }).map((m) => m.id),
    ).toEqual([2]);

    expect(
      filterDamageMarks(marks, { view: 'top', kind: 'all', showFixed: true }).map((m) => m.id),
    ).toEqual([1, 2, 3]);

    expect(
      filterDamageMarks(marks, {
        view: 'top',
        kind: 'damage',
        showFixed: false,
        alwaysIncludeId: 3,
      }).map((m) => m.id),
    ).toEqual([1, 3]);
  });
});
