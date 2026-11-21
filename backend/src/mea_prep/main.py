"""Kickoff the prep Flow on one fixture meeting. Requires OPENAI_API_KEY."""

import json
import os
from pathlib import Path

from dotenv import load_dotenv

os.environ.setdefault("CREWAI_TESTING", "true")

from mea_prep.flow import PrepFlow
from mea_prep.tools.web_search import search_call_count

SAMPLE_INPUTS = {
    "account": "Northwind Analytical",
    "objective": (
        "Confirm whether their ops team will pilot an onboarding workflow this quarter."
    ),
    "attendees": [
        {
            "name": "Priya Shah",
            "title": "VP Operations",
            "company": "Northwind Analytical",
            "work_email": "priya.shah@northwind.example",
        }
    ],
}


def run() -> None:
    root = Path(__file__).resolve().parents[3]
    load_dotenv(root / "backend" / ".env")
    load_dotenv(root / ".env")
    flow = PrepFlow()
    result = flow.kickoff(inputs=SAMPLE_INPUTS)
    payload = {
        "inputs": SAMPLE_INPUTS,
        "research_notes": flow.state.research_notes,
        "brief": flow.state.brief,
        "search_call_count": search_call_count(),
        "result": str(result),
    }
    out = root / "project-context" / "2.build" / "logs" / "prep-kickoff.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, indent=2) + "\n")
    print(result)
    print(f"search_call_count={search_call_count()}")
    print(f"saved={out}")


if __name__ == "__main__":
    run()
