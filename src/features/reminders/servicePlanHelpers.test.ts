import type { TFunction } from 'i18next';

import { createFormatter, defaultPrefs } from '@/lib/format';

import {
  formatPlanInterval,
  formatPlanLastDone,
  formatPlanParts,
  formatPlanRemaining,
} from './servicePlanHelpers';

const t = ((key: string, opts?: Record<string, unknown>) => {
  if (!opts) return key;
  const suffix = Object.entries(opts)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(',');
  return `${key}(${suffix})`;
}) as unknown as TFunction;

describe('servicePlanHelpers', () => {
  const fmt = createFormatter(defaultPrefs, (u) => u);

  it('formats distance, hours, and month intervals', () => {
    expect(
      formatPlanInterval(
        { interval_km: 15000, interval_hours: null, interval_months: 12 },
        fmt,
        'km',
        t,
      ),
    ).toBe(
      'reminders.plan.interval(value=15,000 km reminders.plan.or reminders.plan.intervalMonths(count=12))',
    );
    expect(
      formatPlanInterval(
        { interval_km: null, interval_hours: 100, interval_months: null },
        fmt,
        'km',
        t,
      ),
    ).toBe('reminders.plan.interval(value=100 h)');
  });

  it('formats last done with or without readings and handles null', () => {
    expect(formatPlanLastDone(null, fmt, 'km', t)).toBe('reminders.plan.neverDone');
    expect(
      formatPlanLastDone(
        { date: '2026-03-12', odometer_km: null, hours: null },
        fmt,
        'km',
        t,
      ),
    ).toBe('reminders.plan.lastDone(date=2026-03-12)');
    expect(
      formatPlanLastDone(
        { date: '2026-03-12', odometer_km: 48200, hours: null },
        fmt,
        'km',
        t,
      ),
    ).toBe('reminders.plan.lastDoneAt(date=2026-03-12,reading=48,200 km)');
  });

  it('formats remaining and overdue values', () => {
    expect(
      formatPlanRemaining(
        { remaining_km: 1200, remaining_hours: null, remaining_days: 45 },
        fmt,
        'km',
        t,
      ),
    ).toBe('reminders.plan.remainingKm(value=1,200 km) · reminders.plan.remainingDays(count=45)');
    expect(
      formatPlanRemaining(
        { remaining_km: -350, remaining_hours: null, remaining_days: 0 },
        fmt,
        'km',
        t,
      ),
    ).toBe('reminders.plan.overKm(value=350 km) · reminders.plan.dueToday');
    expect(
      formatPlanRemaining(
        { remaining_km: null, remaining_hours: -5, remaining_days: -3 },
        fmt,
        'km',
        t,
      ),
    ).toBe('reminders.plan.overHours(value=5 h) · reminders.plan.overDays(count=3)');
  });

  it('formats planned parts cleanly', () => {
    expect(formatPlanParts(null, fmt)).toBe('');
    expect(
      formatPlanParts(
        {
          brand: 'Castrol',
          specification: '5W-30 LL',
          quantity_ml: 4500,
          quantity_unit: 'L',
          oem_part_number: '04E 115 561 H',
          aftermarket_part_number: 'MANN W 712/95',
        },
        fmt,
      ),
    ).toBe('Castrol · 5W-30 LL · 4.5 l · 04E 115 561 H · MANN W 712/95');
  });
});
