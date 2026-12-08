package com.erp.user;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.erp.auth.AuthenticatedUser;

@RestController
@RequestMapping("/api/me")
public class MeController {

	private final AppUserRepository users;

	private final ProfileService profiles;

	public MeController(AppUserRepository users, ProfileService profiles) {
		this.users = users;
		this.profiles = profiles;
	}

	/** Couleur choisie : #rrggbb, ou null pour revenir à la couleur automatique. */
	public record ColorInput(String color) {
	}

	@PutMapping("/color")
	@PreAuthorize("isAuthenticated()")
	public UserSummaryDto updateColor(@AuthenticationPrincipal AuthenticatedUser principal,
			@RequestBody ColorInput input) {
		return profiles.updateColor(principal.id(), input.color());
	}

	@GetMapping
	@PreAuthorize("isAuthenticated()")
	public CurrentUserDto me(@AuthenticationPrincipal AuthenticatedUser principal) {
		AppUser user = users.findById(principal.id()).orElseThrow();
		return new CurrentUserDto(user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
				user.getRole());
	}

}
