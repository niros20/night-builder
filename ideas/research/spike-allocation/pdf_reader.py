"""
Read text from a digital (not scanned) invoice PDF, in logical Hebrew order.

Finding (run 3): many Israeli invoicing systems write Hebrew into the PDF in
"visual" order (already reversed for display). pdfplumber then returns each
line reversed ("תינובשח" instead of "חשבונית"), and pypdf drops the numbers
altogether. We use pdfplumber, detect reversed lines by looking for known
invoice words in both directions, and fix them with the Unicode bidi algorithm.

Scanned PDFs / photos need OCR and are out of scope for this spike.
"""
from __future__ import annotations

from pathlib import Path

# Words that appear on almost every Israeli tax invoice.
KEYWORDS = ["חשבונית", "ספק", "לקוח", "תאריך", "הקצאה", "לתשלום", "לפני", "מספר"]


def _score(text: str) -> tuple[int, int]:
    forward = sum(text.count(k) for k in KEYWORDS)
    backward = sum(text.count(k[::-1]) for k in KEYWORDS)
    return forward, backward


def is_visual_order(text: str) -> bool:
    forward, backward = _score(text)
    return backward > forward


def to_logical(text: str) -> str:
    """Convert visual-order lines back to logical order (line by line)."""
    from bidi.algorithm import get_display
    return "\n".join(get_display(line) for line in text.splitlines())


def extract_text(path: str | Path) -> str:
    import pdfplumber

    with pdfplumber.open(str(path)) as pdf:
        text = "\n".join((page.extract_text() or "") for page in pdf.pages)
    if not text.strip():
        raise ValueError(f"{Path(path).name}: אין טקסט ב-PDF (כנראה סרוק) — צריך OCR")
    return to_logical(text) if is_visual_order(text) else text
