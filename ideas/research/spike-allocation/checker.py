"""
Prototype: check incoming supplier invoices for Israeli allocation numbers (מספר הקצאה).

Research spike only. It does NOT call the Tax Authority. It reads invoice text
(in a real product: OCR/LLM output from PDFs in the office's email or WhatsApp),
applies the rules, and writes an Excel exceptions report plus a ready-to-send
message for each supplier that must reissue an invoice.

Usage:
    python3 checker.py samples/ report.xlsx
    python3 checker.py samples/pdf/visual report.xlsx   # PDFs too
"""
from __future__ import annotations

import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

# Rules as of 1.6.2026 (see ideas/research/broad/06-allocation-number-checker.md).
THRESHOLD_BEFORE_VAT = 5000.0
VAT_RATE = 0.18
PLACEHOLDER_CUSTOMER_ID = "999999998"  # "casual customer" ID: invoice is not deductible
# Per the Tax Authority spec: the full number is long (25-26 digits in official
# examples, field up to 30 chars); the "short" number is its 9 right-most digits,
# and printing only those 9 is allowed. No check digit is documented.
SHORT_LEN = 9
FULL_LEN_RANGE = range(20, 31)


def short_allocation(number: str) -> str:
    """Last 9 digits: the part used in VAT reports and for comparisons."""
    return number[-SHORT_LEN:]


def valid_allocation_format(number: str) -> bool:
    return number.isdigit() and (len(number) == SHORT_LEN or len(number) in FULL_LEN_RANGE)


def valid_israeli_id(number: str) -> bool:
    """9-digit Israeli ID / company (ח.פ.) / dealer number check digit (Luhn)."""
    if not number.isdigit() or len(number) > 9:
        return False
    total = 0
    for i, ch in enumerate(number.zfill(9)):
        d = int(ch) * (1 if i % 2 == 0 else 2)
        total += d - 9 if d > 9 else d
    return total % 10 == 0


@dataclass
class Invoice:
    file: str
    invoice_no: str = ""
    supplier: str = ""
    supplier_id: str = ""
    customer_id: str = ""
    date: str = ""
    before_vat: float | None = None
    total: float | None = None
    allocation: str = ""
    before_vat_estimated: bool = False


@dataclass
class Result:
    invoice: Invoice
    status: str  # OK / EXCEPTION / NOT_REQUIRED
    problems: list[str] = field(default_factory=list)
    supplier_message: str = ""


def _num(s: str) -> float:
    return float(s.replace(",", ""))


def parse_invoice(text: str, file: str = "") -> Invoice:
    inv = Invoice(file=file)
    if m := re.search(r"חשבונית מס(?:/קבלה)?\s+(\S+)", text):
        inv.invoice_no = m.group(1)
    if m := re.search(r"ספק:\s*(.+?)\s+ע\.מ\.\s*(\d+)", text):
        inv.supplier, inv.supplier_id = m.group(1).strip(), m.group(2)
    if m := re.search(r"לקוח:\s*.+?\s+ע\.מ\.\s*(\d+)", text):
        inv.customer_id = m.group(1)
    if m := re.search(r"תאריך:\s*(\S+)", text):
        inv.date = m.group(1)
    if m := re.search(r"לפני מע\"מ:\s*([\d,]+(?:\.\d+)?)", text):
        inv.before_vat = _num(m.group(1))
    if m := re.search(r"לתשלום:\s*([\d,]+(?:\.\d+)?)", text):
        inv.total = _num(m.group(1))
    if m := re.search(r"מספר הקצאה:\s*(\S+)", text):
        inv.allocation = m.group(1)
    if inv.before_vat is None and inv.total is not None:
        inv.before_vat = round(inv.total / (1 + VAT_RATE), 2)
        inv.before_vat_estimated = True
    return inv


def check(inv: Invoice) -> Result:
    if inv.before_vat is None:
        return Result(inv, "EXCEPTION", ["לא נמצא סכום בחשבונית — לבדוק ידנית"])
    if inv.before_vat < THRESHOLD_BEFORE_VAT:
        return Result(inv, "NOT_REQUIRED")

    problems = []
    if inv.customer_id == PLACEHOLDER_CUSTOMER_ID:
        problems.append("החשבונית הוצאה ל'לקוח מזדמן' (999999998) — לא ניתנת לקיזוז")
    if not inv.allocation:
        problems.append("חסר מספר הקצאה")
    elif not valid_allocation_format(inv.allocation):
        problems.append(f"מספר הקצאה בפורמט חשוד: {inv.allocation}")
    if inv.supplier_id and not valid_israeli_id(inv.supplier_id):
        problems.append(f"ספרת ביקורת שגויה במספר העוסק של הספק: {inv.supplier_id}")
    if inv.before_vat_estimated:
        problems.append("הסכום לפני מע\"מ חושב מתוך הסה\"כ — לוודא")

    blocking = [p for p in problems if not p.startswith("הסכום לפני")]
    if not blocking:
        return Result(inv, "OK", problems)
    return Result(inv, "EXCEPTION", problems, supplier_message(inv, blocking))


def supplier_message(inv: Invoice, problems: list[str]) -> str:
    reason = "; ".join(problems)
    return (
        f"שלום {inv.supplier},\n"
        f"לגבי חשבונית {inv.invoice_no} מתאריך {inv.date} "
        f"על סך {inv.before_vat:,.2f} ₪ לפני מע\"מ: {reason}.\n"
        "לפי הכללים מ-1.6.2026 אנחנו לא יכולים לקזז את המע\"מ בלי מספר הקצאה תקף. "
        "נבקש להנפיק חשבונית מתוקנת עם מספר הקצאה. תודה!"
    )


def write_report(results: list[Result], out: Path) -> None:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill

    wb = Workbook()
    ws = wb.active
    ws.title = "חריגים"
    ws.sheet_view.rightToLeft = True
    headers = ["סטטוס", "ספק", "ע.מ. ספק", "חשבונית", "תאריך", "לפני מע\"מ",
               "מספר הקצאה", "בעיות", "הודעה לספק", "קובץ"]
    ws.append(headers)
    for c in ws[1]:
        c.font = Font(bold=True)
    fills = {"EXCEPTION": "F8D7DA", "OK": "D4EDDA", "NOT_REQUIRED": "EEEEEE"}
    labels = {"EXCEPTION": "חריג", "OK": "תקין", "NOT_REQUIRED": "מתחת לסף"}
    order = {"EXCEPTION": 0, "OK": 1, "NOT_REQUIRED": 2}
    for r in sorted(results, key=lambda r: order[r.status]):
        i = r.invoice
        ws.append([labels[r.status], i.supplier, i.supplier_id, i.invoice_no, i.date,
                   i.before_vat, i.allocation, "\n".join(r.problems), r.supplier_message, i.file])
        ws.cell(ws.max_row, 1).fill = PatternFill("solid", fgColor=fills[r.status])
    for col, width in zip("ABCDEFGHIJ", [10, 20, 12, 10, 12, 12, 14, 45, 60, 14]):
        ws.column_dimensions[col].width = width
    wb.save(out)


def read_any(path: Path) -> str:
    """Text files as-is; digital PDFs via pdf_reader (fixes visual-order Hebrew)."""
    if path.suffix.lower() == ".pdf":
        from pdf_reader import extract_text
        return extract_text(path)
    return path.read_text(encoding="utf-8")


def main(argv: list[str]) -> int:
    folder = Path(argv[1] if len(argv) > 1 else "samples")
    out = Path(argv[2] if len(argv) > 2 else "report.xlsx")
    results = [check(parse_invoice(read_any(p), p.name))
               for p in sorted(folder.iterdir()) if p.suffix.lower() in (".txt", ".pdf")]
    write_report(results, out)
    n_exc = sum(r.status == "EXCEPTION" for r in results)
    print(f"{len(results)} חשבוניות נבדקו, {n_exc} חריגים. דוח: {out}")
    for r in results:
        if r.status == "EXCEPTION":
            print(f"- {r.invoice.file}: {'; '.join(r.problems)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
