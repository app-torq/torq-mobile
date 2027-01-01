import i18n from '@/i18n';
import { createFormatter, defaultPrefs, distanceField } from '@/lib/format';
import type { UnitKey } from '@/lib/units';

import { formatSaleSummary, priceField, validateSaleInput } from './helpers';

const unitLabel = (u: UnitKey) => i18n.t(`units.${u}`);
const fmt = createFormatter(defaultPrefs, unitLabel);

describe('sale helpers', () => {
  describe('formatSaleSummary', () => {
    it('formats date only when odometer and price are null', () => {
      expect(
        formatSaleSummary(
          { sold_on: '2026-12-18', odometer_km: null, price_cents: null },
          { unit: 'km', canViewCosts: true, fmt, t: i18n.t.bind(i18n) },
        ),
      ).toBe('Sold on 2026-12-18');
    });

    it('formats date and odometer in vehicle unit (km and mi)', () => {
      expect(
        formatSaleSummary(
          { sold_on: '2026-12-18', odometer_km: 142300, price_cents: null },
          { unit: 'km', canViewCosts: true, fmt, t: i18n.t.bind(i18n) },
        ),
      ).toBe('Sold on 2026-12-18 at 142,300 km');

      expect(
        formatSaleSummary(
          { sold_on: '2026-12-18', odometer_km: 160934, price_cents: null },
          { unit: 'mi', canViewCosts: true, fmt, t: i18n.t.bind(i18n) },
        ),
      ).toBe('Sold on 2026-12-18 at 100,000 mi');
    });

    it('includes price only when costs.view is granted', () => {
      const sale = { sold_on: '2026-12-18', odometer_km: 142300, price_cents: 650000 };

      expect(
        formatSaleSummary(sale, {
          unit: 'km',
          canViewCosts: true,
          fmt,
          t: i18n.t.bind(i18n),
        }),
      ).toBe('Sold on 2026-12-18 at 142,300 km for €6,500.00');

      expect(
        formatSaleSummary(sale, {
          unit: 'km',
          canViewCosts: false,
          fmt,
          t: i18n.t.bind(i18n),
        }),
      ).toBe('Sold on 2026-12-18 at 142,300 km');
    });

    it('formats date and price without odometer', () => {
      expect(
        formatSaleSummary(
          { sold_on: '2026-12-18', odometer_km: null, price_cents: 650000 },
          { unit: 'km', canViewCosts: true, fmt, t: i18n.t.bind(i18n) },
        ),
      ).toBe('Sold on 2026-12-18 for €6,500.00');
    });
  });

  describe('validateSaleInput', () => {
    it('rejects empty, invalid, and future dates', () => {
      const base = {
        today: '2026-12-18',
        hasOdometer: true,
        odometerText: '120000',
        initialOdometer: distanceField(120000, 'km', 'point'),
        initialSaleOdometerKm: null,
        unit: 'km' as const,
        canViewCosts: true,
        priceText: '',
        initialPrice: priceField(null, 'point'),
        numberFormat: 'point' as const,
      };

      expect(validateSaleInput({ ...base, soldOn: '' }).errors.sold_on).toBe(
        'validation.required',
      );
      expect(validateSaleInput({ ...base, soldOn: '2026-02-30' }).errors.sold_on).toBe(
        'validation.date',
      );
      expect(validateSaleInput({ ...base, soldOn: '2026-12-19' }).errors.sold_on).toBe(
        'validation.future_date',
      );
    });

    it('requires odometer when hasOdometer is true and allows null otherwise', () => {
      const withOdo = validateSaleInput({
        soldOn: '2026-12-18',
        today: '2026-12-18',
        hasOdometer: true,
        odometerText: '',
        initialOdometer: distanceField(100000, 'km', 'point'),
        initialSaleOdometerKm: null,
        unit: 'km',
        canViewCosts: true,
        priceText: '',
        initialPrice: priceField(null, 'point'),
        numberFormat: 'point',
      });
      expect(withOdo.errors.odometer_km).toBe('validation.required');
      expect(withOdo.payload).toBeNull();

      const withoutOdo = validateSaleInput({
        soldOn: '2026-12-18',
        today: '2026-12-18',
        hasOdometer: false,
        odometerText: '',
        initialOdometer: distanceField(0, 'km', 'point'),
        initialSaleOdometerKm: null,
        unit: 'km',
        canViewCosts: true,
        priceText: '2500.50',
        initialPrice: priceField(null, 'point'),
        numberFormat: 'point',
      });
      expect(withoutOdo.errors).toEqual({});
      expect(withoutOdo.payload).toEqual({
        sold_on: '2026-12-18',
        odometer_km: null,
        price_cents: 250050,
      });
    });

    it('preserves untouched odometer in miles and untouched price via metricField', () => {
      const initialOdometer = distanceField(100000, 'mi', 'point');
      const initialPrice = priceField(650099, 'comma');

      const result = validateSaleInput({
        soldOn: '2026-12-18',
        today: '2026-12-18',
        hasOdometer: true,
        odometerText: initialOdometer.text,
        initialOdometer,
        initialSaleOdometerKm: 100000,
        unit: 'mi',
        canViewCosts: true,
        priceText: initialPrice.text,
        initialPrice,
        numberFormat: 'comma',
      });

      expect(result.errors).toEqual({});
      expect(result.payload).toEqual({
        sold_on: '2026-12-18',
        odometer_km: 100000,
        price_cents: 650099,
      });
    });

    it('omits price_cents when costs.view is not granted and rejects negative prices when granted', () => {
      const noCosts = validateSaleInput({
        soldOn: '2026-12-18',
        today: '2026-12-18',
        hasOdometer: true,
        odometerText: '120000',
        initialOdometer: distanceField(120000, 'km', 'point'),
        initialSaleOdometerKm: null,
        unit: 'km',
        canViewCosts: false,
        priceText: '5000',
        initialPrice: priceField(null, 'point'),
        numberFormat: 'point',
      });
      expect(noCosts.payload).toEqual({
        sold_on: '2026-12-18',
        odometer_km: 120000,
      });
      expect('price_cents' in (noCosts.payload ?? {})).toBe(false);

      const negPrice = validateSaleInput({
        soldOn: '2026-12-18',
        today: '2026-12-18',
        hasOdometer: true,
        odometerText: '120000',
        initialOdometer: distanceField(120000, 'km', 'point'),
        initialSaleOdometerKm: null,
        unit: 'km',
        canViewCosts: true,
        priceText: '-100',
        initialPrice: priceField(null, 'point'),
        numberFormat: 'point',
      });
      expect(negPrice.errors.price_cents).toBe('validation.non_negative');
    });
  });
});
