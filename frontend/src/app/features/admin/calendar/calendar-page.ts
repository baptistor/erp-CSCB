import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SchoolHolidaysAdmin } from '../plannings/school-holidays-admin';

/** /admin/calendrier : vacances scolaires, fermetures du centre et jours fériés, validation à 6 mois (spec §1). */
@Component({
  selector: 'app-calendar-page',
  imports: [SchoolHolidaysAdmin],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Calendrier du centre</h1>
    <app-school-holidays-admin />
  `,
})
export class CalendarPage {}
