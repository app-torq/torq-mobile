import { priceFromTotal, shouldShowFuelEntry, totalFromPrice } from './helpers';

describe('fuel helpers', () => {
  it('computes total from price and price from total', () => {
    expect(totalFromPrice(179.9, 42150)).toBe(7583);
    expect(totalFromPrice(150, 10000)).toBe(1500);
    // Exact half rounds away from zero
    expect(totalFromPrice(100.5, 1000)).toBe(101);
    expect(priceFromTotal(7583, 42150)).toBeCloseTo(179.9051, 4);
  });

  it('gates Fuel entry visibility on API version 35, fuel.view, and vehicle/permission state', () => {
    expect(
      shouldShowFuelEntry({
        apiVersion: 34,
        canViewFuel: true,
        canManageFuelLogging: true,
        fuelLogging: true,
        fillUpCount: 5,
      }),
    ).toBe(false);

    expect(
      shouldShowFuelEntry({
        apiVersion: 35,
        canViewFuel: false,
        canManageFuelLogging: true,
        fuelLogging: true,
        fillUpCount: 5,
      }),
    ).toBe(false);

    expect(
      shouldShowFuelEntry({
        apiVersion: 35,
        canViewFuel: true,
        canManageFuelLogging: false,
        fuelLogging: false,
        fillUpCount: 0,
      }),
    ).toBe(false);

    expect(
      shouldShowFuelEntry({
        apiVersion: 35,
        canViewFuel: true,
        canManageFuelLogging: false,
        fuelLogging: true,
        fillUpCount: 0,
      }),
    ).toBe(true);

    expect(
      shouldShowFuelEntry({
        apiVersion: 35,
        canViewFuel: true,
        canManageFuelLogging: false,
        fuelLogging: false,
        fillUpCount: 2,
      }),
    ).toBe(true);

    expect(
      shouldShowFuelEntry({
        apiVersion: 35,
        canViewFuel: true,
        canManageFuelLogging: true,
        fuelLogging: false,
        fillUpCount: 0,
      }),
    ).toBe(true);
  });
});
