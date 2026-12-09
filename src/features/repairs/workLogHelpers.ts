import type { components } from '@/api/schema';

type Attachment = components['schemas']['Attachment'];

/**
 * Parses a work log duration input (whole minutes, 1–1440).
 * Returns `null` when blank, the integer when valid, or `undefined` when invalid.
 */
export function parseWorkLogDuration(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^\d+$/.test(trimmed)) return undefined;
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 1 || value > 1440) return undefined;
  return value;
}

/**
 * Returns image attachments linked to a specific work log entry.
 */
export function workLogEntryImages(
  attachments: readonly Attachment[],
  entryId: number,
): Attachment[] {
  return attachments.filter(
    (a) => a.work_log_entry_id === entryId && a.mime_type.startsWith('image/'),
  );
}
