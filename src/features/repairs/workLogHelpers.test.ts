import type { components } from '@/api/schema';

import { parseWorkLogDuration, workLogEntryImages } from './workLogHelpers';

type Attachment = components['schemas']['Attachment'];

describe('workLogHelpers', () => {
  it('parses valid durations, blank as null, and rejects invalid values', () => {
    expect(parseWorkLogDuration('')).toBeNull();
    expect(parseWorkLogDuration('   ')).toBeNull();
    expect(parseWorkLogDuration('45')).toBe(45);
    expect(parseWorkLogDuration('1')).toBe(1);
    expect(parseWorkLogDuration('1440')).toBe(1440);
    expect(parseWorkLogDuration('0')).toBeUndefined();
    expect(parseWorkLogDuration('1441')).toBeUndefined();
    expect(parseWorkLogDuration('-10')).toBeUndefined();
    expect(parseWorkLogDuration('12.5')).toBeUndefined();
    expect(parseWorkLogDuration('abc')).toBeUndefined();
  });

  it('filters image attachments belonging to a specific work log entry', () => {
    const attachments: Attachment[] = [
      { id: 1, mime_type: 'image/jpeg', work_log_entry_id: 5 } as Attachment,
      { id: 2, mime_type: 'application/pdf', work_log_entry_id: 5 } as Attachment,
      { id: 3, mime_type: 'image/png', work_log_entry_id: 6 } as Attachment,
      { id: 4, mime_type: 'image/jpeg', work_log_entry_id: null } as Attachment,
    ];
    expect(workLogEntryImages(attachments, 5).map((a) => a.id)).toEqual([1]);
  });
});
