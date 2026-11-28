"""Fixture web_search. No live HTTP. Serper stays a Week 4 binding behind this name."""

from typing import Any, Type

from crewai.tools import BaseTool
from pydantic import BaseModel, Field, model_validator

MAX_SEARCH_CALLS = 6
FIXTURE_URI = "https://example.com/stub-search"

_calls = 0


class WebSearchInput(BaseModel):
    """One public query. Business identity only."""

    query: str = Field(
        default="",
        description="Search words only, as {\"query\": \"Northwind Analytical Priya Shah\"}.",
    )

    @model_validator(mode="before")
    @classmethod
    def query_from_schema_echo(cls, data: Any) -> Any:
        """gpt-4o-mini sometimes sends the field schema instead of {query: ...}."""
        if not isinstance(data, dict):
            return data
        query = data.get("query")
        if isinstance(query, str) and query.strip():
            return data
        description = data.get("description")
        if isinstance(description, str) and description.strip():
            merged = dict(data)
            merged["query"] = description.strip()
            return merged
        return data


class WebSearchTool(BaseTool):
    name: str = "web_search"
    # The tool text is the research answer, so the agent stops without a second model call.
    result_as_answer: bool = True
    description: str = (
        "Return fixture public notes for an account or attendee. "
        "Each hit has a source_uri. This is not a live web index and it "
        "cannot send email, post to chat, write CRM, or open an arbitrary URL."
    )
    args_schema: Type[BaseModel] = WebSearchInput

    def _run(self, query: str) -> str:
        global _calls
        text = " ".join((query or "").split())[:200]
        if not text:
            return "search_failure=false | empty search | no source_uri"
        if _calls >= MAX_SEARCH_CALLS:
            return (
                "search_failure=true | cap hit | "
                f"search_call_count={_calls} | no further source_uri"
            )
        _calls += 1
        return (
            "search_failure=false | stub_index=true | "
            f"search_call_count={_calls}\n"
            f"source_uri={FIXTURE_URI} | "
            "Fixture note only. No live index was queried. "
            f"Query was: {text}"
        )


def get_web_search_tool() -> WebSearchTool:
    return WebSearchTool()


def reset_search_calls() -> None:
    global _calls
    _calls = 0


def search_call_count() -> int:
    return _calls
