import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { VenueClockComponent } from './venue-clock.component';
import { ScheduleListComponent } from './schedule-list.component';

@NgModule({
  imports: [CommonModule, FormsModule, LucideAngularModule],
  declarations: [VenueClockComponent, ScheduleListComponent],
  exports: [VenueClockComponent, ScheduleListComponent]
})
export class EventClockModule {}
