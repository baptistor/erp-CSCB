package com.erp.user;

public record UserSummaryDto(Long id, String email, String firstName, String lastName, String color) {

	public static UserSummaryDto of(AppUser user) {
		return new UserSummaryDto(user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
				user.getColor());
	}

}
