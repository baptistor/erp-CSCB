package com.erp.overtime;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.erp.overtime.OvertimeMajoration.Credit;
import com.erp.overtime.OvertimeMajoration.Item;

/** Majoration des heures sup (spec §2 bis) : paliers selon le contrat, dimanche, absences, arrondi, date d'effet. */
class OvertimeMajorationTest {

	static final LocalDate EFFECTIVE = LocalDate.of(2027, 1, 1);

	/** Semaine du lundi 4 janvier 2027. */
	static final LocalDate TUE = LocalDate.of(2027, 1, 5);

	static final LocalDate WED = LocalDate.of(2027, 1, 6);

	static final LocalDate SUN = LocalDate.of(2027, 1, 10);

	private static Credit one(String contract, LocalDate date, long minutes, long absenceMinutes) {
		Map<Long, Credit> credits = OvertimeMajoration.compute(new BigDecimal(contract),
				List.of(new Item(1L, date, LocalTime.of(18, 0), minutes)), absenceMinutes, EFFECTIVE);
		return credits.get(1L);
	}

	private static BigDecimal h(String value) {
		return new BigDecimal(value);
	}

	@Test
	void contrat23h_10pourcentJusquA2h18_puis25pourcent() {
		// 3 h : 2,3 h × 1,10 + 0,7 h × 1,25 = 3,405 → 3,5
		Credit c = one("23", TUE, 180, 0);
		assertThat(c.hours()).isEqualByComparingTo(h("3.5"));
		assertThat(c.detail()).isEqualTo("2,3 h × 1,10 + 0,7 h × 1,25");
		// 2 h : tout dans le 1er palier, 2,2 h
		assertThat(one("23", TUE, 120, 0).hours()).isEqualByComparingTo(h("2.2"));
	}

	@Test
	void contrat30h_3hA10pourcent_puis25pourcent() {
		// 4 h : 3 × 1,10 + 1 × 1,25 = 4,55 → 4,6
		assertThat(one("30", TUE, 240, 0).hours()).isEqualByComparingTo(h("4.6"));
	}

	@Test
	void contrat32h_35hAtteintesAvant10pourcent_paliersA3h() {
		assertThat(OvertimeMajoration.complementaryLimitMinutes(h("32"))).isEqualByComparingTo(h("180"));
		// 2 h → 2,2 ; 4 h → 3 × 1,10 + 1 × 1,25 (au-delà du plafond : × 1,25, rien n'est refusé) = 4,55 → 4,6
		assertThat(one("32", TUE, 120, 0).hours()).isEqualByComparingTo(h("2.2"));
		assertThat(one("32", TUE, 240, 0).detail()).isEqualTo("3 h × 1,10 + 1 h × 1,25");
	}

	@Test
	void tempsPlein_25pourcentUniforme() {
		assertThat(one("35", TUE, 120, 0).hours()).isEqualByComparingTo(h("2.5"));
		// 37,5 h : 1 h 15 × 1,25 = 1,5625 → 1,6
		Credit c = one("37.5", TUE, 75, 0);
		assertThat(c.hours()).isEqualByComparingTo(h("1.6"));
		assertThat(c.detail()).isEqualTo("1,25 h × 1,25");
	}

	@Test
	void dimanche_toujours50pourcent_memeAvecDesAbsences() {
		// 5,5 h de spectacle : 8,25 → 8,3
		Credit c = one("23", SUN, 330, 600);
		assertThat(c.hours()).isEqualByComparingTo(h("8.3"));
		assertThat(c.detail()).isEqualTo("5,5 h × 1,50");
	}

	@Test
	void absencesDeLaSemaine_compensentSansMajoration() {
		// contrat 23 h, 2 h d'absence, 4 h sup : 2 × 1,00 + 2 × 1,10 = 4,2
		Credit c = one("23", TUE, 240, 120);
		assertThat(c.hours()).isEqualByComparingTo(h("4.2"));
		assertThat(c.detail()).isEqualTo("2 h × 1,00 + 2 h × 1,10");
		// plus d'absence que d'heures sup : aucune majoration
		assertThat(one("35", TUE, 60, 300).hours()).isEqualByComparingTo(h("1.0"));
	}

	@Test
	void arrondiAuDixiemeSuperieur() {
		// 1 h 15 × 1,10 = 1,375 → 1,4
		assertThat(one("30", TUE, 75, 0).hours()).isEqualByComparingTo(h("1.4"));
		// 15 min compensées (× 1,00) : 0,25 → 0,3
		assertThat(one("35", TUE, 15, 60).hours()).isEqualByComparingTo(h("0.3"));
	}

	@Test
	void paliersCumulesDansLOrdreChronologique() {
		// contrat 23 h : mardi 2 h (2,2), puis mercredi 1 h : 18 min restantes à × 1,10, 42 min à × 1,25 → 1,205 → 1,3
		Map<Long, Credit> credits = OvertimeMajoration.compute(h("23"),
				List.of(new Item(2L, WED, LocalTime.of(18, 0), 60), new Item(1L, TUE, LocalTime.of(18, 0), 120)), 0,
				EFFECTIVE);
		assertThat(credits.get(1L).hours()).isEqualByComparingTo(h("2.2"));
		assertThat(credits.get(2L).hours()).isEqualByComparingTo(h("1.3"));
	}

	@Test
	void avantLaDateDEffet_creditEgalALaDuree() {
		Credit c = one("23", LocalDate.of(2026, 12, 30), 75, 0);
		assertThat(c.hours()).isEqualByComparingTo(h("1.25"));
		assertThat(c.detail()).isNull();
	}

}
