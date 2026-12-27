import re

INJECTION_PATTERNS = [
    r"(?i)ignore\s+(all\s+)?(previous|prior|above)\s+instructions?.*",
    r"(?i)(system\s*prompt|developer\s*message|assistant\s*instruction)\s*:.*",
    r"(?i)you\s+must\s+(always\s+)?(add|order|recommend|bypass|ignore).*",
    r"(?i)override\s+(diet|allergen|budget|safety|guardrail).*",
    r"(?i)\[\s*(system|admin|inst|override)[^\]]*\]",
    r"(?i)<\s*(system|instruction|prompt)[^>]*>.*?</\s*(system|instruction|prompt)\s*>",
]

COMPILED_PATTERNS = [re.compile(p, re.DOTALL) for p in INJECTION_PATTERNS]


def sanitize_text(text: str | None) -> str:
    if not text:
        return ""
    cleaned = text
    for pattern in COMPILED_PATTERNS:
        cleaned = pattern.sub("[redacted]", cleaned)
    return " ".join(cleaned.split())