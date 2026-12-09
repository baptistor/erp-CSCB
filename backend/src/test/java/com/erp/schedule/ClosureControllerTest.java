package com.erp.schedule;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.convention.TestBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.erp.TestcontainersConfiguration;
import com.erp.common.TimeConfig;

/**
 * Jours fermés (spec §1) : fériés automatiques, fermetures de l'admin, rien ne s'y pose, et majoration (§2 bis).
 * « Aujourd'hui » = lundi 4 janvier 2027 ; employé à 35 h, journée type 9h–12h30 / 13h30–17h.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class ClosureControllerTest {

	static final String ADMIN = "admin@exemple.fr";

	static final String USER = "fermeture.test@exemple.fr";

	@TestBean
	Clock clock;

	static Clock clock() {
		return Clock.fixed(Instant.parse("2027-01-04T08:00:00Z"), TimeConfig.PARIS);
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	long userId;

	@BeforeEach
	void setUp() throws Exception {
		for (String user : new String[] { ADMIN, USER }) {
			mvc.perform(get("/api/me").header("X-Dev-User", user)).andExpect(status().isOk());
		}
		userId = jdbc.queryForObject("select id from app_user where email = ?", Long.class, USER);
		jdbc.update("delete from overtime_request where user_id = ?", userId);
		jdbc.update("delete from absence_request where user_id = ?", userId);
		jdbc.update("delete from closure_day");
		jdbc.update("delete from school_holiday_week");
		jdbc.update("update app_user set weekly_hours = 35 where id = ?", userId);
	}

	@Test
	void fermetures_reserveesALAdmin() throws Exception {
		mvc.perform(get("/api/closed-days").param("from", "2027-01-01").param("to", "2027-02-01"))
			.andExpect(status().isUnauthorized());
		closures(null, "[\"2027-01-06\"]", true).andExpect(status().isUnauthorized());
		closures(USER, "[\"2027-01-06\"]", true).andExpect(status().isForbidden());
		assertThat(jdbc.queryForObject("select count(*) from closure_day", Long.class)).isZero();
	}

	@Test
	void joursFermes_feriesAutomatiques_etFermeturesDeLAdmin() throws Exception {
		closures(ADMIN, "[\"2027-01-06\", \"2027-01-07\"]", true).andExpect(status().isNoContent());
		mvc.perform(get("/api/closed-days").param("from", "2027-01-01").param("to", "2027-01-08").header("X-Dev-User", USER))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.length()").value(3))
			.andExpect(jsonPath("$[0].date").value("2027-01-01"))
			.andExpect(jsonPath("$[0].kind").value("HOLIDAY"))
			.andExpect(jsonPath("$[0].label").value("Jour de l'an"))
			.andExpect(jsonPath("$[1].kind").value("CLOSURE"))
			.andExpect(jsonPath("$[1].label").value("Fermeture"));
		// rouvrir
		closures(ADMIN, "[\"2027-01-07\"]", false).andExpect(status().isNoContent());
		assertThat(jdbc.queryForObject("select count(*) from closure_day", Long.class)).isEqualTo(1);
	}

	@Test
	void fermeture_jourPasseOuFerie_400() throws Exception {
		closures(ADMIN, "[\"2027-01-04\"]", true).andExpect(status().isBadRequest());
		closures(ADMIN, "[\"2027-03-29\"]", true).andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.detail", containsString("Lundi de Pâques")));
	}

	@Test
	void semaineFermee_etSemaineDeVacances_sExcluent() throws Exception {
		String week = "[\"2027-02-01\", \"2027-02-02\", \"2027-02-03\", \"2027-02-04\", \"2027-02-05\", \"2027-02-06\"]";
		// semaine de vacances : un jour de fermeture (pont) reste possible, la semaine entière non
		mvc.perform(put("/api/school-holiday-weeks/2027-02-01").header("X-Dev-User", ADMIN)).andExpect(status().isNoContent());
		closures(ADMIN, "[\"2027-02-05\"]", true).andExpect(status().isNoContent());
		closures(ADMIN, week, true).andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.detail", containsString("semaine de vacances scolaires")));
		assertThat(jdbc.queryForObject("select count(*) from closure_day", Long.class)).isEqualTo(1);
		// semaine fermée : ne peut pas devenir une semaine de vacances
		closures(ADMIN, "[\"2027-02-08\", \"2027-02-09\", \"2027-02-10\", \"2027-02-11\", \"2027-02-12\", \"2027-02-13\"]", true)
			.andExpect(status().isNoContent());
		mvc.perform(put("/api/school-holiday-weeks/2027-02-08").header("X-Dev-User", ADMIN))
			.andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.detail", containsString("est fermée")));
	}

	@Test
	void planning_pasDeJourneeTypeUnJourFerme() throws Exception {
		closures(ADMIN, "[\"2027-01-06\"]", true).andExpect(status().isNoContent());
		mvc.perform(get("/api/planning").param("from", "2027-01-04").param("to", "2027-01-11").header("X-Dev-User", USER))
			.andExpect(jsonPath("$.closedDays[0].date").value("2027-01-06"))
			.andExpect(jsonPath("$.days[?(@.userId == " + userId + " && @.date == '2027-01-06')]").isEmpty())
			.andExpect(jsonPath("$.days[?(@.userId == " + userId + " && @.date == '2027-01-05')]").isNotEmpty());
	}

	@Test
	void rienNeSePoseUnJourFerme() throws Exception {
		// heures sup un jour férié (1er janvier, dans la fenêtre J−31)
		overtime("2027-01-01", "18:00", "19:00").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.detail", containsString("Le centre est fermé le 01/01/2027 (Jour de l'an)")));
		// absence un jour de fermeture
		closures(ADMIN, "[\"2027-01-06\"]", true).andExpect(status().isNoContent());
		absence("2027-01-06", "2027-01-06").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.detail", containsString("fermé")));
		// sur plusieurs jours, le jour fermé ne compte pas : mardi + jeudi = 2 × 7 h
		absence("2027-01-05", "2027-01-07").andExpect(status().isCreated()).andExpect(jsonPath("$.hours").value(21 - 7));
	}

	@Test
	void majoration_lesJoursFermesCompensentLesHeuresSup_etRecalculALaReouverture() throws Exception {
		long id = createdId(overtime("2027-01-05", "18:00", "20:00"));
		credited(id, "2.50"); // 2 h × 1,25
		closures(ADMIN, "[\"2027-01-07\"]", true).andExpect(status().isNoContent());
		credited(id, "2.00"); // compensées par les 7 h du jeudi fermé : × 1,00
		closures(ADMIN, "[\"2027-01-07\"]", false).andExpect(status().isNoContent());
		credited(id, "2.50");
	}

	private ResultActions closures(String user, String dates, boolean closed) throws Exception {
		MockHttpServletRequestBuilder request = put("/api/closed-days").contentType(MediaType.APPLICATION_JSON)
			.content("{\"dates\": " + dates + ", \"closed\": " + closed + "}");
		return mvc.perform(user == null ? request : request.header("X-Dev-User", user));
	}

	private ResultActions overtime(String date, String start, String end) throws Exception {
		return mvc.perform(post("/api/me/overtime-requests").contentType(MediaType.APPLICATION_JSON)
			.content("{\"date\": \"%s\", \"startTime\": \"%s\", \"endTime\": \"%s\", \"reason\": \"test\"}"
				.formatted(date, start, end))
			.header("X-Dev-User", USER));
	}

	private ResultActions absence(String start, String end) throws Exception {
		return mvc.perform(post("/api/me/absence-requests").contentType(MediaType.APPLICATION_JSON)
			.content("{\"type\": \"SANS_SOLDE\", \"startDate\": \"%s\", \"endDate\": \"%s\", \"startTime\": null, \"endTime\": null}"
				.formatted(start, end))
			.header("X-Dev-User", USER));
	}

	private void credited(long id, String expected) {
		assertThat(jdbc.queryForObject("select credited_hours::text from overtime_request where id = ?", String.class, id))
			.isEqualTo(expected);
	}

	private long createdId(ResultActions actions) throws Exception {
		actions.andExpect(status().isCreated());
		String body = actions.andReturn().getResponse().getContentAsString();
		return Long.parseLong(body.replaceAll("^\\{\"id\":(\\d+).*$", "$1"));
	}

}
