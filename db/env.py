import asyncio
import logging

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from common.config import get_settings
from common.db import migration_connect_args
from common.logging import HANDLER_NAME, setup_logging
from common.models import Base

config = context.config

# Not alembic.ini's fileConfig: that printed plain text to stderr, which Railway shows as
# errors at every start-up. The app's JSON lines on stdout instead. Not again in a process
# that already set it up (a script, a test): that would replace its handlers, pytest's too.
if not any(h.get_name() == HANDLER_NAME for h in logging.getLogger().handlers):
    setup_logging()
logging.getLogger("alembic").setLevel(logging.INFO)  # "Running upgrade" whatever LOG_LEVEL is, as alembic.ini did

config.set_main_option("sqlalchemy.url", get_settings().database_url)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        connect_args=migration_connect_args(),
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


def run_migrations_online() -> None:
    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
