import {
  distanceField,
  metricField,
  metricToInput,
  parseDistance,
  readDistance,
  readMetricField,
} from './format';
import {
  DISPLACEMENT,
  DISTANCE,
  FUEL_VOLUME,
  LENGTH,
  POWER,
  PRESSURE,
  QUANTITY,
  TORQUE,
  UNIT_PRESETS,
  economyIn,
  fromMetric,
  fuelPriceSpec,
  fuelVolumeUnit,
  kmIn,
  presetOf,
  toMetric,
} from './units';

describe('unit conversion', () => {
  it('round-trips whole numbers in the larger unit through integer storage', () => {
    for (let mi = 0; mi < 300_000; mi += 997) {
      expect(Math.round(fromMetric(toMetric(mi, DISTANCE.mi, true), DISTANCE.mi))).toBe(mi);
    }
    for (let ci = 1; ci < 1000; ci += 7) {
      expect(Math.round(fromMetric(toMetric(ci, DISPLACEMENT.ci, true), DISPLACEMENT.ci))).toBe(ci);
    }
    for (let hp = 1; hp < 2000; hp += 3) {
      expect(Math.round(fromMetric(toMetric(hp, POWER.hp, true), POWER.hp))).toBe(hp);
    }
  });

  it('keeps psi and lb-ft stable at four decimals', () => {
    expect(fromMetric(toMetric(33, PRESSURE.psi, false), PRESSURE.psi).toFixed(1)).toBe('33.0');
    expect(fromMetric(toMetric(88.5, TORQUE.lbft, false), TORQUE.lbft).toFixed(1)).toBe('88.5');
    expect(toMetric(5, QUANTITY.qt, true)).toBe(4732);
  });

  it('parses distances in the vehicle unit', () => {
    expect(parseDistance('12,345', 'mi', 'point')).toBe(19867);
    expect(parseDistance('12345', 'km', 'point')).toBe(12345);
    expect(parseDistance('1.5', 'mi', 'point')).toBeNull();
    expect(parseDistance('-1', 'km', 'point')).toBeNull();
    expect(kmIn(19868, 'mi')).toBe(12345);
  });

  it('keeps the stored value of untouched fields', () => {
    const cc = metricField(1998, DISPLACEMENT.l, 'point');
    expect(cc.text).toBe('2');
    expect(readMetricField('2', cc, DISPLACEMENT.l, 'point', true)).toBe(1998);
    expect(readMetricField('2.5', cc, DISPLACEMENT.l, 'point', true)).toBe(2500);
    expect(readMetricField('x', cc, DISPLACEMENT.l, 'point', true)).toBeUndefined();
    const km = distanceField(15000, 'mi', 'point');
    expect(km.text).toBe('9321');
    expect(readDistance('9321', km, 'mi', 'point')).toBe(15000);
    expect(readDistance('9000', km, 'mi', 'point')).toBe(14484);
  });

  it('recognizes presets', () => {
    expect(presetOf(UNIT_PRESETS.us)).toBe('us');
    expect(presetOf({ ...UNIT_PRESETS.metric, power_unit: 'ps' })).toBeNull();
  });
});

describe('small lengths', () => {
  it('converts mm and inches with sensible precision', () => {
    expect(fromMetric(25.4, LENGTH.fine.in)).toBe(1);
    expect(toMetric(0.035, LENGTH.fine.in, false)).toBe(0.889);
    expect(metricToInput(0.1, LENGTH.fine.in, 'point')).toBe('0.004');
    expect(metricToInput(35, LENGTH.sag.in, 'point')).toBe('1.38');
    expect(metricToInput(0.1, LENGTH.fine.mm, 'comma')).toBe('0,1');
  });

  it('saves an untouched value unchanged and reads typed inches back the same', () => {
    const field = metricField(0.15, LENGTH.fine.in, 'point');
    expect(readMetricField(field.text, field, LENGTH.fine.in, 'point', false)).toBe(0.15);
    const typed = readMetricField('0.035', field, LENGTH.fine.in, 'point', false) ?? 0;
    expect(metricToInput(typed, LENGTH.fine.in, 'point')).toBe('0.035');
  });

  it('presets: US uses inches, metric and UK millimetres', () => {
    expect(UNIT_PRESETS.us.length_unit).toBe('in');
    expect(UNIT_PRESETS.metric.length_unit).toBe('mm');
    expect(UNIT_PRESETS.uk.length_unit).toBe('mm');
  });
});

describe('fuel units and economy', () => {
  it('maps volume preference to litres or US gallons', () => {
    expect(fuelVolumeUnit('l')).toBe('l');
    expect(fuelVolumeUnit(undefined)).toBe('l');
    expect(fuelVolumeUnit('qt')).toBe('gal');
  });

  it('converts fuel economy across all four units', () => {
    // 42 L over 600 km = 7.0 L/100 km
    expect(economyIn(600, 42000, 'l_per_100km')).toBeCloseTo(7.0, 5);
    expect(economyIn(600, 42000, 'km_per_l')).toBeCloseTo(600 / 42, 5);
    expect(economyIn(600, 42000, 'mpg_us')).toBeCloseTo(33.602, 2);
    expect(economyIn(600, 42000, 'mpg_uk')).toBeCloseTo(40.354, 2);
    expect(economyIn(0, 42000, 'l_per_100km')).toBeNull();
    expect(economyIn(600, 0, 'l_per_100km')).toBeNull();
    expect(economyIn(-10, 42000, 'l_per_100km')).toBeNull();
  });

  it('converts fuel volume and price per unit to and from metric', () => {
    expect(toMetric(42.15, FUEL_VOLUME.l, true)).toBe(42150);
    expect(toMetric(10, FUEL_VOLUME.gal, true)).toBe(37854);

    const perLitre = fuelPriceSpec('l');
    expect(fromMetric(179.9, perLitre)).toBeCloseTo(1.799, 4);
    expect(toMetric(1.799, perLitre, false)).toBeCloseTo(179.9, 4);

    const perGallon = fuelPriceSpec('gal');
    expect(fromMetric(100, perGallon)).toBeCloseTo(3.7854, 3);
    expect(toMetric(3.785, perGallon, false)).toBeCloseTo(99.9891, 3);
  });
});
