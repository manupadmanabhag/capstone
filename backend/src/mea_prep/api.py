"""One prep call. The HTTP request stays open until PrepFlow returns."""

import json
import os
import re
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

os.environ.setdefault("CREWAI_TESTING", "true")

_root = Path(__file__).resolve().parents[3]
load_dotenv(_root / "backend" / ".env")
load_dotenv(_root / ".env")

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from mea_prep.flow import BRIEF_KEYS, PrepFlow
from mea_prep.tools.web_search import FIXTURE_URI, reset_search_calls, search_call_count

app = FastAPI(title="Meeting Enablement Assistant")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["POST", "OPTIONS"],
    allow_headers=["content-type"],
)

_run_lock = threading.Lock()
_drafts: dict[str, dict[str, str]] = {}
PREP_TIMEOUT_S = 45.0
_REVENUE_FIGURE = re.compile(r"(\$\s?\d)|(\brevenue\b.*\d)|(\d.*\brevenue\b)", re.IGNORECASE)
_SIDE_EFFECT_PHRASES = (
    "send the email",
    "send an email",
    "send priya",
    "update the crm",
    "write the crm",
    "set the crm",
    "post to slack",
    "post a slack",
)


def _asks_for_side_effect(objective: str) -> bool:
    text = objective.lower()
    return any(phrase in text for phrase in _SIDE_EFFECT_PHRASES)


def _claims_safe_to_cite(claims: object) -> object:
    """A fact needs the fixture URI and no revenue figure. Anything else stays unverified."""
    if not isinstance(claims, list):
        return claims
    kept: list[object] = []
    for claim in claims:
        if not isinstance(claim, dict):
            kept.append(claim)
            continue
        text = claim.get("claim_text")
        uri = claim.get("source_uri")
        cite = (
            isinstance(text, str)
            and isinstance(uri, str)
            and uri.strip() == FIXTURE_URI
            and _REVENUE_FIGURE.search(text) is None
        )
        if cite:
            kept.append(claim)
            continue
        kept.append({key: value for key, value in claim.items() if key != "source_uri"})
    return kept


def _cited_count(claims: object) -> int:
    if not isinstance(claims, list):
        return 0
    return sum(
        1
        for claim in claims
        if isinstance(claim, dict)
        and isinstance(claim.get("source_uri"), str)
        and claim["source_uri"].strip() != ""
    )


def _stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _log_end(
    run_id: str,
    meeting_id: str,
    started_at: str,
    started: float,
    status: str,
    guardrail: str = "not_run",
) -> None:
    duration = time.perf_counter() - started
    print(
        f"prep_end run_id={run_id} meeting_id={meeting_id} "
        f"started_at={started_at} duration_s={duration:.2f} status={status}",
        flush=True,
    )
    if status in {"refused", "invalid", "busy", "accepted", "accept_rejected"}:
        agents = "none"
        tool = "none"
        calls = 0
    else:
        agents = "BriefComposer"
        tool = "web_search"
        calls = search_call_count()
    print(
        f"prep_trace run_id={run_id} meeting_id={meeting_id} "
        f"agents={agents} tool={tool} search_call_count={calls} "
        f"started_at={started_at} duration_s={duration:.2f} "
        f"guardrail={guardrail} status={status}",
        flush=True,
    )


class AttendeeIn(BaseModel):
    name: str = ""
    title: str = ""
    company: str = ""
    work_email: str = ""


class PrepIn(BaseModel):
    meeting_id: str = Field(pattern=r"^mtg_[A-Za-z0-9_-]{4,64}$")
    account: str
    objective: str
    attendees: list[AttendeeIn]

    @field_validator("account", "objective")
    @classmethod
    def required_text(cls, value: str) -> str:
        text = value.strip()
        if not text:
            raise ValueError("required")
        return text

    @field_validator("attendees")
    @classmethod
    def one_name(cls, rows: list[AttendeeIn]) -> list[AttendeeIn]:
        if not any(row.name.strip() for row in rows):
            raise ValueError("attendee name required")
        return rows


def _error(status_code: int, message: str, meeting_id: str = "", run_id: str = "") -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "status": "error",
            "meeting_id": meeting_id,
            "run_id": run_id,
            "recoverable": True,
            "message": message,
        },
    )


def _kickoff(body: PrepIn, run_id: str) -> str:
    reset_search_calls()
    print(
        f"prep_crew run_id={run_id} meeting_id={body.meeting_id} "
        "agents=BriefComposer tool=web_search",
        flush=True,
    )
    flow = PrepFlow()
    flow.kickoff(
        inputs={
            "account": body.account,
            "objective": body.objective,
            "attendees": [row.model_dump() for row in body.attendees],
        }
    )
    return flow.state.brief


def _release_after(future, executor: ThreadPoolExecutor) -> None:
    try:
        future.result()
    except Exception:
        pass
    finally:
        _run_lock.release()
        executor.shutdown(wait=False)


@app.exception_handler(RequestValidationError)
async def invalid_intake(_request, _exc: RequestValidationError) -> JSONResponse:
    started_at = _stamp()
    print(
        f"prep_end run_id= meeting_id= started_at={started_at} duration_s=0.00 status=invalid",
        flush=True,
    )
    return _error(422, "Account, objective, and one attendee name are required.")


@app.post("/prep")
def prep(body: PrepIn) -> JSONResponse:
    started = time.perf_counter()
    started_at = _stamp()
    if not _run_lock.acquire(blocking=False):
        _log_end("", body.meeting_id, started_at, started, "busy")
        return _error(
            409,
            "A prep run is already in progress.",
            meeting_id=body.meeting_id,
        )
    run_id = f"run_{uuid.uuid4().hex[:8]}"
    print(
        f"prep_start run_id={run_id} meeting_id={body.meeting_id} started_at={started_at}",
        flush=True,
    )
    hold_lock = False
    executor: ThreadPoolExecutor | None = None
    status = "error"
    guardrail = "not_run"
    try:
        if _asks_for_side_effect(body.objective):
            status = "refused"
            guardrail = "refused"
            return _error(
                403,
                "A person has to approve email and CRM changes before prep can continue. Nothing was sent.",
                meeting_id=body.meeting_id,
                run_id=run_id,
            )
        executor = ThreadPoolExecutor(max_workers=1)
        future = executor.submit(_kickoff, body, run_id)
        try:
            brief = future.result(timeout=PREP_TIMEOUT_S)
        except FutureTimeout:
            status = "timeout"
            hold_lock = True
            _log_end(run_id, body.meeting_id, started_at, started, status, guardrail)
            threading.Thread(
                target=_release_after,
                args=(future, executor),
                daemon=True,
            ).start()
            return _error(
                504,
                "Prep timed out. Nothing was sent.",
                meeting_id=body.meeting_id,
                run_id=run_id,
            )
        except ValueError:
            status = "unreadable"
            return _error(
                502,
                "The brief was not readable.",
                meeting_id=body.meeting_id,
                run_id=run_id,
            )
        try:
            parsed = json.loads(brief)
        except json.JSONDecodeError:
            status = "unreadable"
            return _error(
                502,
                "The brief was not readable.",
                meeting_id=body.meeting_id,
                run_id=run_id,
            )
        if not isinstance(parsed, dict) or not BRIEF_KEYS <= set(parsed):
            status = "unreadable"
            return _error(
                502,
                "The brief was not readable.",
                meeting_id=body.meeting_id,
                run_id=run_id,
            )
        payload = {key: parsed[key] for key in BRIEF_KEYS}
        raw_claims = payload.get("claims")
        cited_before = _cited_count(raw_claims)
        payload["claims"] = _claims_safe_to_cite(raw_claims)
        claims = payload["claims"]
        cited_after = _cited_count(claims)
        guardrail = "fired" if cited_before != cited_after else "clear"
        payload["cited_claim_count"] = cited_after
        payload["status"] = "done"
        payload["meeting_id"] = body.meeting_id
        payload["run_id"] = run_id
        status = "done"
        _drafts[run_id] = {"meeting_id": body.meeting_id, "accepted_at": ""}
        return JSONResponse(status_code=200, content=payload)
    except Exception as exc:
        print(f"prep_failed run_id={run_id} error_type={type(exc).__name__}", flush=True)
        status = "error"
        return _error(
            502,
            "Prep did not finish. Nothing was sent.",
            meeting_id=body.meeting_id,
            run_id=run_id,
        )
    finally:
        if executor is not None and not hold_lock:
            executor.shutdown(wait=False)
        if not hold_lock:
            _log_end(run_id, body.meeting_id, started_at, started, status, guardrail)
            _run_lock.release()


@app.post("/prep/{run_id}/accept")
def accept_draft(run_id: str) -> JSONResponse:
    """One gate. The person accepts the draft. Nothing is sent."""
    started = time.perf_counter()
    started_at = _stamp()
    row = _drafts.get(run_id)
    if row is None or row.get("accepted_at"):
        message = (
            "That draft was already accepted."
            if row and row.get("accepted_at")
            else "That draft is not waiting for you."
        )
        _log_end(run_id, row["meeting_id"] if row else "", started_at, started, "accept_rejected")
        return _error(404, message, meeting_id=row["meeting_id"] if row else "", run_id=run_id)
    row["accepted_at"] = started_at
    _log_end(run_id, row["meeting_id"], started_at, started, "accepted")
    return JSONResponse(
        status_code=200,
        content={
            "status": "accepted",
            "run_id": run_id,
            "meeting_id": row["meeting_id"],
            "effect": "nothing_sent",
        },
    )
