"""The worker's memory (T-090): how the embedding model is run, and the figure
the worker's health answer carries so a regression shows."""

import asyncio
import re
import threading
import time
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest

import common.embeddings as emb
from common.config import get_settings


@pytest.fixture(autouse=True)
def _clear(monkeypatch):
    monkeypatch.setenv("PRISM_EMBED_MODEL", "sentence-transformers/paraphrase-multilingual-mpnet-base-v2")  # no prefix
    get_settings.cache_clear()  # every test stubs _get_model; nothing loads the real one
    yield
    get_settings.cache_clear()


class _Spy:
    """A model that records each run: its texts and the batch it was asked for,
    how many runs overlapped, and returns each text's index as its vector."""

    def __init__(self, delay: float = 0.05):
        self.delay = delay
        self.runs: list[tuple[list[str], int]] = []
        self.inside = 0
        self.most = 0
        self._count = threading.Lock()

    def embed(self, texts, batch_size=256):
        texts = list(texts)
        self.runs.append((texts, batch_size))
        with self._count:
            self.inside += 1
            self.most = max(self.most, self.inside)
        time.sleep(self.delay)
        with self._count:
            self.inside -= 1
        return [np.array([float(t.split()[-1])]) for t in texts]


def _texts(tag: str, n: int) -> list[str]:
    return [f"{tag} {i}" for i in range(n)]


async def test_waiting_slots_queue_on_the_loop_not_in_executor_threads(monkeypatch):
    """Twelve slots used to each hold a thread while waiting for the model; the
    shared executor also serves full-text parsing and feeds."""
    spy = _Spy()
    monkeypatch.setattr(emb, "_get_model", lambda: spy)
    in_threads = SimpleNamespace(now=0, most=0)
    real = emb.embed_texts_sync

    def counted(texts):
        in_threads.now += 1
        in_threads.most = max(in_threads.most, in_threads.now)
        try:
            return real(texts)
        finally:
            in_threads.now -= 1

    monkeypatch.setattr(emb, "embed_texts_sync", counted)
    await asyncio.gather(*(emb.embed_texts(_texts("a", 40)) for _ in range(6)), emb.embed_query("q 0"))
    assert in_threads.most == 1
    assert spy.most == 1


async def test_a_long_call_lets_another_caller_in_between_its_batches(monkeypatch):
    spy = _Spy()
    monkeypatch.setattr(emb, "_get_model", lambda: spy)
    podcast = asyncio.create_task(emb.embed_texts(_texts("long", 48)))
    await asyncio.sleep(0.01)  # the long call's first batch is running
    await emb.embed_texts(_texts("short", 1))
    tags = [run[0][0].split()[0] for run in spy.runs]
    await podcast
    assert tags[:2] == ["long", "short"], tags


async def test_document_runs_never_exceed_sixteen_texts_and_keep_their_order(monkeypatch):
    spy = _Spy(delay=0)
    monkeypatch.setattr(emb, "_get_model", lambda: spy)
    vectors = await emb.embed_texts(_texts("doc", 45))
    assert vectors == [[float(i)] for i in range(45)]
    assert all(min(len(texts), batch) <= 16 for texts, batch in spy.runs), [len(t) for t, _ in spy.runs]


def test_a_direct_sync_caller_runs_in_batches_of_sixteen(monkeypatch):
    """tools/ call embed_texts_sync without the event loop."""
    spy = _Spy(delay=0)
    monkeypatch.setattr(emb, "_get_model", lambda: spy)
    emb.embed_texts_sync(_texts("doc", 40))
    assert all(min(len(texts), batch) <= 16 for texts, batch in spy.runs)


def test_sync_callers_on_two_threads_run_the_model_one_at_a_time(monkeypatch):
    spy = _Spy()
    monkeypatch.setattr(emb, "_get_model", lambda: spy)
    threads = [threading.Thread(target=emb.embed_texts_sync, args=(_texts("t", 3),)) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert spy.most == 1


def test_the_turn_lock_survives_a_second_event_loop(monkeypatch):
    """An asyncio.Lock binds to the first loop that contends on it; tests and tools
    run more than one loop in a process."""
    spy = _Spy(delay=0.01)
    monkeypatch.setattr(emb, "_get_model", lambda: spy)

    async def contend() -> None:
        await asyncio.gather(emb.embed_texts(_texts("x", 2)), emb.embed_texts(_texts("y", 2)))

    asyncio.run(contend())
    first = set(emb._loop_locks)
    asyncio.run(contend())  # raised "bound to a different event loop" with one module-level lock
    assert first and not first & set(emb._loop_locks), "a closed loop's lock was kept"


async def test_the_worker_health_answer_carries_its_resident_memory(monkeypatch, unused_tcp_port):
    from common import stream
    from worker import __main__ as worker_main

    monkeypatch.setattr(stream, "_beats", {})  # consumers other tests left would read stale after 120 s
    monkeypatch.setattr(worker_main, "logger", SimpleNamespace(info=lambda *a, **k: None))
    monkeypatch.setattr(worker_main, "resident_bytes", lambda: 123456789)
    monkeypatch.setenv("PORT", str(unused_tcp_port))
    server = asyncio.create_task(worker_main._health_server())
    try:
        for _ in range(100):
            try:
                reader, writer = await asyncio.open_connection("127.0.0.1", unused_tcp_port)
                break
            except OSError:
                await asyncio.sleep(0.02)
        else:
            raise AssertionError("the health server never listened")
        writer.write(b"GET /healthz HTTP/1.1\r\n\r\n")
        answer = (await reader.read()).decode()
        writer.close()
    finally:
        server.cancel()
    assert answer.startswith("HTTP/1.1 200 OK")
    assert answer.endswith('{"status": "ok", "rss_bytes": 123456789}')


def test_resident_bytes_reads_this_process_on_linux():
    from worker import __main__ as worker_main

    if not Path("/proc/self/statm").exists():
        assert worker_main.resident_bytes() is None
        return
    assert 10 * 2**20 < worker_main.resident_bytes() < 64 * 2**30


def test_the_image_caps_glibc_malloc_arenas():
    """Set in the image so it needs no Railway variable; the replay measured it."""
    from tests.test_dockerfile_bake import DOCKERFILE

    assert re.search(r"^\s*MALLOC_ARENA_MAX=2\s*$", DOCKERFILE.read_text(), re.MULTILINE)
