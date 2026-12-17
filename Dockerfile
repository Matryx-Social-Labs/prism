# Prism backend image — used by both Railway services:
#   api:    uvicorn api.main:app --host 0.0.0.0 --port $PORT
#   worker: python -m worker
FROM python:3.12-slim

# MALLOC_ARENA_MAX=2: glibc otherwise keeps a heap per thread that touched it
# and rarely hands it back; with the embedding lock it took a 100-article replay
# from 2.4 to 2.1 GB, 0.12 to 0.11 articles/s (T-090, docs/DEPLOYMENT.md "Worker memory").
ENV PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    MALLOC_ARENA_MAX=2

RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Nightly backup (common/backup.py): pg_dump/pg_restore of the SERVER's major (18) —
# Debian's own client is older and pg_dump refuses a newer server — from PGDG,
# tests/test_backup.py checks the major. rclone streams the dump to R2; pinned by digest.
# The PGDG key is trusted only if its bytes match: sha256 of the .asc whose fingerprint is
# B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8 (read with `gpg --show-keys`, 2026-12-11; the
# slim image has no gpg). A changed key file fails the build: re-check the fingerprint, re-pin.
RUN . /etc/os-release \
    && install -d /usr/share/postgresql-common/pgdg \
    && curl -fsSo /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc \
    && echo "0144068502a1eddd2a0280ede10ef607d1ec592ce819940991203941564e8e76  /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc" | sha256sum -c - \
    && printf 'Types: deb\nURIs: https://apt.postgresql.org/pub/repos/apt\nSuites: %s-pgdg\nComponents: main\nSigned-By: /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc\n' "$VERSION_CODENAME" > /etc/apt/sources.list.d/pgdg.sources \
    && apt-get update && apt-get install -y --no-install-recommends postgresql-client-18 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=rclone/rclone:1.76.1@sha256:62dae32d3bf7a5d665b6bdb184ae8a154f94a4ef3481de0172d9f25768166134 /usr/local/bin/rclone /usr/local/bin/rclone

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app

# Dependency layer (cached until pyproject/lock change)
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-dev

# Application code
COPY . .
RUN uv sync --frozen --no-dev

ENV PATH="/app/.venv/bin:$PATH"

# Bake the embedding model into the image: containers have no persistent
# cache, so without this every boot re-downloads from HF (slow cold starts).
#
# The model is read from common/config.py rather than hardcoded. It WAS
# hardcoded to BAAI/bge-small-en-v1.5 (384-dim) long after the default moved to
# a 768-dim multilingual model, so the bake cached a model the app never loads
# and production re-downloaded on every boot — a cold-start optimization that
# silently did nothing. tests/test_dockerfile_bake.py fails if this drifts again.
# Loaded through the APP'S OWN loader, not fastembed directly. _get_model()
# registers models fastembed does not ship in its registry (add_custom_model),
# and mE5 is one of them — calling TextEmbedding(name) here failed the build with
# "Model intfloat/multilingual-e5-base is not supported" the first time the
# configured model was a custom one. Going through the same function production
# uses means the bake cannot bake something the app cannot load.
RUN python -c "from common.embeddings import _get_model; _get_model()"

# One image, two roles: PRISM_SERVICE_ROLE=worker runs the pipeline worker;
# anything else (default) runs the API. Lets both Railway services share the
# image with no per-service start-command override. Nothing migrates at boot:
# migrations run in Railway's pre-deploy step (db/predeploy.sh).
CMD ["sh", "-c", "if [ \"$PRISM_SERVICE_ROLE\" = \"worker\" ]; then exec python -m worker; else exec uvicorn api.main:app --host 0.0.0.0 --port ${PORT:-8000}; fi"]
