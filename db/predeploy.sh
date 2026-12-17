# Railway's pre-deploy step (railway.json and .railway/railway.ts), run as `sh /app/db/predeploy.sh`.
# The only place migrations run: the image's CMD does not migrate at boot (T-026 phase 4).
# Only the api service migrates: db/env.py takes no lock, so two services must never run
# alembic at once. One attempt on purpose: a retry after a failed CREATE INDEX CONCURRENTLY
# would "succeed" by skipping the INVALID index it left behind.
set -eu
# alembic.ini's paths are relative to the repo root; Railway does not document the working directory.
cd "$(dirname "$0")/.."
# ${...:-} so an unset variable reaches the message below instead of exiting 2 under set -u.
role="${PRISM_SERVICE_ROLE:-}"
case "$role" in
  api) exec alembic upgrade head ;;
  worker)
    echo "predeploy: PRISM_SERVICE_ROLE='worker' is not 'api': no migration run"
    exit 0
    ;;
  "")
    # A deleted variable must stop the deployment, not let migrations silently stop.
    echo "predeploy: PRISM_SERVICE_ROLE is not set: no migration was run and the deployment is stopped" >&2
    exit 1
    ;;
  *)
    # A misspelt role ('API', 'api ') must not read as a skip that went well.
    echo "predeploy: PRISM_SERVICE_ROLE='$role' is neither 'api' nor 'worker'" >&2
    exit 1
    ;;
esac
