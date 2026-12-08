-- Spec : chacun choisit sa couleur (visible par tous) ; en semaine de vacances scolaires, deux plages possibles avec
-- une pause libre entre les deux (pas d'horaire imposé).

ALTER TABLE app_user ADD COLUMN color VARCHAR(7) CHECK (color ~ '^#[0-9a-f]{6}$');

ALTER TABLE typical_day
    DROP CONSTRAINT ck_typical_day_afternoon,
    ADD CONSTRAINT ck_typical_day_afternoon CHECK (
        (afternoon_start IS NULL AND afternoon_end IS NULL)
        OR (afternoon_end > afternoon_start AND (
            (week_type = 'CLASSIC' AND afternoon_start >= TIME '13:30')
            OR (week_type = 'HOLIDAY' AND morning_end IS NOT NULL AND afternoon_start > morning_end))));
