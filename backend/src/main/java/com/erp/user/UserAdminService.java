package com.erp.user;

import java.util.List;

import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.erp.auth.AuthenticatedUser;

/**
 * Gestion des comptes par un admin (spec, gestion des utilisateurs) : rôles et suppression d'un employé. Le premier
 * admin vient de la configuration ; ensuite, il reste toujours au moins un admin.
 */
@Service
public class UserAdminService {

	private final AppUserRepository users;

	public UserAdminService(AppUserRepository users) {
		this.users = users;
	}

	@Transactional(readOnly = true)
	public List<AdminUserDto> list() {
		return users.findAll(Sort.by("lastName", "firstName", "email")).stream().map(AdminUserDto::of).toList();
	}

	/** Passe admin / retire le rôle admin d'un autre compte ; jamais le sien, jamais le dernier admin. */
	@Transactional
	public AdminUserDto updateRole(AuthenticatedUser admin, Long userId, Role role) {
		if (userId.equals(admin.id())) {
			throw conflict("Vous ne pouvez pas changer votre propre rôle");
		}
		List<AppUser> admins = users.lockAdmins();
		AppUser user = lock(userId);
		if (user.getRole() == Role.ADMIN && role != Role.ADMIN && admins.size() <= 1) {
			throw conflict("Il doit rester au moins un admin");
		}
		user.setRole(role);
		return AdminUserDto.of(user);
	}

	/** Supprime un employé et toutes ses données (cascade en base) ; un admin doit d'abord perdre son rôle. */
	@Transactional
	public void delete(Long userId) {
		AppUser user = lock(userId);
		if (user.getRole() == Role.ADMIN) {
			throw conflict("Un admin ne peut pas être supprimé : retirez-lui d'abord le rôle admin");
		}
		users.delete(user);
	}

	private AppUser lock(Long userId) {
		return users.lockById(userId)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
	}

	private static ResponseStatusException conflict(String message) {
		return new ResponseStatusException(HttpStatus.CONFLICT, message);
	}

}
