package com.erp.schedule;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

/** Jours fériés calculés (spec §1). */
class PublicHolidaysTest {

	@Test
	void paques() {
		assertThat(PublicHolidays.easter(2026)).isEqualTo(LocalDate.of(2026, 4, 5));
		assertThat(PublicHolidays.easter(2027)).isEqualTo(LocalDate.of(2027, 3, 28));
		assertThat(PublicHolidays.easter(2028)).isEqualTo(LocalDate.of(2028, 4, 16));
	}

	@Test
	void fetesMobilesEtFixes() {
		assertThat(PublicHolidays.name(LocalDate.of(2027, 3, 29))).contains("Lundi de Pâques");
		assertThat(PublicHolidays.name(LocalDate.of(2027, 5, 6))).contains("Ascension");
		assertThat(PublicHolidays.name(LocalDate.of(2027, 5, 17))).contains("Lundi de Pentecôte");
		assertThat(PublicHolidays.name(LocalDate.of(2026, 12, 25))).contains("Noël");
		assertThat(PublicHolidays.name(LocalDate.of(2027, 7, 14))).contains("Fête nationale");
		assertThat(PublicHolidays.name(LocalDate.of(2027, 3, 30))).isEmpty();
	}

}
