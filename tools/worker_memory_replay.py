"""Replay the worker's embedding load and print resident memory over time (T-090).

Drives common.embeddings.embed_texts the way production does: ENRICH_CONCURRENCY
(12) asyncio slots, each chunking an article (common.text.chunk_text) and
embedding chunks + gist in one call, plus a podcast-sized call (120 transcript
windows in one embed) three times. LLM calls are a short stub sleep; nothing
leaves the machine.

    uv run python -m tools.worker_memory_replay /tmp/articles.json

The JSON is a list of article bodies. Keep it outside the repo (/tmp), never
inside it: the bodies are production data. Linux reads RssAnon
from /proc; elsewhere it prints peak RSS from getrusage only. Knobs, for testing
a fix against the shipped code: REPLAY_ARENA=0 (ONNX CPU arena off),
REPLAY_BATCH=<n> (embed batch size), REPLAY_LOCK=0 (no lock), REPLAY_LIMIT=<n>
(first n articles only), and glibc's own MALLOC_ARENA_MAX. The code before T-090
is REPLAY_BATCH=256 REPLAY_LOCK=0 without MALLOC_ARENA_MAX.
"""

import asyncio
import json
import os
import random
import resource
import sys
import threading
import time

from common import embeddings as emb
from common.text import chunk_text

SLOTS = 12
LONG_EVERY = 25  # every 25th article is replaced by a ~50k-character one
PODCAST_AT = (100, 250, 400)
PODCAST_WINDOWS = 120


def rss_mb() -> tuple[float, float]:
    """(resident MB, anonymous MB); anonymous is 0 off Linux."""
    try:
        with open("/proc/self/status") as f:
            v = dict(line.split(":", 1) for line in f)
        return int(v["VmRSS"].split()[0]) / 1024, int(v["RssAnon"].split()[0]) / 1024
    except OSError:
        peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return peak / (1024 * 1024 if sys.platform == "darwin" else 1024), 0.0


def _knobs() -> None:
    extra = {}
    if "REPLAY_ARENA" in os.environ:
        extra["enable_cpu_mem_arena"] = os.environ["REPLAY_ARENA"] == "1"
    if "REPLAY_BATCH" in os.environ:
        emb.EMBED_BATCH = int(os.environ["REPLAY_BATCH"])
    if extra:
        base = emb.TextEmbedding

        class _TE(base):
            def __init__(self, *a, **kw):
                super().__init__(*a, **{**kw, **extra})

        emb.TextEmbedding = _TE
    if os.environ.get("REPLAY_LOCK") == "0":
        emb._embed_lock = type("NoLock", (), {"__enter__": lambda s: None, "__exit__": lambda s, *a: None})()


def corpus(path: str) -> list[str]:
    with open(path) as f:
        texts = json.load(f)
    rnd = random.Random(7)
    for i in range(0, len(texts), LONG_EVERY):
        long = ""
        while len(long) < 50_000:
            long += rnd.choice(texts) + "\n\n"
        texts[i] = long[:50_000]
    return texts[: int(os.environ.get("REPLAY_LIMIT", len(texts)))]


async def main(path: str) -> None:
    _knobs()
    texts = corpus(path)
    rnd = random.Random(11)
    samples: list[tuple[float, float, float]] = []
    done = 0
    stop = threading.Event()

    def sample() -> None:
        while not stop.is_set():
            samples.append((time.monotonic(), *rss_mb()))
            stop.wait(0.25)

    queue: asyncio.Queue[str] = asyncio.Queue()
    for t in texts:
        queue.put_nowait(t)

    async def slot() -> None:
        nonlocal done
        while not queue.empty():
            text = queue.get_nowait()
            await asyncio.sleep(rnd.uniform(0.0, 0.3))  # the extract call, stubbed
            await emb.embed_texts(chunk_text(text) + [text[:300]])
            done += 1
            if done in PODCAST_AT:
                windows = [" ".join(rnd.choice(texts)[:900].split()) for _ in range(PODCAST_WINDOWS)]
                await emb.embed_texts(windows)
            if done % 25 == 0:
                print(f"  {done:>4} articles  {time.monotonic() - t0:5.0f} s  rss {rss_mb()[0]:7.0f} MB  anon {rss_mb()[1]:7.0f} MB", flush=True)

    emb._get_model()
    loaded = rss_mb()
    t0 = time.monotonic()
    threading.Thread(target=sample, daemon=True).start()
    await asyncio.gather(*(slot() for _ in range(SLOTS)))
    wall = time.monotonic() - t0
    stop.set()
    end = rss_mb()
    print(f"model loaded  rss {loaded[0]:.0f} MB  anon {loaded[1]:.0f} MB")
    print(f"peak          rss {max(s[1] for s in samples):.0f} MB  anon {max(s[2] for s in samples):.0f} MB")
    print(f"end           rss {end[0]:.0f} MB  anon {end[1]:.0f} MB")
    print(f"throughput    {len(texts) / wall:.2f} articles/s ({len(texts)} in {wall:.0f} s)")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
