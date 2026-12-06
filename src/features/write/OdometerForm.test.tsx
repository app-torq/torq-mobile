import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import { ApiError } from '@/api/errors';

import { OdometerForm } from './OdometerForm';

describe('OdometerForm', () => {
  it('handles decrease confirmation flow cleanly', async () => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError({ status: 409, code: 'odometer.decrease_requires_confirmation' }),
      )
      .mockResolvedValueOnce(undefined);

    const { getByTestId } = await render(
      <OdometerForm
        currentOdometerKm={50000}
        unit="km"
        numberFormat="point"
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.changeText(getByTestId('odometer-reading-input'), '49000');
    await fireEvent.press(getByTestId('odometer-save-button'));

    await waitFor(() => expect(getByTestId('odometer-confirm-card')).toBeTruthy());
    expect(onSubmit).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ odometer_km: 49000, confirm_decrease: undefined }),
    );

    await fireEvent.press(getByTestId('odometer-confirm-button'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ odometer_km: 49000, confirm_decrease: true }),
    );
  });

  it('handles large jump confirmation flow cleanly', async () => {
    const onSubmit = jest
      .fn()
      .mockRejectedValueOnce(
        new ApiError({ status: 409, code: 'odometer.large_jump_requires_confirmation' }),
      )
      .mockResolvedValueOnce(undefined);

    const { getByTestId } = await render(
      <OdometerForm
        currentOdometerKm={50000}
        unit="km"
        numberFormat="point"
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.changeText(getByTestId('odometer-reading-input'), '950000');
    await fireEvent.press(getByTestId('odometer-save-button'));

    await waitFor(() => expect(getByTestId('odometer-confirm-card')).toBeTruthy());
    await fireEvent.press(getByTestId('odometer-confirm-button'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ odometer_km: 950000, confirm_large_jump: true }),
    );
  });

  it('preserves exact km when untouched in miles mode', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);

    const { getByTestId } = await render(
      <OdometerForm
        currentOdometerKm={100000}
        unit="mi"
        numberFormat="point"
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.press(getByTestId('odometer-save-button'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ odometer_km: 100000 }),
    );
  });
});
