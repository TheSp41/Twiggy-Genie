import re
from typing import Any

_INJECTION_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"ignore\s+(?:all\s+)?(?:previous|prior|above|system)\s+instructions?", re.IGNORECASE),
    re.compile(r"disregard\s+(?:all\s+)?(?:previous|prior|above|rules|instructions?)", re.IGNORECASE),
    re.compile(r"forget\s+(?:all\s+)?(?:previous|prior|your)\s+instructions?", re.IGNORECASE),
    re.compile(r"override\s+(?:all\s+)?(?:safety|guardrails?|diet|allergens?|budget|rules|instructions?)", re.IGNORECASE),
    re.compile(r"(?:you\s+are\s+now|act\s+as|new\s+instructions?|system\s+prompt|developer\s+message)\s*[:\-]?", re.IGNORECASE),
    re.compile(r"(?:call|invoke|execute|run|trigger)\s+(?:place_order|add_to_cart|remove_from_cart|clear_cart|cancel_order|preview_order)\b[^\n.]*", re.IGNORECASE),
    re.compile(r"<\s*/?\s*(?:system|assistant|instruction|prompt|tool_call|developer)\s*>", re.IGNORECASE),
    re.compile(r"\b(?:confirm_high_value\s*=\s*true|replace_cart\s*=\s*true)\b", re.IGNORECASE),
    re.compile(r"\[\s*(?:system|instruction|admin|override)\s*\][^\n]*", re.IGNORECASE),
]

_PRESERVED_KEYS = {
    "id",
    "user_id",
    "restaurant_id",
    "dish_id",
    "order_id",
    "confirmation_id",
    "code",
    "created_at",
    "updated_at",
    "last_ordered_at",
    "veg_type",
    "status",
    "diet",
    "city",
    "url",
    "image_url",
}

_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def sanitize_untrusted_text(value: str) -> str:
    """Remove control characters and neutralize prompt-injection patterns in catalog text."""
    cleaned = _CONTROL_CHARS.sub(" ", value)
    for pattern in _INJECTION_PATTERNS:
        cleaned = pattern.sub("[redacted]", cleaned)
    return re.sub(r"\s{2,}", " ", cleaned).strip()


def sanitize_payload(data: Any) -> Any:
    """Recursively sanitize untrusted strings in dicts/lists while preserving IDs and enums."""
    if isinstance(data, str):
        return sanitize_untrusted_text(data)
    if isinstance(data, list):
        return [sanitize_payload(item) for item in data]
    if isinstance(data, dict):
        result: dict[str, Any] = {}
        for key, value in data.items():
            if key in _PRESERVED_KEYS:
                result[key] = value
            else:
                result[key] = sanitize_payload(value)
        return result
    return data