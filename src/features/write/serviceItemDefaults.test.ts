import type { TFunction } from 'i18next';

import { QUANTITY_UNITS } from '@/lib/units';

import {
  applyServiceItemDefaults,
  axleLabel,
  createDraftServiceItem,
  readDraftQuantityMl,
} from './serviceItemDefaults';

describe('serviceItemDefaults', () => {
  it('pre-fills brand, spec, quantity, and part numbers while leaving cost untouched', () => {
    const draft = {
      ...createDraftServiceItem('L'),
      categoryId: 3,
      costText: '49.90',
    };

    const filled = applyServiceItemDefaults(
      draft,
      {
        brand: 'Liqui Moly',
        specification: '5W-40 Leichtlauf',
        quantity_ml: 5500,
        quantity_unit: 'L',
        oem_part_number: '11427566327',
        aftermarket_part_number: 'HU 816 x',
      },
      QUANTITY_UNITS.l,
      'point',
    );

    expect(filled.categoryId).toBe(3);
    expect(filled.brand).toBe('Liqui Moly');
    expect(filled.specification).toBe('5W-40 Leichtlauf');
    expect(filled.quantityUnit).toBe('L');
    expect(filled.quantityText).toBe('5.5');
    expect(filled.oemPartNumber).toBe('11427566327');
    expect(filled.aftermarketPartNumber).toBe('HU 816 x');
    expect(filled.costText).toBe('49.90');
    expect(readDraftQuantityMl(filled, 'point')).toBe(5500);
  });

  it('preserves exact stored quantity_ml when converted to US quarts and left untouched', () => {
    const draft = createDraftServiceItem('qt');

    // 5000 mL converts to ~5.28 qt (rounded to 2 decimals); untouched save must keep 5000 mL.
    const filled = applyServiceItemDefaults(
      draft,
      {
        brand: 'Castrol',
        specification: '5W-30',
        quantity_ml: 5000,
        quantity_unit: 'L',
        oem_part_number: '',
        aftermarket_part_number: '',
      },
      QUANTITY_UNITS.qt,
      'point',
    );

    expect(filled.quantityUnit).toBe('qt');
    expect(filled.quantityText).toBe('5.28');
    expect(readDraftQuantityMl(filled, 'point')).toBe(5000);

    // Editing the text converts the newly typed value instead of returning the initial value.
    const edited = { ...filled, quantityText: '6' };
    expect(readDraftQuantityMl(edited, 'point')).toBe(5678);
  });

  it('formats quantities with comma decimal separator when user prefers comma format', () => {
    const draft = createDraftServiceItem('L');
    const filled = applyServiceItemDefaults(
      draft,
      {
        brand: 'Mann',
        specification: '',
        quantity_ml: 4250,
        quantity_unit: 'L',
        oem_part_number: '',
        aftermarket_part_number: '',
      },
      QUANTITY_UNITS.l,
      'comma',
    );

    expect(filled.quantityText).toBe('4,25');
    expect(readDraftQuantityMl(filled, 'comma')).toBe(4250);
  });

  it('handles null quantity_ml cleanly', () => {
    const draft = createDraftServiceItem('L');
    const filled = applyServiceItemDefaults(
      draft,
      {
        brand: 'Bosch',
        specification: 'Aerotwin',
        quantity_ml: null,
        quantity_unit: null,
        oem_part_number: '',
        aftermarket_part_number: 'A 979 S',
      },
      QUANTITY_UNITS.l,
      'point',
    );

    expect(filled.quantityText).toBe('');
    expect(filled.quantityInitial).toBeNull();
    expect(readDraftQuantityMl(filled, 'point')).toBeNull();
  });

  it('translates known axle values and falls back safely for unknown values', () => {
    const t = ((key: string) => `tr:${key}`) as unknown as TFunction;

    expect(axleLabel('front', t)).toBe('tr:logbook.axle.front');
    expect(axleLabel('rear', t)).toBe('tr:logbook.axle.rear');
    expect(axleLabel('both', t)).toBe('tr:logbook.axle.both');
    expect(axleLabel(null, t)).toBeNull();
    expect(axleLabel(undefined, t)).toBeNull();
    expect(axleLabel('middle', t)).toBe('middle');
  });
});
