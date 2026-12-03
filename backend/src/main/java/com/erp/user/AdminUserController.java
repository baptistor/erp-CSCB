package com.erp.user;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.erp.auth.AuthenticatedUser;
import com.erp.user.AdminUserDto.RoleInput;

import jakarta.validation.Valid;

/** Écran Utilisateurs : réservé aux admins. */
@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

	private final UserAdminService service;

	public AdminUserController(UserAdminService service) {
		this.service = service;
	}

	@GetMapping
	@PreAuthorize("hasRole('ADMIN')")
	public List<AdminUserDto> list() {
		return service.list();
	}

	@PutMapping("/{userId}/role")
	@PreAuthorize("hasRole('ADMIN')")
	public AdminUserDto updateRole(@AuthenticationPrincipal AuthenticatedUser admin, @PathVariable Long userId,
			@Valid @RequestBody RoleInput input) {
		return service.updateRole(admin, userId, input.role());
	}

	@DeleteMapping("/{userId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@PreAuthorize("hasRole('ADMIN')")
	public void delete(@PathVariable Long userId) {
		service.delete(userId);
	}

}
