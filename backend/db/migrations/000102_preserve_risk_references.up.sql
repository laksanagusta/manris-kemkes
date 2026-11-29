BEGIN;

LOCK TABLE risks IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM risks WHERE code ~ '^R-([0-9]{3}|[1-9][0-9]{3,17})$') THEN
        RAISE EXCEPTION 'Legacy risk codes were written after migration 101. Stop old writers and reconcile those identifiers before continuing.';
    END IF;
END;
$$;

ALTER TABLE incident_risk_links
    DROP CONSTRAINT incident_risk_links_risk_id_fkey,
    ADD CONSTRAINT incident_risk_links_risk_id_fkey
        FOREIGN KEY (risk_id) REFERENCES risks(id) ON DELETE RESTRICT;

-- Reject writes from an old allocator after the code cutover. Existing labels
-- can still be read and edited without changing their code.
CREATE FUNCTION prevent_legacy_risk_code_write() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.code IS NOT DISTINCT FROM OLD.code THEN
        RETURN NEW;
    END IF;
    IF NEW.code ~ '^R-([0-9]{3}|[1-9][0-9]{3,17})$' THEN
        RAISE EXCEPTION 'Legacy risk code cannot be issued after migration 101'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER prevent_legacy_risk_code_write
    BEFORE INSERT OR UPDATE OF code ON risks
    FOR EACH ROW EXECUTE FUNCTION prevent_legacy_risk_code_write();

COMMIT;
