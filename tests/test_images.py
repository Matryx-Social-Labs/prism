from common.images import hi_res, https_only


def test_bbc_and_assettype_thumbnails_are_asked_for_at_tile_width():
    assert hi_res("https://ichef.bbci.co.uk/ace/ws/240/cpsprodpb/fa82/live/9460-b446.png") == "https://ichef.bbci.co.uk/ace/ws/800/cpsprodpb/fa82/live/9460-b446.png.webp"
    assert hi_res("https://cf-images.assettype.com/prajavani/2026-09-19/x/a.avif?w=280") == "https://cf-images.assettype.com/prajavani/2026-09-19/x/a.avif?w=800"
    assert hi_res("https://staticimg.amarujala.com/assets/images/2026/09/17/a.jpeg?w=") == "https://staticimg.amarujala.com/assets/images/2026/09/17/a.jpeg?w=", "an empty w= already serves the master"
    assert hi_res("https://cf-images.assettype.com/p/a.avif?w=1200") == "https://cf-images.assettype.com/p/a.avif?w=1200", "never shrink"


def test_other_publishers_urls_are_left_exactly_alone():
    for u in ["https://th-i.thgim.com/public/incoming/x/article7.ece/alternates/LANDSCAPE_1200/a.jpg", "https://static.toiimg.com/photo/msid-134351581,imgsize-43258.cms", None]:
        assert hi_res(u) == u


def test_a_photo_address_is_https_or_absent():
    """The web's CSP img-src refuses plain http (181 blocked photos in 19 h, T-096-b):
    every host stored as http answered on https (2026-12-12), so it is lifted, never dropped."""
    cases = {
        None: None,
        "": None,
        "http://p.imgci.com/db/PICTURES/a.jpg": "https://p.imgci.com/db/PICTURES/a.jpg",
        "HTTP://cms.therecord.media/b.png": "https://cms.therecord.media/b.png",
        "https://static.toiimg.com/photo/msid-1.cms": "https://static.toiimg.com/photo/msid-1.cms",
        "//dc-cdn.s3-ap-southeast-1.amazonaws.com/c.jpg": "https://dc-cdn.s3-ap-southeast-1.amazonaws.com/c.jpg",
        "http://": None,
        "data:image/png;base64,iVBORw0KGgo=": None,
        "/images/d.jpg": None,
        "images/e//f.jpg": None,
        "ftp://example.org/g.jpg": None,
        "javascript://alert(1)": None,
    }
    assert {u: https_only(u) for u in cases} == cases


def test_hi_res_hands_out_https_only():
    assert hi_res("http://p.imgci.com/db/PICTURES/a.jpg") == "https://p.imgci.com/db/PICTURES/a.jpg"
    assert hi_res("http://ichef.bbci.co.uk/ace/ws/240/a.png") == "https://ichef.bbci.co.uk/ace/ws/800/a.png.webp"
    assert hi_res("") is None
