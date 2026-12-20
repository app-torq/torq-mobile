import { detectStateTransitions, planReminderNotifications, type Reminder } from './scheduler';

function makeReminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: 1,
    vehicle_id: 10,
    title: 'Oil change',
    service_category_id: 1,
    inspection_type_id: null,
    interval_km: 15000,
    interval_months: 12,
    interval_days: null,
    interval_hours: null,
    hour_meter_id: null,
    last_done_hours: null,
    last_done_unknown: false,
    lead_days: 14,
    lead_km: 1000,
    lead_hours: null,
    next_due_date: '2026-12-30',
    next_due_km: 65000,
    next_due_hours: null,
    paused: false,
    remaining_days: 24,
    remaining_km: 5000,
    remaining_hours: null,
    start_date: '2025-12-30',
    start_odometer_km: 50000,
    start_hours: null,
    state: 'upcoming',
    state_trigger: 'time',
    baseline: {
      date: '2025-12-30',
      odometer_km: 50000,
      hours: null,
      source: 'service_log',
    },
    ...overrides,
  };
}

describe('planReminderNotifications', () => {
  const vehicles = new Map([[10, '2019 BMW 320d']]);

  it('schedules due_soon (lead_days before) and overdue (on due date) triggers', () => {
    const now = new Date(2026, 11, 6, 8, 0, 0); // 2026-12-06 08:00
    const planned = planReminderNotifications([makeReminder()], vehicles, {
      now,
      defaultLeadDays: 7,
      notifyHour: 9,
    });

    expect(planned).toHaveLength(2);
    expect(planned[0]).toMatchObject({
      identifier: 'torq-rem-1-due_soon',
      kind: 'due_soon',
      reminderTitle: 'Oil change',
      vehicleName: '2019 BMW 320d',
    });
    expect(planned[0]?.triggerDate.getFullYear()).toBe(2026);
    expect(planned[0]?.triggerDate.getMonth()).toBe(11); // Dec
    expect(planned[0]?.triggerDate.getDate()).toBe(16); // 30 - 14
    expect(planned[0]?.triggerDate.getHours()).toBe(9);

    expect(planned[1]).toMatchObject({
      identifier: 'torq-rem-1-overdue',
      kind: 'overdue',
    });
    expect(planned[1]?.triggerDate.getDate()).toBe(30);
  });

  it('falls back to defaultLeadDays when reminder.lead_days is null', () => {
    const now = new Date(2026, 11, 6, 8, 0, 0);
    const planned = planReminderNotifications(
      [makeReminder({ lead_days: null })],
      vehicles,
      { now, defaultLeadDays: 7 },
    );

    expect(planned).toHaveLength(2);
    expect(planned[0]?.triggerDate.getDate()).toBe(23); // 30 - 7
  });

  it('skips paused reminders, km-only reminders without next_due_date, and past dates', () => {
    const now = new Date(2026, 11, 20, 12, 0, 0); // 2026-12-20 (past due_soon 12-16, before overdue 12-30)
    const reminders = [
      makeReminder({ id: 1, paused: true }),
      makeReminder({ id: 2, next_due_date: null }),
      makeReminder({ id: 3, next_due_date: '2026-12-01' }), // fully in the past
      makeReminder({ id: 4, next_due_date: '2026-12-30', lead_days: 14 }), // only overdue is future
    ];

    const planned = planReminderNotifications(reminders, vehicles, {
      now,
      defaultLeadDays: 14,
    });

    expect(planned).toHaveLength(1);
    expect(planned[0]).toMatchObject({
      identifier: 'torq-rem-4-overdue',
      kind: 'overdue',
    });
  });
});

describe('detectStateTransitions', () => {
  it('detects transitions into due_soon and overdue while ignoring unchanged or paused reminders', () => {
    const prev = {
      1: 'upcoming',
      2: 'due_soon',
      3: 'overdue',
      4: 'upcoming',
      5: 'upcoming',
    };

    const current = [
      makeReminder({ id: 1, state: 'due_soon' }), // transitioned!
      makeReminder({ id: 2, state: 'overdue' }), // transitioned!
      makeReminder({ id: 3, state: 'overdue' }), // unchanged
      makeReminder({ id: 4, state: 'due_soon', paused: true }), // paused
      makeReminder({ id: 5, state: 'upcoming' }), // unchanged
      makeReminder({ id: 6, state: 'overdue' }), // brand new (no prev state)
    ];

    const transitioned = detectStateTransitions(prev, current);
    expect(transitioned.map((r) => r.id)).toEqual([1, 2]);
  });
});
