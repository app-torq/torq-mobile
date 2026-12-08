import {
  accessorySubtitleParts,
  countAccessories,
  filterAccessories,
  isAccessoryRemoved,
} from './helpers';

describe('accessories helpers', () => {
  const fitted = {
    id: 1,
    removed_on: null,
    manufacturer: 'Thule',
    model: 'Motion XT',
    part_number: '629801',
  };
  const removed = {
    id: 2,
    removed_on: '2026-05-01',
    manufacturer: 'Westfalia',
    model: '',
    part_number: '',
  };

  it('detects removed status from removed_on', () => {
    expect(isAccessoryRemoved(fitted)).toBe(false);
    expect(isAccessoryRemoved(removed)).toBe(true);
    expect(isAccessoryRemoved({ removed_on: '   ' })).toBe(false);
  });

  it('filters accessories by all, fitted, and removed', () => {
    const items = [fitted, removed];
    expect(filterAccessories(items, 'all')).toEqual([fitted, removed]);
    expect(filterAccessories(items, 'fitted')).toEqual([fitted]);
    expect(filterAccessories(items, 'removed')).toEqual([removed]);
  });

  it('counts total, fitted, and removed accessories', () => {
    expect(countAccessories([fitted, removed, fitted])).toEqual({
      total: 3,
      fitted: 2,
      removed: 1,
    });
    expect(countAccessories([])).toEqual({ total: 0, fitted: 0, removed: 0 });
  });

  it('builds subtitle parts with optional vehicle label', () => {
    expect(accessorySubtitleParts(fitted, '2021 VW Golf')).toEqual([
      '2021 VW Golf',
      'Thule Motion XT',
      '629801',
    ]);
    expect(accessorySubtitleParts(removed)).toEqual(['Westfalia']);
    expect(
      accessorySubtitleParts({ manufacturer: '', model: '', part_number: '' }),
    ).toEqual([]);
  });
});
