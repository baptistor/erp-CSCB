package com.erp.overtime;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.erp.common.RequestStatus;
import com.erp.leave.AbsenceRequest;
import com.erp.leave.AbsenceRequestRepository;
import com.erp.overtime.OvertimeMajoration.Credit;
import com.erp.overtime.OvertimeMajoration.Item;
import com.erp.schedule.ClosureCalendar;
import com.erp.schedule.ClosureService.ClosuresChanged;
import com.erp.schedule.ScheduleService;
import com.erp.schedule.TimeRange;
import com.erp.user.AppUser;
import com.erp.user.AppUserRepository;

/**
 * Recalcule les heures créditées (majoration, spec §2 bis) des heures sup d'une semaine, à chaque changement d'une
 * heure sup ou d'une absence de cette semaine.
 */
@Service
public class OvertimeCreditService {

	private static final Set<RequestStatus> ACTIVE = Set.of(RequestStatus.PENDING, RequestStatus.APPROVED);

	private final OvertimeRequestRepository overtimes;

	private final AbsenceRequestRepository absences;

	private final ScheduleService schedules;

	private final AppUserRepository users;

	private final LocalDate effectiveFrom;

	private final ClosureCalendar closures;

	public OvertimeCreditService(OvertimeRequestRepository overtimes, AbsenceRequestRepository absences,
			ScheduleService schedules, AppUserRepository users, ClosureCalendar closures,
			@Value("${app.overtime.majoration-from:2027-01-01}") LocalDate effectiveFrom) {
		this.closures = closures;
		this.overtimes = overtimes;
		this.absences = absences;
		this.schedules = schedules;
		this.users = users;
		this.effectiveFrom = effectiveFrom;
	}

	/** Recalcule toutes les semaines (lundi → dimanche) touchées par [from, to]. */
	@Transactional
	public void recalculate(Long userId, LocalDate from, LocalDate to) {
		for (LocalDate monday = monday(from); !monday.isAfter(to); monday = monday.plusWeeks(1)) {
			recalculateWeek(userId, monday);
		}
	}

	private void recalculateWeek(Long userId, LocalDate monday) {
		LocalDate sunday = monday.plusDays(6);
		AppUser user = users.findById(userId).orElse(null);
		if (user == null) {
			return;
		}
		List<OvertimeRequest> week = overtimes.findBetween(userId, monday, sunday, ACTIVE);
		if (week.isEmpty()) {
			return;
		}
		List<Item> items = week.stream()
			.map(o -> new Item(o.getId(), o.getWorkDate(), o.getStartTime(),
					new TimeRange(o.getStartTime(), o.getEndTime()).minutes()))
			.toList();
		Map<Long, Credit> credits = OvertimeMajoration.compute(user.getWeeklyHours(), items,
				absenceMinutes(userId, monday, sunday) + closedMinutes(userId, monday, sunday), effectiveFrom);
		for (OvertimeRequest o : week) {
			Credit credit = credits.get(o.getId());
			o.credit(credit.hours(), credit.detail());
		}
	}

	/** Minutes d'absence (en attente / acceptées) de la semaine, sur les jours à partir de la date d'effet. */
	private long absenceMinutes(Long userId, LocalDate monday, LocalDate sunday) {
		long minutes = 0;
		for (AbsenceRequest a : absences.findOverlapping(userId, monday, sunday, ACTIVE)) {
			if (!a.isFullDays()) {
				if (!a.getStartDate().isBefore(effectiveFrom)) {
					minutes += a.getHours().multiply(BigDecimal.valueOf(60)).longValue();
				}
				continue;
			}
			LocalDate first = max(max(a.getStartDate(), monday), effectiveFrom);
			LocalDate last = a.getEndDate().isBefore(sunday) ? a.getEndDate() : sunday;
			for (LocalDate day = first; !day.isAfter(last); day = day.plusDays(1)) {
				minutes += schedules.plannedRanges(userId, day).stream().mapToLong(TimeRange::minutes).sum();
			}
		}
		return minutes;
	}

	/**
	 * Heures de la journée type « perdues » les jours fermés de la semaine (fériés, fermetures), à partir de la date
	 * d'effet : elles compensent les heures sup comme des absences (spec §2 bis).
	 */
	private long closedMinutes(Long userId, LocalDate monday, LocalDate sunday) {
		long minutes = 0;
		for (LocalDate day = max(monday, effectiveFrom); !day.isAfter(sunday); day = day.plusDays(1)) {
			if (closures.isClosed(day)) {
				minutes += schedules.scheduledRanges(userId, day).stream().mapToLong(TimeRange::minutes).sum();
			}
		}
		return minutes;
	}

	/** Fermetures modifiées par l'admin : recalcul des semaines concernées pour tous les employés qui y ont des heures sup. */
	@EventListener
	public void onClosuresChanged(ClosuresChanged event) {
		overtimes.findPlaced(ACTIVE, monday(event.from()), event.to().plusDays(7))
			.stream()
			.map(OvertimeRequest::getUserId)
			.distinct()
			.forEach(userId -> recalculate(userId, event.from(), event.to()));
	}

	private static LocalDate max(LocalDate a, LocalDate b) {
		return a.isAfter(b) ? a : b;
	}

	private static LocalDate monday(LocalDate date) {
		return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
	}

}
