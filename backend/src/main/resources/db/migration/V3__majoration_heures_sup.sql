-- Spec §2 bis : majoration des heures sup (à partir du 1er janvier 2027). La durée travaillée (hours) ne change pas ;
-- les heures créditées au solde (credited_hours, au dixième supérieur) en tiennent compte. Aucune donnée existante
-- n'est majorée : avant la date d'effet, crédit = durée.
ALTER TABLE overtime_request
    ADD COLUMN credited_hours NUMERIC(6,2),
    ADD COLUMN credit_detail  VARCHAR(200);
UPDATE overtime_request SET credited_hours = hours;
ALTER TABLE overtime_request
    ALTER COLUMN credited_hours SET NOT NULL,
    ADD CONSTRAINT ck_overtime_credited_hours CHECK (credited_hours > 0);

-- Spec §1 : fermetures du centre décidées par l'admin (jours ; une semaine = ses jours). Les jours fériés sont
-- calculés par l'application, pas stockés.
CREATE TABLE closure_day (
    day        DATE PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
