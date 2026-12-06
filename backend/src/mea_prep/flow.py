"""Prep Flow: research, then compose_brief. Code orders the steps."""

import json
from typing import Any

from crewai.flow.flow import Flow, listen, start
from pydantic import BaseModel, ConfigDict

from mea_prep.crew import MeaPrep
from mea_prep.tools.web_search import get_web_search_tool, reset_search_calls

BRIEF_KEYS = {
    "search_failure",
    "brief",
    "account",
    "objective",
    "attendees",
    "claims",
    "suggestions",
    "cited_claim_count",
    "factual_claim_count",
}


class PrepState(BaseModel):
    model_config = ConfigDict(extra="ignore")

    account: str = ""
    objective: str = ""
    attendees: Any = ""
    research_notes: str = ""
    brief: str = ""


def _raw(result: Any) -> str:
    return str(getattr(result, "raw", result) or "").strip()


def parse_brief(raw: str) -> dict:
    """Done for compose_brief is this object. Invalid JSON stops the chain."""
    text = raw.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1]
        fence = text.rfind("```")
        if fence != -1:
            text = text[:fence]
    data = json.loads(text.strip())
    if not isinstance(data, dict):
        raise ValueError("compose_brief returned JSON that is not an object")
    missing = sorted(BRIEF_KEYS - set(data))
    if missing:
        raise ValueError(f"compose_brief missing keys: {missing}")
    return data


def _search_query(account: str, attendees: Any) -> str:
    """The researcher model call only copied this query into the fixture. Skip that call."""
    rows = attendees
    if isinstance(rows, str):
        try:
            rows = json.loads(rows)
        except json.JSONDecodeError:
            rows = []
    names: list[str] = []
    if isinstance(rows, list):
        for row in rows:
            if isinstance(row, dict):
                name = row.get("name")
                if isinstance(name, str) and name.strip():
                    names.append(name.strip())
    return " ".join(f"{account} {' '.join(names)}".split())[:200]


def _attendees_input(value: Any) -> str:
    if isinstance(value, str):
        return value
    return json.dumps(value)


class PrepFlow(Flow[PrepState]):
    """Linear handoff. Agents cannot delegate to each other."""

    @start()
    def research(self) -> str:
        reset_search_calls()
        notes = get_web_search_tool()._run(_search_query(self.state.account, self.state.attendees))
        self.state.research_notes = notes
        return notes

    @listen(research)
    def compose_brief(self, research_notes: str) -> str:
        notes = research_notes if isinstance(research_notes, str) else ""
        if not notes:
            notes = self.state.research_notes
        result = MeaPrep().brief_crew().kickoff(
            inputs={
                "account": self.state.account,
                "objective": self.state.objective,
                "attendees": _attendees_input(self.state.attendees),
                "research_notes": notes,
            }
        )
        parsed = parse_brief(_raw(result))
        self.state.brief = json.dumps(parsed)
        return self.state.brief
