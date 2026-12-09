package com.erp.schedule;

import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ClosureDayRepository extends JpaRepository<ClosureDay, LocalDate> {

	List<ClosureDay> findByDayGreaterThanEqualAndDayLessThanOrderByDay(LocalDate from, LocalDate to);

}
