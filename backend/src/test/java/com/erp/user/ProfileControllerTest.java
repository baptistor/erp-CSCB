package com.erp.user;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.erp.TestcontainersConfiguration;

/** Ma couleur (visible par tous) et configuration du front (adresse de support). */
@SpringBootTest(properties = "app.support-email=support@exemple.fr")
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class ProfileControllerTest {

	static final String USER = "couleur.test@exemple.fr";

	@Autowired
	MockMvc mvc;

	@Test
	void maCouleur_visibleParTous_etRetourAuto() throws Exception {
		color(USER, "\"#3A7BD5\"").andExpect(status().isOk()).andExpect(jsonPath("$.color").value("#3a7bd5"));
		mvc.perform(get("/api/users").header("X-Dev-User", "autre.collegue@exemple.fr"))
			.andExpect(jsonPath("$[?(@.email == '" + USER + "')].color").value("#3a7bd5"));
		color(USER, "null").andExpect(status().isOk()).andExpect(jsonPath("$.color").doesNotExist());
	}

	@Test
	void couleurInvalide_400_anonyme_401() throws Exception {
		color(USER, "\"bleu\"").andExpect(status().isBadRequest());
		color(USER, "\"#12345\"").andExpect(status().isBadRequest());
		color(null, "\"#123456\"").andExpect(status().isUnauthorized());
	}

	@Test
	void config_adresseDeSupport() throws Exception {
		mvc.perform(get("/api/config")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/config").header("X-Dev-User", USER))
			.andExpect(status().isOk())
			.andExpect(jsonPath("$.supportEmail").value("support@exemple.fr"));
	}

	private ResultActions color(String user, String value) throws Exception {
		var request = put("/api/me/color").contentType(MediaType.APPLICATION_JSON).content("{\"color\": " + value + "}");
		return mvc.perform(user == null ? request : request.header("X-Dev-User", user));
	}

}
