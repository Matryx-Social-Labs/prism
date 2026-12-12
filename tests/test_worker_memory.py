"""The worker's memory (T-090): how the embedding model is run, and the figure
the worker's health answer carries so a regression shows."""

import asyncio
import threading
import time
from types import SimpleNamespace

import pytest

import common.embeddings as emb
from common.config import get_settings


@pytest.fixture(autouse=True)
def _clear():
    get_settings.cache_clear()
    emb._get_model.cache_clear()
    yield
    get_settings.cache_clear()
    emb._get_model.cache_clear()


class _OverlapSpy:
    """Counts how many embed calls are inside the model at once, and the batch size asked for."""

    def __init__(self):
        self.inside = 0
        self.most = 0
        self.batches: list[int] = []
        self._count = threading.Lock()

    def embed(self, texts, batch_size=256):
        import numpy as np

        self.batches.append(batch_size)
        with self._count:
            self.inside += 1
            self.most = max(self.most, self.inside)
        time.sleep(0.05)
        with self._count:
            self.inside -= 1
        return [np.zeros(4) for _ in texts]


async def test_concurrent_slots_enter_the_model_one_at_a_time_in_small_batches(monkeypatch):
    """Twelve enrichment slots used to run the model at once, each with all of an
    article's chunks in one batch: peak memory was the sum of twelve worst cases."""
    spy = _OverlapSpy()
    monkeypatch.setattr(emb, "_get_model", lambda: spy)
    await asyncio.gather(*(emb.embed_texts([f"article {i}"] * 40) for i in range(6)), emb.embed_query("q"))
    assert spy.most == 1
    assert spy.batches.count(emb.EMBED_BATCH) == 6 and emb.EMBED_BATCH <= 16  # the 7th is the query


async def test_the_worker_health_answer_carries_its_resident_memory(monkeypatch, unused_tcp_port):
    from worker import __main__ as worker_main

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
        writer.write(b"GET /healthz HTTP/1.1\r\n\r\n")
        answer = (await reader.read()).decode()
        writer.close()
    finally:
        server.cancel()
    assert answer.startswith("HTTP/1.1 200 OK")
    assert answer.endswith('{"status": "ok", "rss_bytes": 123456789}')


def test_resident_bytes_reads_this_process_on_linux():
    from worker import __main__ as worker_main

    try:
        open("/proc/self/statm").close()
    except OSError:
        assert worker_main.resident_bytes() is None
        return
    assert 10 * 2**20 < worker_main.resident_bytes() < 64 * 2**30


def test_the_image_caps_glibc_malloc_arenas():
    """Set in the image so it needs no Railway variable; the replay measured it."""
    from tests.test_dockerfile_bake import DOCKERFILE

    assert "MALLOC_ARENA_MAX=2" in [line.strip() for line in DOCKERFILE.read_text().splitlines()]  # the ENV line
