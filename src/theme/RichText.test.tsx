import { render } from '@testing-library/react-native';
import React from 'react';

import { RichText } from './RichText';

jest.mock('@/auth', () => ({
  useAuth: () => ({ instance: null, serverInfo: null }),
}));

describe('RichText', () => {
  it('renders plain text literally when markdown is disabled', async () => {
    const { getByText } = await render(
      <RichText text="**bold** and `code`" markdown={false} />,
    );
    expect(getByText('**bold** and `code`')).toBeTruthy();
  });

  it('renders formatted blocks and lists when markdown is enabled', async () => {
    const { getByText, queryByText } = await render(
      <RichText
        text={'Check **torque** (`25 Nm`)\n- Front\n- Rear\n```\nP0300\n```'}
        markdown={true}
      />,
    );
    expect(queryByText('**torque**')).toBeNull();
    expect(getByText('torque')).toBeTruthy();
    expect(getByText('25 Nm')).toBeTruthy();
    expect(getByText('Front')).toBeTruthy();
    expect(getByText('Rear')).toBeTruthy();
    expect(getByText('P0300')).toBeTruthy();
  });
});
