"""Two uploads of one photograph read as one picture; two photographs do not."""
import io
import random

from PIL import Image

from common.imagehash import dhash_bytes, hamming


def _png(draw) -> bytes:
    im = Image.new("L", (64, 48), 255)
    draw(im)
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


def _jpeg(im_bytes: bytes, quality: int) -> bytes:
    im = Image.open(io.BytesIO(im_bytes)).convert("RGB")
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=quality)
    return buf.getvalue()


def gradient(im):
    for x in range(64):
        for y in range(48):
            im.putpixel((x, y), (x * 4) % 256)


def checker(im):
    for x in range(64):
        for y in range(48):
            im.putpixel((x, y), 0 if (x // 8 + y // 8) % 2 else 255)


def noise(im):
    rng = random.Random(7)
    im.frombytes(bytes(rng.randrange(256) for _ in range(64 * 48)))


def test_a_re_encode_of_the_same_photo_lands_within_a_few_bits():
    a = _png(gradient)
    assert hamming(dhash_bytes(a), dhash_bytes(_jpeg(a, 60))) <= 6


def test_two_different_pictures_are_far_apart():
    assert hamming(dhash_bytes(_png(gradient)), dhash_bytes(_png(checker))) > 16


def test_not_an_image_is_no_hash_not_a_crash():
    assert dhash_bytes(b"<html>not a picture</html>") is None


def test_the_hash_holds_with_deprecations_raised_as_errors():
    """Pillow 14 removes Image.getdata; a removed call would turn every hash into None."""
    import warnings

    with warnings.catch_warnings():
        warnings.simplefilter("error", DeprecationWarning)
        assert dhash_bytes(_png(gradient)) == "0000000000000000"
        assert dhash_bytes(_png(checker)) == "a55a5aa55aa5a55a"
        assert dhash_bytes(_png(noise)) == "ccafe5e0864773c6"  # gradient alone hashes to all zeros


def test_an_unexpected_hashing_error_is_logged_not_swallowed(monkeypatch):
    """Bytes that are not an image are a quiet None; a broken hasher must be heard."""
    import structlog
    from structlog.testing import capture_logs

    from common import imagehash

    monkeypatch.setattr(imagehash, "logger", structlog.get_logger())  # a pinned module logger escapes capture_logs

    def removed(self, *a, **k):
        raise AttributeError("removed")

    png = _png(checker)
    with capture_logs() as quiet:  # bytes that are no usable image are not a broken hasher
        assert dhash_bytes(b"<html>not a picture</html>") is None
        assert dhash_bytes(png[: len(png) // 2]) is None
    assert not [x for x in quiet if x["event"] == "image_hash_error"]

    monkeypatch.setattr(Image.Image, "resize", removed)
    with capture_logs() as logs:
        assert dhash_bytes(png) is None
    assert [x["error"] for x in logs if x["event"] == "image_hash_error"] == ["AttributeError"]


def test_only_public_http_urls_are_fetched():
    """The URL is a publisher's, i.e. an attacker's if the feed is compromised,
    and the worker fetches it from inside the deployment."""
    from common.imagehash import public_http_url

    for bad in ["http://127.0.0.1/x.jpg", "http://169.254.169.254/latest/meta-data", "http://10.0.0.5/a.png", "http://[::1]/a.png", "file:///etc/passwd", "ftp://example.com/a.jpg", "http://localhost/a.jpg", ""]:
        assert public_http_url(bad) is False, bad
    assert public_http_url("https://ichef.bbci.co.uk/ace/ws/800/a.jpg.webp") is True


def test_a_malformed_or_translated_address_is_a_refusal_not_a_crash():
    """The admin form passes a founder's typing here: a bad port, an over-long
    label or a scoped IPv6 must read as "not public" (a 422), never raise (a
    500)."""
    from common.imagehash import public_http_url

    for bad in ["http://93.184.215.14:99999/feed", "http://" + "a" * 64 + ".example/feed", "http://[fe80::1%25eth0]/feed"]:
        assert public_http_url(bad) is False, bad


async def test_the_request_hook_resolves_off_the_event_loop(monkeypatch):
    """getaddrinfo blocks: on the loop it stalls every concurrent feed and page fetch."""
    import threading

    import httpx

    from common import imagehash

    threads = []

    def public(url):
        threads.append(threading.current_thread())
        return True

    monkeypatch.setattr(imagehash, "public_http_url", public)
    await imagehash.refuse_non_public(httpx.Request("GET", "https://example.org/"))
    assert threads and threads[0] is not threading.main_thread()
