package com.erp.schedule;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.erp.schedule.ScheduleDtos.ClosedDayDto;

/** Jours où le centre est fermé (spec §1) : fériés (calculés) et fermetures décidées par l'admin. Lecture seule. */
@Component
public class ClosureCalendar {

	public static final String HOLIDAY = "HOLIDAY";

	public static final String CLOSURE = "CLOSURE";

	static final String CLOSURE_LABEL = "Fermeture";

	private final ClosureDayRepository closures;

	public ClosureCalendar(ClosureDayRepository closures) {
		this.closures = closures;
	}

	/** Motif de fermeture du jour (« Noël », « Fermeture »), ou vide si le centre est ouvert. */
	@Transactional(readOnly = true)
	public Optional<String> closedReason(LocalDate date) {
		Optional<String> holiday = PublicHolidays.name(date);
		if (holiday.isPresent()) {
			return holiday;
		}
		return closures.existsById(date) ? Optional.of(CLOSURE_LABEL) : Optional.empty();
	}

	public boolean isClosed(LocalDate date) {
		return closedReason(date).isPresent();
	}

	/**
	 * Semaine fermée : tous ses jours ouvrables (lundi → samedi) sont fermés (fériés ou fermetures). Elle ne peut pas
	 * être une semaine de vacances scolaires (spec §1).
	 */
	public boolean weekClosed(LocalDate monday) {
		for (int i = 0; i < 6; i++) {
			if (!isClosed(monday.plusDays(i))) {
				return false;
			}
		}
		return true;
	}

	/** Jours fermés de [from, to[, triés. */
	@Transactional(readOnly = true)
	public List<ClosedDayDto> closedDays(LocalDate from, LocalDate to) {
		List<ClosedDayDto> days = new ArrayList<>();
		for (LocalDate date = from; date.isBefore(to); date = date.plusDays(1)) {
			LocalDate day = date;
			PublicHolidays.name(day).ifPresent(name -> days.add(new ClosedDayDto(day, HOLIDAY, name)));
		}
		closures.findByDayGreaterThanEqualAndDayLessThanOrderByDay(from, to)
			.stream()
			.filter(c -> PublicHolidays.name(c.getDay()).isEmpty())
			.forEach(c -> days.add(new ClosedDayDto(c.getDay(), CLOSURE, CLOSURE_LABEL)));
		days.sort(Comparator.comparing(ClosedDayDto::date));
		return days;
	}

}
