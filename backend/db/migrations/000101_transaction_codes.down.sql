BEGIN;

LOCK TABLE risks IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM risks modern
        JOIN risks legacy ON legacy.code = 'R-' ||
            lpad(ltrim(substr(modern.code, 4), '0'), GREATEST(3, length(ltrim(substr(modern.code, 4), '0'))), '0')
        WHERE modern.code ~ '^MR-(0[0-9]{3}|[1-9][0-9]{3,18})$'
          AND modern.version_group_id IS DISTINCT FROM legacy.version_group_id
    ) THEN
        RAISE EXCEPTION 'Cannot restore legacy risk codes: a legacy identifier belongs to another risk family';
    END IF;
END;
$$;

ALTER TABLE annual_risk_profile_codes
    DROP COLUMN code,
    ADD COLUMN code text GENERATED ALWAYS AS (
        'PRT-' || year::text || '-' ||
        lpad(sequence_no::text, GREATEST(4, length(sequence_no::text)), '0')
    ) STORED UNIQUE;

UPDATE risks
SET code = 'R-' || lpad(n.number, GREATEST(3, length(n.number)), '0')
FROM (
    SELECT id, ltrim(substr(code, 4), '0') AS number
    FROM risks WHERE code ~ '^MR-(0[0-9]{3}|[1-9][0-9]{3,18})$'
) n
WHERE risks.id = n.id;

-- Leave identifiers already issued to events and documents in place.
DROP SEQUENCE evaluation_code_seq, working_paper_code_seq, risk_event_code_seq, risk_code_seq;

COMMIT;
