import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import { Badge, Button, Card, Field, ListRow } from './index';

describe('theme base components', () => {
  it('fires onPress on Button and respects disabled/loading state', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);

    const onDisabled = jest.fn();
    await render(<Button label="Busy" loading onPress={onDisabled} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Busy' }));
    expect(onDisabled).not.toHaveBeenCalled();
  });

  it('renders Field with label, input, and validation error alert', async () => {
    await render(
      <Field
        label="Odometer"
        value="12345"
        error="Must be a positive number."
        onChangeText={() => {}}
      />,
    );
    expect(screen.getByLabelText('Odometer').props.value).toBe('12345');
    expect(screen.getByRole('alert')).toHaveTextContent('Must be a positive number.');
  });

  it('renders Card, ListRow, and Badge', async () => {
    const onPress = jest.fn();
    await render(
      <Card>
        <ListRow
          title="Oil change"
          subtitle="Due in 500 km"
          trailing={<Badge label="Due soon" tone="warning" />}
          onPress={onPress}
        />
      </Card>,
    );
    expect(screen.getByText('Due soon')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Oil change, Due in 500 km' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
