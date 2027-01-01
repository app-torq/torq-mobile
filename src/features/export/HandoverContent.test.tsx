import '@/i18n';

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import type { HandoverDocument } from './exportHandover';
import { HandoverContent } from './HandoverContent';

jest.mock('@/auth', () => ({
  useAuth: () => ({ user: null }),
}));

const docs: HandoverDocument[] = [
  {
    kind: 'attachment',
    id: 1,
    section: 'service_logs',
    entry_title: 'Oil change',
    entry_date: '2026-05-02',
    file_name: 'oil-invoice.pdf',
    mime_type: 'application/pdf',
    size_bytes: 2048,
  },
  {
    kind: 'library',
    id: 3,
    section: 'library',
    entry_title: 'Owner manual',
    entry_date: null,
    file_name: 'manual.pdf',
    mime_type: 'application/pdf',
    size_bytes: 10240,
  },
];

describe('HandoverContent', () => {
  it('selects documents and options and passes them to onDownload', async () => {
    const onDownload = jest.fn().mockResolvedValue(undefined);

    const { getByTestId, getByText } = await render(
      <HandoverContent
        documents={docs}
        isLoading={false}
        isError={false}
        error={null}
        onRetry={jest.fn()}
        canViewCosts
        canViewNotes
        hasPhoto
        isOffline={false}
        onDownload={onDownload}
      />,
    );

    expect(getByText('oil-invoice.pdf')).toBeTruthy();
    expect(getByText('manual.pdf')).toBeTruthy();
    expect(getByTestId('handover-selection-summary').props.children).toContain(
      'No documents selected',
    );

    await fireEvent.press(getByTestId('handover-select-all-button'));
    expect(getByTestId('handover-selection-summary').props.children).toContain(
      '2 documents selected',
    );

    await fireEvent(getByTestId('handover-include-costs-switch'), 'valueChange', false);
    await fireEvent.press(getByTestId('handover-download-button'));

    await waitFor(() => expect(onDownload).toHaveBeenCalledTimes(1));
    expect(onDownload).toHaveBeenCalledWith({
      includeCosts: false,
      includeNotes: true,
      includePhoto: true,
      attachmentIds: [1],
      libraryDocumentIds: [3],
    });
  });

  it('allows downloading even when the vehicle has no documents', async () => {
    const onDownload = jest.fn().mockResolvedValue(undefined);

    const { getByTestId, getByText } = await render(
      <HandoverContent
        documents={[]}
        isLoading={false}
        isError={false}
        error={null}
        onRetry={jest.fn()}
        canViewCosts={false}
        canViewNotes={false}
        hasPhoto={false}
        isOffline={false}
        onDownload={onDownload}
      />,
    );

    expect(getByText(/This vehicle has no documents/)).toBeTruthy();
    await fireEvent.press(getByTestId('handover-download-button'));

    await waitFor(() => expect(onDownload).toHaveBeenCalledTimes(1));
    expect(onDownload).toHaveBeenCalledWith({
      includeCosts: false,
      includeNotes: false,
      includePhoto: false,
      attachmentIds: [],
      libraryDocumentIds: [],
    });
  });
});
