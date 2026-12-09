package com.erp.schedule;

import java.time.LocalDate;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Jour de fermeture du centre décidé par l'admin. */
@Entity
@Table(name = "closure_day")
public class ClosureDay {

	@Id
	private LocalDate day;

	protected ClosureDay() {
	}

	ClosureDay(LocalDate day) {
		this.day = day;
	}

	LocalDate getDay() {
		return day;
	}

}
