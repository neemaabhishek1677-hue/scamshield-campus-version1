"""Optional LLM wording layer with deterministic output as the reliable default."""

from __future__ import annotations

import json

import requests

from app.config import LLM_API_KEY, LLM_API_URL, LLM_MODEL, LLM_TIMEOUT_SECONDS, USE_LLM_EXPLANATIONS
from app.schemas import ScanResponse


def enrich_explanation(response: ScanResponse) -> ScanResponse:
    if not USE_LLM_EXPLANATIONS or not LLM_API_KEY:
        return response

    payload = {
        "model": LLM_MODEL,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "system",
                "content": (
                    "Explain an existing campus scam scan in plain language. Do not change its risk score, "
                    "verdict, flags, evidence, or facts. Return JSON with summary (1-2 short sentences) and "
                    "recommended_actions (2-3 safe, actionable strings). Never claim a scan proves content is safe."
                ),
            },
            {"role": "user", "content": json.dumps(response.model_dump(mode="json"), ensure_ascii=True)},
        ],
    }
    try:
        result = requests.post(
            LLM_API_URL,
            headers={"Authorization": f"Bearer {LLM_API_KEY}", "Content-Type": "application/json"},
            json=payload,
            timeout=LLM_TIMEOUT_SECONDS,
        )
        result.raise_for_status()
        content = result.json()["choices"][0]["message"]["content"]
        generated = json.loads(content)
        summary = generated.get("summary")
        actions = generated.get("recommended_actions")
        if isinstance(summary, str) and summary.strip() and isinstance(actions, list):
            clean_actions = [item.strip()[:300] for item in actions if isinstance(item, str) and item.strip()]
            if clean_actions:
                return response.model_copy(update={"summary": summary.strip()[:700], "recommended_actions": clean_actions[:4]})
    except (requests.RequestException, ValueError, KeyError, TypeError, IndexError):
        pass
    return response