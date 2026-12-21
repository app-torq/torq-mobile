import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import {
  Badge,
  Button,
  Card,
  Field,
  ListRow,
  ScreenScrollView,
  SelectModal,
  spacing,
} from './index';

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

  it('applies safe-area top and bottom insets in SelectModal', async () => {
    const onSelect = jest.fn();
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 48, right: 0, bottom: 24, left: 0 }}>
        <SelectModal
          label="Category"
          placeholder="Select category..."
          value={null}
          options={[{ value: 'oil', label: 'Engine oil' }]}
          onSelect={onSelect}
          testID="cat-select"
        />
      </SafeAreaInsetsContext.Provider>,
    );

    await fireEvent.press(screen.getByTestId('cat-select'));
    const modalContainer = screen.getByTestId('cat-select-modal');
    expect(modalContainer.props.style).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ paddingTop: 48, paddingBottom: 24 }),
      ]),
    );
  });

  it('adds bottom safe-area inset clearance in ScreenScrollView', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 48, right: 0, bottom: 24, left: 0 }}>
        <ScreenScrollView
          testID="screen-scroll"
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }}
        />
      </SafeAreaInsetsContext.Provider>,
    );

    const scroll = screen.getByTestId('screen-scroll');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({
      padding: spacing.lg,
      paddingBottom: spacing.xl + 24,
    });
  });

  it('derives base bottom padding from padding shorthand in ScreenScrollView', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 48, left: 0 }}>
        <ScreenScrollView
          testID="screen-scroll-shorthand"
          contentContainerStyle={{ padding: spacing.lg }}
        />
      </SafeAreaInsetsContext.Provider>,
    );

    const scroll = screen.getByTestId('screen-scroll-shorthand');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toMatchObject({
      padding: spacing.lg,
      paddingBottom: spacing.lg + 48,
    });
  });

  it('skips extra bottom padding when safeBottom is false or insets are absent', async () => {
    await render(
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 24, left: 0 }}>
        <ScreenScrollView
          testID="screen-scroll-disabled"
          safeBottom={false}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
        />
      </SafeAreaInsetsContext.Provider>,
    );
    expect(
      StyleSheet.flatten(screen.getByTestId('screen-scroll-disabled').props.contentContainerStyle),
    ).toMatchObject({ paddingBottom: spacing.xl });

    await render(
      <ScreenScrollView
        testID="screen-scroll-no-provider"
        contentContainerStyle={{ paddingBottom: spacing.xl }}
      />,
    );
    expect(
      StyleSheet.flatten(
        screen.getByTestId('screen-scroll-no-provider').props.contentContainerStyle,
      ),
    ).toMatchObject({ paddingBottom: spacing.xl });
  });
});
