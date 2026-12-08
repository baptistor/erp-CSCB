package com.erp.user;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "app_user")
public class AppUser {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false)
	private String email;

	private String firstName;

	private String lastName;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private Role role = Role.EMPLOYEE;

	/** Contrat hebdomadaire (heures) : total exact de la semaine type. */
	@Column(nullable = false)
	private BigDecimal weeklyHours = new BigDecimal("35");

	@Column(nullable = false, insertable = false, updatable = false)
	private OffsetDateTime createdAt;

	private String color;

	protected AppUser() {
	}

	public AppUser(String email, String firstName, String lastName) {
		this.email = email;
		this.firstName = firstName;
		this.lastName = lastName;
	}

	public Long getId() {
		return id;
	}

	public String getEmail() {
		return email;
	}

	public String getFirstName() {
		return firstName;
	}

	public String getLastName() {
		return lastName;
	}

	public Role getRole() {
		return role;
	}

	public void setRole(Role role) {
		this.role = role;
	}

	public OffsetDateTime getCreatedAt() {
		return createdAt;
	}

	public BigDecimal getWeeklyHours() {
		return weeklyHours;
	}

	public void setWeeklyHours(BigDecimal weeklyHours) {
		this.weeklyHours = weeklyHours;
	}

	/** Reprend le prénom et le nom fournis par le fournisseur d'identité (à chaque connexion), s'ils sont renseignés. */
	public void updateNames(String firstName, String lastName) {
		if (firstName != null && !firstName.isBlank()) {
			this.firstName = firstName.trim();
		}
		if (lastName != null && !lastName.isBlank()) {
			this.lastName = lastName.trim();
		}
	}

	/** Couleur choisie sur le planning (#rrggbb), null = couleur automatique. */
	public String getColor() {
		return color;
	}

	public void setColor(String color) {
		this.color = color;
	}

}
