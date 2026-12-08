package com.erp.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Configuration utile au front : adresse de support pour signaler un bug (SUPPORT_EMAIL ; vide = pas de bouton). */
@RestController
public class AppConfigController {

	private final String supportEmail;

	public AppConfigController(@Value("${app.support-email:}") String supportEmail) {
		this.supportEmail = supportEmail == null || supportEmail.isBlank() ? null : supportEmail.trim();
	}

	public record AppConfigDto(String supportEmail) {
	}

	@GetMapping("/api/config")
	@PreAuthorize("isAuthenticated()")
	public AppConfigDto config() {
		return new AppConfigDto(supportEmail);
	}

}
