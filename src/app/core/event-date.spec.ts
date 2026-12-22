import { calendarDateRange, formatEventDay, isCalendarDate } from './event-date';

describe('event calendar dates', () => {
  it('preserves a date-only event regardless of the viewer timezone', () => {
    expect(formatEventDay('2027-02-14T00:00:00.000Z', 'en-US')).toBe('Sunday, February 14, 2027');
    expect(formatEventDay('2027-02-14', 'en-US')).toBe('Sunday, February 14, 2027');
    expect(isCalendarDate('2027-02-14T18:00:00.000Z')).toBeFalse();
  });

  it('exports date-only events to the calendar as one all-day event', () => {
    expect(calendarDateRange('2027-02-14T00:00:00.000Z')).toBe('20270214/20270215');
    expect(calendarDateRange('2027-02-14T00:00:00.000Z', '18:00')).toBe('20270214T180000/20270214T220000');
    expect(calendarDateRange('2027-02-14T18:00:00.000Z', '12:00')).toBe('20270214T180000Z/20270214T220000Z');
    expect(calendarDateRange('invalid')).toBe('');
  });
});
