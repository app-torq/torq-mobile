import i18n from '@/i18n';
import type { TFunction } from 'i18next';

import { QUANTITY_UNITS } from '@/lib/units';

import {
  applyServiceItemDefaults,
  axleLabel,
  categoryOptionsForItem,
  createDraftServiceItem,
  draftServiceItemFromExisting,
  readDraftQuantityMl,
  resolveLastServiceItemDefault,
  type ServiceCategory,
  type ServiceItemDefaultEntry,
  type ServiceItemLast,
} from './serviceItemDefaults';

function makeLast(brand: string, axle: string | null, date = '2026-04-01'): ServiceItemLast {
  return {
    name: '',
    brand,
    specification: '',
    quantity_ml: null,
    quantity_unit: null,
    oem_part_number: '',
    aftermarket_part_number: '',
    service_date: date,
    service_log_id: 1,
    odometer_km: 50000,
    odometer_recorded: true,
    axle,
  };
}

function makeCategory(
  id: number,
  builtinKey: string | null,
  overrides: Partial<ServiceCategory> = {},
): ServiceCategory {
  return {
    id,
    builtin_key: builtinKey,
    custom_name: null,
    default_interval_km: null,
    default_interval_months: null,
    is_fluid: false,
    vehicle_type: null,
    archived: false,
    ...overrides,
  };
}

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

  describe('resolveLastServiceItemDefault', () => {
    const frontLast = makeLast('Brembo Front', 'front', '2026-03-01');
    const rearLast = makeLast('TRW Rear', 'rear', '2026-04-01');
    const defaults: ServiceItemDefaultEntry = {
      service_category_id: 14,
      plan: null,
      last: rearLast,
      last_by_axle: {
        front: frontLast,
        rear: rearLast,
        both: null,
      },
      last_by_name: [],
    };

    it('uses last_by_axle on API level 38+ when an axle is selected', () => {
      expect(resolveLastServiceItemDefault(defaults, 'front', 38)?.brand).toBe('Brembo Front');
      expect(resolveLastServiceItemDefault(defaults, 'rear', 38)?.brand).toBe('TRW Rear');
      expect(resolveLastServiceItemDefault(defaults, 'both', 38)).toBeNull();
    });

    it('falls back to last when no axle is selected on API level 38+', () => {
      expect(resolveLastServiceItemDefault(defaults, null, 38)?.brand).toBe('TRW Rear');
    });

    it('falls back to last on servers older than API level 38', () => {
      expect(resolveLastServiceItemDefault(defaults, 'front', 37)?.brand).toBe('TRW Rear');
      expect(resolveLastServiceItemDefault(defaults, 'both', 27)?.brand).toBe('TRW Rear');
    });

    it('returns null when defaults are missing', () => {
      expect(resolveLastServiceItemDefault(undefined, 'front', 38)).toBeNull();
    });

    it('falls back to last defensively when last_by_axle is absent at runtime', () => {
      const legacy = {
        service_category_id: 14,
        plan: null,
        last: rearLast,
      } as unknown as ServiceItemDefaultEntry;
      expect(resolveLastServiceItemDefault(legacy, 'front', 38)?.brand).toBe('TRW Rear');
    });
  });

  describe('categoryOptionsForItem', () => {
    const categories: ServiceCategory[] = [
      makeCategory(9, 'brake_pads_rotors', { archived: true }),
      makeCategory(14, 'brake_pads'),
      makeCategory(15, 'brake_rotors'),
      makeCategory(20, null, { custom_name: 'Old Custom', archived: true }),
      makeCategory(21, 'fork_oil', { vehicle_type: 'motorcycle' }),
    ];

    it('excludes archived categories for new items and translates brake pads & rotors', () => {
      const enT = i18n.getFixedT('en');
      const options = categoryOptionsForItem(categories, null, 'car', enT);

      expect(options).toEqual([
        { value: 14, label: 'Brake Pads' },
        { value: 15, label: 'Brake Rotors' },
      ]);
    });

    it('keeps an existing archived brake_pads_rotors category selectable while excluding other archived categories', () => {
      const enT = i18n.getFixedT('en');
      const options = categoryOptionsForItem(categories, 9, 'car', enT);

      expect(options).toEqual([
        { value: 9, label: 'Brake Pads/Rotors' },
        { value: 14, label: 'Brake Pads' },
        { value: 15, label: 'Brake Rotors' },
      ]);

      const deT = i18n.getFixedT('de');
      const deOptions = categoryOptionsForItem(categories, 9, 'car', deT);
      expect(deOptions).toEqual([
        { value: 9, label: 'Bremsbeläge/-scheiben' },
        { value: 14, label: 'Bremsbeläge' },
        { value: 15, label: 'Bremsscheiben' },
      ]);
    });
  });

  describe('draftServiceItemFromExisting', () => {
    it('preserves item id, category, axle, cost, and exact metric quantity', () => {
      const draft = draftServiceItemFromExisting(
        {
          id: 42,
          category_id: 9,
          name: '',
          axle: 'front',
          brand: 'ATE',
          specification: 'Ceramic',
          quantity_ml: 5000,
          quantity_unit: 'L',
          oem_part_number: '1K0698151',
          aftermarket_part_number: '13.0470-7184.2',
          cost_cents: 8950,
          cost_type: 'parts',
        },
        QUANTITY_UNITS.qt,
        'point',
      );

      expect(draft.id).toBe(42);
      expect(draft.categoryId).toBe(9);
      expect(draft.axle).toBe('front');
      expect(draft.brand).toBe('ATE');
      expect(draft.costText).toBe('89.5');
      expect(draft.costType).toBe('parts');
      expect(draft.quantityUnit).toBe('qt');
      expect(readDraftQuantityMl(draft, 'point')).toBe(5000);
    });
  });
});
