BEGIN;

-- Follow docs/transaction-code-cutover.md. Block writes while taking the
-- sequence baselines even when the migration is run in isolation.
LOCK TABLE risks, incidents, working_papers, evaluations IN SHARE ROW EXCLUSIVE MODE;

-- Start above existing identifiers so issued numbers are never reused.
CREATE SEQUENCE risk_code_seq;
CREATE SEQUENCE risk_event_code_seq;
CREATE SEQUENCE working_paper_code_seq AS integer;
CREATE SEQUENCE evaluation_code_seq AS integer;

SELECT setval('risk_code_seq', COALESCE((
    SELECT max(substring(code FROM '[0-9]+$')::bigint)
    FROM risks WHERE code ~ '^(R|MR)-[0-9]{1,18}$'
), 0) + 1, false);

SELECT setval('risk_event_code_seq', COALESCE((
    SELECT max(substring(code FROM '[0-9]+$')::bigint)
    FROM incidents WHERE code ~ '^KR-[0-9]{4,18}$'
), 0) + 1, false);

SELECT setval('working_paper_code_seq', COALESCE((
    SELECT max(GREATEST(sequence_no, CASE WHEN code ~ '^KK-[0-9]{4,10}$'
        THEN substring(code FROM '[0-9]+$')::bigint ELSE 0 END))
    FROM working_papers
), 0) + 1, false);

SELECT setval('evaluation_code_seq', COALESCE((
    SELECT max(GREATEST(sequence_no, CASE WHEN code ~ '^EV-[0-9]{4,10}$'
        THEN substring(code FROM '[0-9]+$')::bigint ELSE 0 END))
    FROM evaluations
), 0) + 1, false);

-- Keep every version of a generated risk on the same code and preserve its number.
-- Other risk labels (including imported labels) stay available as issued.
UPDATE risks
SET code = 'MR-' || lpad(substr(code, 3), GREATEST(4, length(code) - 2), '0')
WHERE code ~ '^R-([0-9]{3}|[1-9][0-9]{3,17})$';

ALTER TABLE annual_risk_profile_codes
    DROP COLUMN code,
    ADD COLUMN code text GENERATED ALWAYS AS (
        'PR-' || lpad(sequence_no::text, GREATEST(4, length(sequence_no::text)), '0')
    ) STORED UNIQUE;

COMMIT;
