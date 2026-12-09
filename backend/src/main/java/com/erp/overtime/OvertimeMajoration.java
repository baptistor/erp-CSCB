package com.erp.overtime;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Majoration des heures sup d'une semaine (spec §2 bis), calcul pur. Pour les heures travaillées à partir de la date
 * d'effet : dimanche × 1,50 ; les absences de la semaine compensent d'abord autant d'heures sup sans majoration ;
 * ensuite, contrat ≥ 35 h : × 1,25 ; contrat < 35 h : × 1,10 jusqu'à min(10 % du contrat, 35 h − contrat), puis
 * × 1,25. Crédit arrondi au dixième supérieur, par demande. Avant la date d'effet : crédit = durée.
 */
public final class OvertimeMajoration {

	static final BigDecimal FULL_TIME = BigDecimal.valueOf(35);

	static final BigDecimal NONE = new BigDecimal("1.00");

	static final BigDecimal COMPLEMENTARY = new BigDecimal("1.10");

	static final BigDecimal OVERTIME = new BigDecimal("1.25");

	static final BigDecimal SUNDAY = new BigDecimal("1.50");

	private static final BigDecimal SIXTY = BigDecimal.valueOf(60);

	/** Une heure sup de la semaine : identifiant, date, début (ordre chronologique) et durée en minutes. */
	public record Item(Long id, LocalDate date, LocalTime start, long minutes) {
	}

	/** Heures créditées et détail (« 1 h × 1,10 + 0,5 h × 1,25 », null sans majoration). */
	public record Credit(BigDecimal hours, String detail) {
	}

	private OvertimeMajoration() {
	}

	/**
	 * @param contract contrat hebdomadaire (heures)
	 * @param items heures sup en attente / acceptées de la semaine
	 * @param absenceMinutes minutes d'absence de la semaine (jours à partir de la date d'effet)
	 * @param effectiveFrom date d'effet de la majoration
	 */
	public static Map<Long, Credit> compute(BigDecimal contract, List<Item> items, long absenceMinutes,
			LocalDate effectiveFrom) {
		BigDecimal tier1 = complementaryLimitMinutes(contract);
		BigDecimal offset = BigDecimal.valueOf(absenceMinutes);
		BigDecimal used = BigDecimal.ZERO;
		Map<Long, Credit> credits = new HashMap<>();
		List<Item> sorted = new ArrayList<>(items);
		sorted.sort(Comparator.comparing(Item::date).thenComparing(Item::start));
		for (Item item : sorted) {
			BigDecimal minutes = BigDecimal.valueOf(item.minutes());
			if (item.date().isBefore(effectiveFrom)) {
				credits.put(item.id(), new Credit(minutes.divide(SIXTY, 2, RoundingMode.HALF_UP), null));
				continue;
			}
			List<BigDecimal[]> segments = new ArrayList<>();
			if (item.date().getDayOfWeek() == DayOfWeek.SUNDAY) {
				segments.add(new BigDecimal[] { minutes, SUNDAY });
			}
			else {
				BigDecimal remaining = minutes;
				BigDecimal compensated = remaining.min(offset);
				offset = offset.subtract(compensated);
				remaining = remaining.subtract(compensated);
				BigDecimal complementary = remaining.min(tier1.subtract(used).max(BigDecimal.ZERO));
				used = used.add(complementary);
				remaining = remaining.subtract(complementary);
				used = used.add(remaining);
				segments.add(new BigDecimal[] { compensated, NONE });
				segments.add(new BigDecimal[] { complementary, COMPLEMENTARY });
				segments.add(new BigDecimal[] { remaining, OVERTIME });
			}
			credits.put(item.id(), credit(segments));
		}
		return credits;
	}

	/** Minutes majorées à × 1,10 pour un temps partiel : min(10 % du contrat, 35 h − contrat) ; 0 à temps plein. */
	static BigDecimal complementaryLimitMinutes(BigDecimal contract) {
		if (contract.compareTo(FULL_TIME) >= 0) {
			return BigDecimal.ZERO;
		}
		BigDecimal tenth = contract.multiply(SIXTY).divide(BigDecimal.TEN, 6, RoundingMode.HALF_UP);
		return tenth.min(FULL_TIME.subtract(contract).multiply(SIXTY));
	}

	private static Credit credit(List<BigDecimal[]> segments) {
		BigDecimal total = BigDecimal.ZERO;
		List<String> parts = new ArrayList<>();
		for (BigDecimal[] segment : segments) {
			if (segment[0].signum() <= 0) {
				continue;
			}
			total = total.add(segment[0].multiply(segment[1]));
			parts.add(format(segment[0].divide(SIXTY, 4, RoundingMode.HALF_UP)) + " h × "
					+ segment[1].toPlainString().replace('.', ','));
		}
		BigDecimal hours = total.divide(SIXTY, 6, RoundingMode.HALF_UP).setScale(1, RoundingMode.CEILING);
		return new Credit(hours, String.join(" + ", parts));
	}

	/** 1,5 / 2 / 0,75 (pas de zéros inutiles, virgule décimale). */
	static String format(BigDecimal hours) {
		return hours.stripTrailingZeros().toPlainString().replace('.', ',');
	}

}
