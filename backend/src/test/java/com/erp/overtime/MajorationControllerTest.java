package com.erp.overtime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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

import com.erp.TestcontainersConfiguration;
import com.erp.common.TimeConfig;

/**
 * Majoration de bout en bout (spec §2 bis), date d'effet par défaut (1er janvier 2027). « Aujourd'hui » = lundi
 * 4 janvier 2027. Employé à 23 h, journée type par défaut 9h–12h30 / 13h30–17h.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class MajorationControllerTest {

	static final String ADMIN = "admin@exemple.fr";

	static final String USER = "majoration.test@exemple.fr";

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
		jdbc.update("delete from school_holiday_week");
		jdbc.update("update app_user set weekly_hours = 23 where id = ?", userId);
	}

	@Test
	void heuresCreditees_majorees_etSoldeMajore() throws Exception {
		// mardi 18h–21h : 2,3 h × 1,10 + 0,7 h × 1,25 = 3,405 → 3,5
		long id = createdId(overtime("2027-01-05", "18:00", "21:00")
			.andExpect(jsonPath("$.hours").value(3))
			.andExpect(jsonPath("$.creditedHours").value(3.5))
			.andExpect(jsonPath("$.creditDetail").value("2,3 h × 1,10 + 0,7 h × 1,25")));
		json(post("/api/admin/overtime-requests/" + id + "/decision"), "{\"approved\": true}", ADMIN)
			.andExpect(status().isOk());
		mvc.perform(get("/api/me/balance").header("X-Dev-User", USER)).andExpect(jsonPath("$.balance").value(3.5));
	}

	@Test
	void absenceDeLaSemaine_recalculeLesHeuresSup_etAnnulationRetablit() throws Exception {
		long ot = createdId(overtime("2027-01-05", "18:00", "21:00"));
		// 2 h d'absence le mercredi : 2 h compensées (× 1,00) + 1 h × 1,10 = 3,1
		long abs = createdId(json(post("/api/me/absence-requests"), """
				{"type": "SANS_SOLDE", "startDate": "2027-01-06", "endDate": "2027-01-06",
				 "startTime": "09:00", "endTime": "11:00", "comment": null}""", USER));
		credited(ot, "3.10");
		json(post("/api/me/absence-requests/" + abs + "/cancel"), "", USER).andExpect(status().isOk());
		credited(ot, "3.50");
	}

	@Test
	void paliersPartagesDansLaSemaine_etRecalculApresAnnulation() throws Exception {
		long tue = createdId(overtime("2027-01-05", "18:00", "20:00")); // 2,2
		long wed = createdId(overtime("2027-01-06", "18:00", "19:00")); // 18 min × 1,10 + 42 min × 1,25 → 1,3
		credited(tue, "2.20");
		credited(wed, "1.30");
		json(post("/api/me/overtime-requests/" + tue + "/cancel"), "", USER).andExpect(status().isOk());
		credited(wed, "1.10");
	}

	@Test
	void dimanche_50pourcent() throws Exception {
		// 5,5 h (hors pause de midi) : 8,25 → 8,3
		overtime("2027-01-10", "14:00", "19:30").andExpect(jsonPath("$.creditedHours").value(8.3))
			.andExpect(jsonPath("$.creditDetail").value("5,5 h × 1,50"));
	}

	@Test
	void avantLaDateDEffet_pasDeMajoration() throws Exception {
		overtime("2026-12-28", "18:00", "19:15").andExpect(jsonPath("$.creditedHours").value(1.25))
			.andExpect(jsonPath("$.creditDetail").doesNotExist());
	}

	private ResultActions overtime(String date, String start, String end) throws Exception {
		return json(post("/api/me/overtime-requests"), """
				{"date": "%s", "startTime": "%s", "endTime": "%s", "reason": "test"}""".formatted(date, start, end), USER);
	}

	private void credited(long id, String expected) {
		org.assertj.core.api.Assertions
			.assertThat(jdbc.queryForObject("select credited_hours::text from overtime_request where id = ?",
					String.class, id))
			.isEqualTo(expected);
	}

	private ResultActions json(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder builder,
			String body, String user) throws Exception {
		return mvc.perform(builder.contentType(MediaType.APPLICATION_JSON).content(body).header("X-Dev-User", user));
	}

	private long createdId(ResultActions actions) throws Exception {
		actions.andExpect(status().isCreated());
		String body = actions.andReturn().getResponse().getContentAsString();
		return Long.parseLong(body.replaceAll("^\\{\"id\":(\\d+).*$", "$1"));
	}

}
