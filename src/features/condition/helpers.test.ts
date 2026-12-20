import {
  areaLabel,
  type Attachment,
  type ConditionMeasurements,
  formKeysFor,
  isMeasurementInRange,
  normalizeRating,
  presentIn,
  ratingLabel,
  ratingTone,
  splitFindingAttachments,
  treadKeysFor,
} from './helpers';

const emptyMeasurements: ConditionMeasurements = {
  tread_front_left_mm: null,
  tread_front_right_mm: null,
  tread_rear_left_mm: null,
  tread_rear_right_mm: null,
  tread_front_mm: null,
  tread_rear_mm: null,
  pad_front_mm: null,
  pad_rear_mm: null,
  disc_front_mm: null,
  disc_rear_mm: null,
};

function makeAttachment(overrides: Partial<Attachment>): Attachment {
  return {
    id: 1,
    original_name: 'photo.jpg',
    mime_type: 'image/jpeg',
    size_bytes: 1024,
    caption: '',
    work_log_entry_id: null,
    phase: null,
    url: '/api/v1/attachments/1',
    created_at: '2026-12-20T10:00:00Z',
    ...overrides,
  };
}

describe('condition helpers', () => {
  it('picks two tread fields for motorcycles and four for cars', () => {
    expect(treadKeysFor('motorcycle')).toEqual(['tread_front_mm', 'tread_rear_mm']);
    expect(treadKeysFor('car')).toEqual([
      'tread_front_left_mm',
      'tread_front_right_mm',
      'tread_rear_left_mm',
      'tread_rear_right_mm',
    ]);
    expect(formKeysFor('motorcycle')).toEqual([
      'tread_front_mm',
      'tread_rear_mm',
      'pad_front_mm',
      'pad_rear_mm',
      'disc_front_mm',
      'disc_rear_mm',
    ]);
  });

  it('filters present measurements by group', () => {
    const m: ConditionMeasurements = {
      ...emptyMeasurements,
      tread_front_left_mm: 5.5,
      pad_front_mm: 8.0,
      disc_rear_mm: 24.5,
    };
    expect(presentIn(m, 'tread').map((d) => d.key)).toEqual(['tread_front_left_mm']);
    expect(presentIn(m, 'pad').map((d) => d.key)).toEqual(['pad_front_mm']);
    expect(presentIn(m, 'disc').map((d) => d.key)).toEqual(['disc_rear_mm']);
  });

  it('validates measurement ranges per group', () => {
    expect(isMeasurementInRange(0, 'tread')).toBe(true);
    expect(isMeasurementInRange(50, 'tread')).toBe(true);
    expect(isMeasurementInRange(50.1, 'tread')).toBe(false);
    expect(isMeasurementInRange(-0.1, 'pad')).toBe(false);
    expect(isMeasurementInRange(100, 'disc')).toBe(true);
    expect(isMeasurementInRange(100.1, 'disc')).toBe(false);
    expect(isMeasurementInRange(Number.NaN, 'disc')).toBe(false);
  });

  it('normalizes ratings and handles unknown values safely', () => {
    expect(normalizeRating('good')).toBe('good');
    expect(normalizeRating('poor')).toBe('poor');
    expect(normalizeRating('unknown_value')).toBe('not_checked');

    expect(ratingTone('good')).toBe('success');
    expect(ratingTone('fair')).toBe('warning');
    expect(ratingTone('poor')).toBe('danger');
    expect(ratingTone('not_checked')).toBe('neutral');
    expect(ratingTone('mystery')).toBe('neutral');

    const t = (key: string) => `t:${key}`;
    expect(areaLabel('brakes', t)).toBe('t:condition.areas.brakes');
    expect(areaLabel('future_area', t)).toBe('future_area');
    expect(ratingLabel('fair', t)).toBe('t:condition.ratings.fair');
    expect(ratingLabel('future_rating', t)).toBe('future_rating');
  });

  it('splits finding attachments into before and after phases', () => {
    const a1 = makeAttachment({ id: 1, phase: 'before' });
    const a2 = makeAttachment({ id: 2, phase: 'after' });
    const a3 = makeAttachment({ id: 3, phase: null });
    const split = splitFindingAttachments([a1, a2, a3]);
    expect(split.before.map((a) => a.id)).toEqual([1, 3]);
    expect(split.after.map((a) => a.id)).toEqual([2]);
  });
});
