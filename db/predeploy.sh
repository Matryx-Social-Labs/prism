# Railway's pre-deploy step (railway.json and .railway/railway.ts), run as `sh /app/db/predeploy.sh`.
# Only the api service migrates: db/env.py takes no lock, so two services must never run
# alembic at once. One attempt on purpose: a retry after a failed CREATE INDEX CONCURRENTLY
# would "succeed" by skipping the INVALID index it left behind.
set -eu
# alembic.ini's paths are relative to the repo root; Railway does not document the working directory.
cd "$(dirname "$0")/.."
# ${...:-} because under set -u an unset variable (production's state today) would exit 2.
role="${PRISM_SERVICE_ROLE:-}"
case "$role" in
  api) exec alembic upgrade head ;;
  # Unset still skips: the Dockerfile CMD migrates at boot until that run is removed (T-026 phase 4).
  worker | "")
    echo "predeploy: PRISM_SERVICE_ROLE='$role' is not 'api': no migration run"
    exit 0
    ;;
  *)
    # A misspelt role ('API', 'api ') must not read as a skip that went well.
    echo "predeploy: PRISM_SERVICE_ROLE='$role' is neither 'api' nor 'worker'" >&2
    exit 1
    ;;
esac
