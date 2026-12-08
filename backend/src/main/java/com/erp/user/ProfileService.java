package com.erp.user;

import java.util.Locale;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Préférences de son propre compte (spec : ma couleur, visible par tous). */
@Service
public class ProfileService {

	private static final Pattern COLOR = Pattern.compile("^#[0-9a-f]{6}$");

	private final AppUserRepository users;

	public ProfileService(AppUserRepository users) {
		this.users = users;
	}

	/** Couleur #rrggbb (minuscules en base) ; null ou vide = couleur automatique. */
	@Transactional
	public UserSummaryDto updateColor(Long userId, String color) {
		String normalized = color == null || color.isBlank() ? null : color.trim().toLowerCase(Locale.ROOT);
		if (normalized != null && !COLOR.matcher(normalized).matches()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Couleur attendue au format #rrggbb");
		}
		AppUser user = users.findById(userId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
		user.setColor(normalized);
		return UserSummaryDto.of(user);
	}

}
