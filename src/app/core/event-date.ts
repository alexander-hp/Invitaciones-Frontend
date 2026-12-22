// Date-only event values are stored by MongoDB at UTC midnight.
export function isCalendarDate(value: string | Date | undefined): boolean {
  if (!value) return false;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return true;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && /T00:00:00\.000Z$/.test(date.toISOString());
}

export function formatEventDay(value: string | Date | undefined, locale = 'es-MX', options: Intl.DateTimeFormatOptions = { dateStyle: 'full' }): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(locale, isCalendarDate(value) ? { ...options, timeZone: 'UTC' } : options);
}

export function calendarDateRange(value: string, time?: string, durationHours = 4): string {
  const start = new Date(value);
  if (Number.isNaN(start.getTime())) return '';
  if (isCalendarDate(value) && !time) {
    const end = new Date(start.getTime() + 86400000);
    const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');
    return `${day(start)}/${day(end)}`;
  }
  if (isCalendarDate(value) && time && /^\d{2}:\d{2}$/.test(time)) {
    const [hours, minutes] = time.split(':').map(Number);
    if (hours < 24 && minutes < 60) {
      // A date-only value with a separate wall-clock time has no stored timezone.
      start.setUTCHours(hours, minutes);
      const end = new Date(start.getTime() + durationHours * 3600000);
      const floating = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}Z/g, '');
      return `${floating(start)}/${floating(end)}`;
    }
  }
  const end = new Date(start.getTime() + durationHours * 3600000);
  const format = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return `${format(start)}/${format(end)}`;
}
