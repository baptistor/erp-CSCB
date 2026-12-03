package com.erp.user;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

	Optional<AppUser> findByEmailIgnoreCase(String email);

	/** Verrou (SELECT … FOR UPDATE) pour sérialiser les opérations sur le solde d'un employé. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select u from AppUser u where u.id = :id")
	Optional<AppUser> lockById(Long id);

	/** Verrouille tous les admins : deux retraits de rôle simultanés ne peuvent pas supprimer le dernier admin. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select u from AppUser u where u.role = com.erp.user.Role.ADMIN")
	List<AppUser> lockAdmins();

}
