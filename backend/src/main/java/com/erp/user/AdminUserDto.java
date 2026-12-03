package com.erp.user;

import java.time.OffsetDateTime;

/** Compte vu par l'admin (écran Utilisateurs). */
public record AdminUserDto(Long id, String email, String firstName, String lastName, Role role,
		OffsetDateTime createdAt) {

	static AdminUserDto of(AppUser user) {
		return new AdminUserDto(user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(), user.getRole(),
				user.getCreatedAt());
	}

	public record RoleInput(@jakarta.validation.constraints.NotNull Role role) {
	}

}
