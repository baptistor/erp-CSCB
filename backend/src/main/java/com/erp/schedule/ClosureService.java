package com.erp.schedule;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Fermetures du centre décidées par l'admin (spec §1) : jours à venir, hors jours fériés (déjà fermés). */
@Service
public class ClosureService {

	/** Publié quand des jours sont fermés ou rouverts : les heures sup de ces semaines sont recalculées (§2 bis). */
	public record ClosuresChanged(LocalDate from, LocalDate to) {
	}

	private static final java.time.format.DateTimeFormatter DATE_FR = java.time.format.DateTimeFormatter
		.ofPattern("dd/MM/yyyy");

	private final ClosureDayRepository closures;

	private final ApplicationEventPublisher events;

	private final Clock clock;

	private final ClosureCalendar calendar;

	private final SchoolHolidayService holidays;

	public ClosureService(ClosureDayRepository closures, ApplicationEventPublisher events, Clock clock,
			ClosureCalendar calendar, SchoolHolidayService holidays) {
		this.calendar = calendar;
		this.holidays = holidays;
		this.closures = closures;
		this.events = events;
		this.clock = clock;
	}

	@Transactional
	public void update(List<LocalDate> dates, boolean closed) {
		LocalDate today = LocalDate.now(clock);
		for (LocalDate date : dates) {
			if (!date.isAfter(today)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Seuls les jours à venir peuvent être fermés ou rouverts");
			}
			PublicHolidays.name(date).ifPresent(name -> {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Le " + date + " est un jour férié (" + name + ") : déjà fermé, non modifiable");
			});
		}
		for (LocalDate date : dates) {
			if (closed && !closures.existsById(date)) {
				closures.save(new ClosureDay(date));
			}
			else if (!closed) {
				closures.deleteById(date);
			}
		}
		closures.flush();
		// une semaine entièrement fermée ne peut pas être une semaine de vacances scolaires (spec §1)
		if (closed) {
			dates.stream().map(SchoolHolidayService::monday).distinct().sorted().forEach(monday -> {
				if (holidays.isHolidayWeek(monday) && calendar.weekClosed(monday)) {
					throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La semaine du " + monday.format(DATE_FR)
							+ " est une semaine de vacances scolaires : retirez-la d'abord des vacances pour la fermer");
				}
			});
		}
		events.publishEvent(new ClosuresChanged(dates.stream().min(Comparator.naturalOrder()).orElseThrow(),
				dates.stream().max(Comparator.naturalOrder()).orElseThrow()));
	}

}
