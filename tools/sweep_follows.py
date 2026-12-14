"""Follows left on a folded entity or an absorbed story (correlation/stories.sweep_follows).
Prints how many, per kind; --apply moves them to the row that survived. Counts only.

    uv run python -m tools.sweep_follows [--apply]
"""

import argparse
import asyncio
import sys

from common.db import session_scope
from correlation.stories import sweep_follows


async def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args(argv)
    async with session_scope() as session:
        counts = await sweep_follows(session, apply=args.apply)
    for kind, n in counts.items():
        print(f"{'moved' if args.apply else 'stranded'} {kind}: {n}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
