BEGIN;

DROP TRIGGER prevent_legacy_risk_code_write ON risks;
DROP FUNCTION prevent_legacy_risk_code_write();

ALTER TABLE incident_risk_links
    DROP CONSTRAINT incident_risk_links_risk_id_fkey,
    ADD CONSTRAINT incident_risk_links_risk_id_fkey
        FOREIGN KEY (risk_id) REFERENCES risks(id) ON DELETE CASCADE;

COMMIT;
