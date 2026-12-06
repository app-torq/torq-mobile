import type { components } from '@/api/schema';

export type Reminder = components['schemas']['Reminder'];

export const REMINDER_CHANNEL_ID = 'reminders';

export interface PlannedNotification {
  identifier: string;
  reminderId: number;
  vehicleId: number;
  kind: 'due_soon' | 'overdue';
  triggerDate: Date;
  reminderTitle: string;
  vehicleName: string;
  dueDateIso: string;
}

export interface PlanOptions {
  now: Date;
  defaultLeadDays: number;
  /** Local hour of day (0-23) to deliver date-based reminder notifications. Defaults to 9. */
  notifyHour?: number;
}

function parseLocalDateAtHour(isoDate: string, hour: number): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const date = new Date(year, month, day, hour, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

function subtractDays(date: Date, days: number): Date {
  const out = new Date(date.getTime());
  out.setDate(out.getDate() - days);
  return out;
}

/**
 * Pure planner that derives future local notifications (due_soon and overdue)
 * from time-based reminders. Skips paused reminders and past dates.
 */
export function planReminderNotifications(
  reminders: readonly Reminder[],
  vehicleNames: ReadonlyMap<number, string>,
  options: PlanOptions,
): PlannedNotification[] {
  const hour = options.notifyHour ?? 9;
  const planned: PlannedNotification[] = [];

  for (const rem of reminders) {
    if (rem.paused || !rem.next_due_date) continue;

    const dueDate = parseLocalDateAtHour(rem.next_due_date, hour);
    if (!dueDate) continue;

    const vehicleName = vehicleNames.get(rem.vehicle_id) ?? `#${rem.vehicle_id}`;
    const leadDays =
      rem.lead_days !== null && rem.lead_days > 0 ? rem.lead_days : options.defaultLeadDays;

    if (leadDays > 0) {
      const dueSoonDate = subtractDays(dueDate, leadDays);
      if (dueSoonDate.getTime() > options.now.getTime()) {
        planned.push({
          identifier: `torq-rem-${rem.id}-due_soon`,
          reminderId: rem.id,
          vehicleId: rem.vehicle_id,
          kind: 'due_soon',
          triggerDate: dueSoonDate,
          reminderTitle: rem.title,
          vehicleName,
          dueDateIso: rem.next_due_date,
        });
      }
    }

    if (dueDate.getTime() > options.now.getTime()) {
      planned.push({
        identifier: `torq-rem-${rem.id}-overdue`,
        reminderId: rem.id,
        vehicleId: rem.vehicle_id,
        kind: 'overdue',
        triggerDate: dueDate,
        reminderTitle: rem.title,
        vehicleName,
        dueDateIso: rem.next_due_date,
      });
    }
  }

  planned.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
  return planned;
}

/**
 * Detects non-paused reminders whose state transitioned to `due_soon` or `overdue`
 * since the previous refresh (used for best-effort km/hour reminder notifications).
 */
export function detectStateTransitions(
  previousStates: Readonly<Record<number, string>>,
  reminders: readonly Reminder[],
): Reminder[] {
  const transitioned: Reminder[] = [];

  for (const rem of reminders) {
    if (rem.paused) continue;
    const prev = previousStates[rem.id];
    if (prev === undefined) continue;
    if (prev === rem.state) continue;

    if (
      (rem.state === 'due_soon' && prev === 'upcoming') ||
      (rem.state === 'overdue' && prev !== 'overdue')
    ) {
      transitioned.push(rem);
    }
  }

  return transitioned;
}
