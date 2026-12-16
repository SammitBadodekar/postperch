#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username postgres --dbname postperch <<'SQL'
\getenv password APP_PASSWORD
CREATE ROLE postperch LOGIN PASSWORD :'password';
ALTER DATABASE postperch OWNER TO postperch;
SQL
