import { DatePipe } from '@angular/common';
import { Inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { isCalendarDate } from './event-date';

@Pipe({ name: 'eventDate' })
export class EventDatePipe implements PipeTransform {
  private readonly datePipe: DatePipe;

  constructor(@Inject(LOCALE_ID) locale: string) {
    this.datePipe = new DatePipe(locale);
  }

  transform(value: string | Date | null | undefined, format = 'mediumDate', timezone?: string, locale?: string): string | null {
    if (!value) return null;
    const calendarDate = isCalendarDate(value);
    return this.datePipe.transform(calendarDate ? new Date(value) : value, format, calendarDate ? 'UTC' : timezone, locale);
  }
}
