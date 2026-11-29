# Transaction code cutover

Stop every Manrisk API and worker that can write to the target database before
applying migrations 101 and 102. Take a database backup. Apply both migrations
before starting the new backend. Migration 101 reissues generated risk and annual
profile codes in the new format. Migration 102 rejects subsequent writes using
the legacy numeric risk format and protects links from incidents to risks.

Keep writers stopped during rollback as well. Roll back 102 and 101 together
before starting the previous backend. The 101 down migration stops if an old
risk code already belongs to a different risk family. Resolve the conflict or
restore the pre-cutover backup before restarting writers. Previously issued
event and document codes remain on their records.
