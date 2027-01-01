"""Six short, student-focused safety quiz scenarios."""

from __future__ import annotations

SCENARIOS = [
    {
        "id": "offer-fee",
        "category": "Internship offer",
        "prompt": "A recruiter says you are selected without an interview and must pay a refundable Rs. 1,499 registration fee by UPI today.",
        "answer": "SCAM",
        "explanation": "Advance fees and rushed UPI transfers are strong internship scam indicators. Verify through the employer's official careers page and do not pay.",
    },
    {
        "id": "lookalike-link",
        "category": "Phishing link",
        "prompt": "A campus group shares internshalaa-careers.xyz and asks students to sign in with their placement portal password.",
        "answer": "SCAM",
        "explanation": "The domain imitates a known internship brand and requests credentials. Open the official site by typing its verified address yourself.",
    },
    {
        "id": "upi-refund",
        "category": "UPI refund",
        "prompt": "A support account says a refund is ready, sends a QR code, and tells you to enter your UPI PIN to receive it.",
        "answer": "SCAM",
        "explanation": "A UPI PIN authorizes a debit; it is never needed to receive a refund. Contact the merchant through its official app or site.",
    },
    {
        "id": "task-deposit",
        "category": "Part-time task",
        "prompt": "A Telegram task group promises Rs. 2,000/day for liking videos, but requires a wallet top-up before your first withdrawal.",
        "answer": "SCAM",
        "explanation": "Guaranteed easy earnings paired with prepaid deposits are common task-scam patterns. Do not add money to unlock wages.",
    },
    {
        "id": "official-interview",
        "category": "Recruitment process",
        "prompt": "You apply through the company careers site, interview with named staff, receive a written offer from its official email domain, and are not asked to pay.",
        "answer": "SAFE",
        "explanation": "These are positive verification signals: a traceable application route, real interview, consistent company domain, and no candidate fee. Still verify the offer independently.",
    },
    {
        "id": "voice-pressure",
        "category": "Voice note",
        "prompt": "A voice note that sounds like your placement coordinator asks you to urgently transfer a seat-confirmation fee to a personal UPI ID.",
        "answer": "SCAM",
        "explanation": "Voice can be cloned. Verify through a separate known phone number or in person, and never rely on the voice note alone to authorize payment.",
    },
]


def public_scenarios() -> list[dict[str, str]]:
    return [{key: value for key, value in scenario.items() if key != "answer"} for scenario in SCENARIOS]


def check_answer(scenario_id: str, answer: str) -> dict[str, object] | None:
    scenario = next((item for item in SCENARIOS if item["id"] == scenario_id), None)
    if scenario is None:
        return None
    return {
        "scenario_id": scenario_id,
        "correct": answer == scenario["answer"],
        "correct_answer": scenario["answer"],
        "explanation": scenario["explanation"],
    }