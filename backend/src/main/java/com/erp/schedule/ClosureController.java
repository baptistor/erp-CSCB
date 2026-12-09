package com.erp.schedule;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.erp.schedule.ScheduleDtos.ClosedDayDto;
import com.erp.schedule.ScheduleDtos.ClosureInput;

import jakarta.validation.Valid;

/** Jours fermés : lecture pour tous, fermetures de l'admin. */
@RestController
@RequestMapping("/api/closed-days")
public class ClosureController {

	private final ClosureCalendar calendar;

	private final ClosureService service;

	public ClosureController(ClosureCalendar calendar, ClosureService service) {
		this.calendar = calendar;
		this.service = service;
	}

	@GetMapping
	@PreAuthorize("isAuthenticated()")
	public List<ClosedDayDto> list(@RequestParam LocalDate from, @RequestParam LocalDate to) {
		if (!to.isAfter(from) || ChronoUnit.DAYS.between(from, to) > 500) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Période invalide (500 jours max)");
		}
		return calendar.closedDays(from, to);
	}

	@PutMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	public void update(@Valid @RequestBody ClosureInput input) {
		service.update(input.dates(), input.closed());
	}

}
