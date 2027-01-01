import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';

import { SaleForm } from './SaleForm';

describe('SaleForm', () => {
  it('saves a first sale and offers the handover package quick action', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();
    const onOpenHandover = jest.fn();

    const { getByTestId } = await render(
      <SaleForm
        hasOdometer
        currentOdometerKm={140000}
        unit="km"
        initialSale={null}
        canViewCosts
        canExport
        currencyLabel="€"
        numberFormat="point"
        onSubmit={onSubmit}
        onClose={onClose}
        onOpenHandover={onOpenHandover}
      />,
    );

    await fireEvent.changeText(getByTestId('sale-date-input'), '2026-12-18');
    await fireEvent.changeText(getByTestId('sale-odometer-input'), '142300');
    await fireEvent.changeText(getByTestId('sale-price-input'), '6500');
    await fireEvent.press(getByTestId('sale-save-button'));

    await waitFor(() => expect(getByTestId('sale-done-view')).toBeTruthy());
    expect(onSubmit).toHaveBeenCalledWith({
      sold_on: '2026-12-18',
      odometer_km: 142300,
      price_cents: 650000,
    });

    await fireEvent.press(getByTestId('sale-open-handover-button'));
    expect(onOpenHandover).toHaveBeenCalledTimes(1);
  });

  it('closes immediately when correcting an existing sale and preserves untouched fields', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const onClose = jest.fn();

    const { getByTestId } = await render(
      <SaleForm
        hasOdometer
        currentOdometerKm={100000}
        unit="mi"
        initialSale={{
          sold_on: '2026-12-10',
          odometer_km: 100000,
          price_cents: 650050,
        }}
        canViewCosts
        canExport
        currencyLabel="€"
        numberFormat="point"
        onSubmit={onSubmit}
        onClose={onClose}
      />,
    );

    await fireEvent.press(getByTestId('sale-save-button'));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith({
      sold_on: '2026-12-10',
      odometer_km: 100000,
      price_cents: 650050,
    });
  });

  it('shows field error for 422 vehicle.sale_odometer_below_current', async () => {
    const onSubmit = jest.fn().mockRejectedValueOnce(
      new ApiError({
        status: 422,
        code: 'validation.failed',
        fields: { odometer_km: 'vehicle.sale_odometer_below_current' },
        params: { current_km: 140000 },
      }),
    );

    const { getByTestId, findByText } = await render(
      <SaleForm
        hasOdometer
        currentOdometerKm={140000}
        unit="km"
        initialSale={null}
        canViewCosts
        canExport={false}
        currencyLabel="€"
        numberFormat="point"
        onSubmit={onSubmit}
        onClose={jest.fn()}
      />,
    );

    await fireEvent.changeText(getByTestId('sale-date-input'), '2026-12-18');
    await fireEvent.changeText(getByTestId('sale-odometer-input'), '130000');
    await fireEvent.press(getByTestId('sale-save-button'));

    expect(
      await findByText("The odometer at sale can't be lower than the current odometer."),
    ).toBeTruthy();
  });

  it('handles 409 odometer.large_jump_requires_confirmation flow', async () => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError({ status: 409, code: 'odometer.large_jump_requires_confirmation' }),
      )
      .mockResolvedValueOnce(undefined);

    const { getByTestId } = await render(
      <SaleForm
        hasOdometer
        currentOdometerKm={50000}
        unit="km"
        initialSale={null}
        canViewCosts={false}
        canExport={false}
        currencyLabel="€"
        numberFormat="point"
        onSubmit={onSubmit}
        onClose={jest.fn()}
      />,
    );

    await fireEvent.changeText(getByTestId('sale-date-input'), '2026-12-18');
    await fireEvent.changeText(getByTestId('sale-odometer-input'), '950000');
    await fireEvent.press(getByTestId('sale-save-button'));

    await waitFor(() => expect(getByTestId('sale-confirm-card')).toBeTruthy());
    expect(onSubmit).toHaveBeenNthCalledWith(1, {
      sold_on: '2026-12-18',
      odometer_km: 950000,
    });

    await fireEvent.press(getByTestId('sale-confirm-button'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit).toHaveBeenNthCalledWith(2, {
      sold_on: '2026-12-18',
      odometer_km: 950000,
      confirm_large_jump: true,
    });
  });

  it('hides price field when costs.view is not granted', async () => {
    const { queryByTestId } = await render(
      <SaleForm
        hasOdometer
        currentOdometerKm={50000}
        unit="km"
        initialSale={null}
        canViewCosts={false}
        canExport={false}
        currencyLabel="€"
        numberFormat="point"
        onSubmit={jest.fn()}
        onClose={jest.fn()}
      />,
    );

    expect(queryByTestId('sale-price-input')).toBeNull();
  });
});
