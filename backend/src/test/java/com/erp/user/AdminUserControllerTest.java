package com.erp.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.erp.TestcontainersConfiguration;

/** Écran Utilisateurs (spec, gestion des utilisateurs) : rôles, suppression d'un employé, droits. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class AdminUserControllerTest {

	static final String ADMIN = "admin@exemple.fr";

	static final String EMPLOYEE = "lea.durand@exemple.fr";

	static final String OTHER = "paul.simon@exemple.fr";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	long adminId;

	long employeeId;

	long otherId;

	@BeforeEach
	void setUp() throws Exception {
		adminId = login(ADMIN);
		employeeId = login(EMPLOYEE);
		otherId = login(OTHER);
		jdbc.update("update app_user set role = case when email = ? then 'ADMIN' else 'EMPLOYEE' end", ADMIN);
	}

	@Test
	void reserveAuxAdmins() throws Exception {
		mvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/users").header("X-Dev-User", EMPLOYEE)).andExpect(status().isForbidden());
		role(EMPLOYEE, otherId, "ADMIN").andExpect(status().isForbidden());
		role(null, otherId, "ADMIN").andExpect(status().isUnauthorized());
		mvc.perform(delete("/api/admin/users/" + otherId).header("X-Dev-User", EMPLOYEE))
			.andExpect(status().isForbidden());
		mvc.perform(delete("/api/admin/users/" + otherId)).andExpect(status().isUnauthorized());
		assertThat(count("app_user where id = " + otherId)).isEqualTo(1);
	}

	@Test
	void liste_avecRoleEtPremiereConnexion() throws Exception {
		mvc.perform(get("/api/admin/users").header("X-Dev-User", ADMIN))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$[?(@.email == '" + ADMIN + "')].role").value("ADMIN"))
			.andExpect(jsonPath("$[?(@.email == '" + EMPLOYEE + "')].role").value("EMPLOYEE"))
			.andExpect(jsonPath("$[?(@.email == '" + EMPLOYEE + "')].createdAt").exists());
	}

	@Test
	void passerAdmin_puisRetirer_appliqueTouteDeSuite() throws Exception {
		role(ADMIN, employeeId, "ADMIN").andExpect(status().isOk()).andExpect(jsonPath("$.role").value("ADMIN"));
		// le rôle est relu à chaque requête : nouvel admin tout de suite
		mvc.perform(get("/api/admin/users").header("X-Dev-User", EMPLOYEE)).andExpect(status().isOk());
		role(ADMIN, employeeId, "EMPLOYEE").andExpect(status().isOk()).andExpect(jsonPath("$.role").value("EMPLOYEE"));
		mvc.perform(get("/api/admin/users").header("X-Dev-User", EMPLOYEE)).andExpect(status().isForbidden());
	}

	@Test
	void sonPropreRole_409() throws Exception {
		role(ADMIN, adminId, "EMPLOYEE").andExpect(status().isConflict())
			.andExpect(jsonPath("$.detail", containsString("propre rôle")));
		// un second admin peut retirer le premier (il en reste un)
		role(ADMIN, employeeId, "ADMIN").andExpect(status().isOk());
		role(EMPLOYEE, adminId, "EMPLOYEE").andExpect(status().isOk());
		role(EMPLOYEE, employeeId, "EMPLOYEE").andExpect(status().isConflict());
		jdbc.update("update app_user set role = 'ADMIN' where id = ?", adminId);
	}

	@Test
	void roleInvalide_400_inconnu_404() throws Exception {
		role(ADMIN, otherId, "CHEF").andExpect(status().isBadRequest());
		role(ADMIN, 999999L, "ADMIN").andExpect(status().isNotFound());
	}

	@Test
	void supprimerUnEmploye_supprimeToutesSesDonnees() throws Exception {
		jdbc.update("""
				insert into overtime_request (user_id, work_date, start_time, end_time, hours, credited_hours, reason, status)
				values (?, date '2027-01-09', time '10:00', time '12:00', 2, 2, 'test', 'APPROVED')""", otherId);
		jdbc.update("""
				insert into absence_request (user_id, type, start_date, end_date, hours, status)
				values (?, 'SANS_SOLDE', date '2027-01-11', date '2027-01-11', 7, 'PENDING')""", otherId);
		jdbc.update("insert into balance_adjustment (user_id, hours, reason, created_by) values (?, 3, 'reprise', ?)",
				otherId, adminId);
		assertThat(count("typical_day where user_id = " + otherId)).isEqualTo(14);

		mvc.perform(delete("/api/admin/users/" + otherId).header("X-Dev-User", ADMIN)).andExpect(status().isNoContent());
		for (String table : new String[] { "app_user where id", "typical_day where user_id",
				"overtime_request where user_id", "absence_request where user_id", "balance_adjustment where user_id" }) {
			assertThat(count(table + " = " + otherId)).as(table).isZero();
		}
		mvc.perform(delete("/api/admin/users/" + otherId).header("X-Dev-User", ADMIN)).andExpect(status().isNotFound());
	}

	@Test
	void supprimerUnAdmin_409() throws Exception {
		role(ADMIN, employeeId, "ADMIN").andExpect(status().isOk());
		mvc.perform(delete("/api/admin/users/" + employeeId).header("X-Dev-User", ADMIN))
			.andExpect(status().isConflict())
			.andExpect(jsonPath("$.detail", containsString("retirez-lui d'abord le rôle admin")));
		mvc.perform(delete("/api/admin/users/" + adminId).header("X-Dev-User", ADMIN)).andExpect(status().isConflict());
	}

	@Test
	void ancienAdmin_supprime_sesDecisionsRestentSansAuteur() throws Exception {
		long decided = jdbc.queryForObject("""
				insert into overtime_request (user_id, work_date, start_time, end_time, hours, credited_hours, reason,
				                              status, decided_by, created_by)
				values (?, date '2027-01-09', time '14:00', time '15:00', 1, 1, 'test', 'APPROVED', ?, ?) returning id""",
				Long.class, employeeId, otherId, otherId);
		jdbc.update("insert into balance_adjustment (user_id, hours, reason, created_by) values (?, 1, 'x', ?)",
				employeeId, otherId);

		mvc.perform(delete("/api/admin/users/" + otherId).header("X-Dev-User", ADMIN)).andExpect(status().isNoContent());
		assertThat(jdbc.queryForObject("select decided_by is null and created_by is null from overtime_request where id = ?",
				Boolean.class, decided)).isTrue();
		assertThat(count("balance_adjustment where user_id = " + employeeId + " and created_by is null")).isEqualTo(1);
		jdbc.update("delete from overtime_request where user_id = ?", employeeId);
		jdbc.update("delete from balance_adjustment where user_id = ?", employeeId);
	}

	private long login(String email) throws Exception {
		mvc.perform(get("/api/me").header("X-Dev-User", email)).andExpect(status().isOk());
		return jdbc.queryForObject("select id from app_user where email = ?", Long.class, email);
	}

	private ResultActions role(String user, long userId, String role) throws Exception {
		var request = put("/api/admin/users/" + userId + "/role").contentType(MediaType.APPLICATION_JSON)
			.content("{\"role\": \"" + role + "\"}");
		return mvc.perform(user == null ? request : request.header("X-Dev-User", user));
	}

	private long count(String fromWhere) {
		return jdbc.queryForObject("select count(*) from " + fromWhere, Long.class);
	}

}
