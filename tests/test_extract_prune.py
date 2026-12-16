"""Extraction schema pruning — the news LLM extract drops impacts.

Impacts have no news-side reader (correlation re-derives them in event-analysis),
so structured_chat prunes them from the schema shown to the model. Claims WERE
pruned on the same reasoning until 2026-09-04; they are extracted again and, since
the "What was said" section, read by GET /events/{id}. The pydantic model keeps
the fields — validation fills the defaults when the model omits them.
"""

import json
import re

from common.config import get_settings
from common.llm import _prune_schema_props
from enrichment.schemas import FACT_FIELDS, ArticleExtraction, extract_prune_fields


def test_prune_removes_nested_props():
    schema = ArticleExtraction.model_json_schema()
    shared = schema["$defs"]["SharedExtraction"]["properties"]
    assert "claims" in shared and "impacts" in shared  # present before

    _prune_schema_props(schema, {"claims", "impacts"})

    shared = schema["$defs"]["SharedExtraction"]["properties"]
    assert "claims" not in shared and "impacts" not in shared
    # Fields we keep survive.
    assert {"entities", "regions", "event_type", "headline_summary"} <= set(shared)


def test_prune_keeps_required_intact():
    schema = ArticleExtraction.model_json_schema()
    _prune_schema_props(schema, {"claims", "impacts"})
    req = schema["$defs"]["SharedExtraction"].get("required", [])
    assert "claims" not in req and "impacts" not in req
    assert "headline_summary" in req  # untouched required field stays


def test_model_validates_without_pruned_fields():
    # What the model returns once the schema no longer lists claims/impacts.
    extraction = ArticleExtraction.model_validate(
        {
            "shared": {
                "event_type": "other",
                "headline_summary": "A test event happened.",
                "entities": [{"name": "Acme", "type": "company", "role": "subject"}],
                "regions": ["IN"],
            }
        }
    )
    assert extraction.shared.claims == []
    assert extraction.shared.impacts == []
    assert extraction.shared.entities[0].name == "Acme"


def _pruned_schema() -> dict:
    schema = ArticleExtraction.model_json_schema()
    _prune_schema_props(schema, extract_prune_fields())
    return schema


def _refs(node) -> set[str]:
    return set(re.findall(r'"#/\$defs/([^"]+)"', json.dumps(node)))


def test_flag_off_hides_the_fact_fields_and_their_defs(monkeypatch):
    monkeypatch.delenv("PRISM_EXTRACT_FACTS", raising=False)
    get_settings.cache_clear()

    schema = _pruned_schema()

    shared = schema["$defs"]["SharedExtraction"]["properties"]
    assert not FACT_FIELDS & set(shared)
    assert not {"identifiers", "figures", "place", "form"} & set(shared)  # spelled out: FACT_FIELDS could shrink
    assert "name_en" not in json.dumps(schema)  # the place's English name rides only inside Place
    assert not {"Identifier", "Figure", "Place", "ExtractedImpact"} & set(schema["$defs"])
    assert _refs(schema) <= set(schema["$defs"])


def test_flag_on_shows_the_fact_fields(monkeypatch):
    monkeypatch.setenv("PRISM_EXTRACT_FACTS", "on")
    get_settings.cache_clear()
    try:
        schema = _pruned_schema()
    finally:
        get_settings.cache_clear()

    assert FACT_FIELDS <= set(schema["$defs"]["SharedExtraction"]["properties"])
    assert {"Identifier", "Figure", "Place"} <= set(schema["$defs"])
    assert "ExtractedImpact" not in schema["$defs"]


def test_a_mistyped_facts_flag_fails_at_startup():
    import pytest
    from pydantic import ValidationError

    from common.config import Settings

    with pytest.raises(ValidationError):
        Settings(prism_extract_facts="On")
