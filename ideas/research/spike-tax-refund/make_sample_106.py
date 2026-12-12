"""
Build FICTIONAL Form 106 PDFs for testing form106.js (run 5).
No real person, employer or number. Two layouts, two Hebrew storage orders:
  a_logical.pdf  one line per field, Hebrew in logical order
  a_visual.pdf   same, Hebrew in visual order (common in older payroll systems)
  b_columns.pdf  label / code / amount in separate columns, codes like 158/172
Usage: python3 make_sample_106.py
"""
from pathlib import Path

from bidi.algorithm import get_display
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
OUT = Path(__file__).resolve().parent / "samples106"

HEADER = [
    "דוגמה בדויה - לא טופס אמיתי",
    "טופס 106 - ריכוז משכורת וניכויים לשנת המס 2025",
    "שם המעסיק: גלידה בדויה בע\"מ   תיק ניכויים: 912345678",
    "שם העובד: דנה דוגמה   מספר עובד: 0042",
]
FIELDS_A = [
    "סה\"כ משכורת ותשלומים (158/172): 18,450.00",
    "מס הכנסה שנוכה (042): 1,236.50",
    "הפקדת עובד לקופת גמל לקצבה (086/045): 0.00",
    "תרומות (037/237): 250.00",
    "ביטוח לאומי עובד: 0.00",
    "חודשי עבודה: 7 8 9 10 11 12",
]


def page_a(path: Path, visual: bool) -> None:
    c = canvas.Canvas(str(path))
    c.setFont("DV", 11)
    y = 800
    for line in HEADER + FIELDS_A:
        c.drawRightString(560, y, get_display(line) if visual else line)
        y -= 22
    c.save()


def page_b(path: Path) -> None:
    rows = [
        ("משכורת", "158/172", "42,310.75"),
        ("מס הכנסה", "042", "3,905.00"),
        ("קופת גמל לקצבה", "086", "2,538.65"),
        ("תרומות", "037", "0.00"),
        ("ימי עבודה", "", "214"),
    ]
    c = canvas.Canvas(str(path))
    c.setFont("DV", 11)
    y = 800
    for line in ["דוגמה בדויה - לא טופס אמיתי", "טופס 106 לשנת 2024", "מעסיק: חברה בדויה בע\"מ 913579246"]:
        c.drawRightString(560, y, get_display(line))
        y -= 22
    y -= 10
    c.drawRightString(560, y, get_display("תיאור"))
    c.drawString(300, y, get_display("קוד"))
    c.drawString(120, y, get_display("סכום"))
    y -= 22
    for label, code, amount in rows:
        c.drawRightString(560, y, get_display(label))
        c.drawString(300, y, code)
        c.drawString(120, y, amount)
        y -= 22
    c.save()


def main() -> None:
    pdfmetrics.registerFont(TTFont("DV", FONT))
    OUT.mkdir(exist_ok=True)
    page_a(OUT / "a_logical.pdf", visual=False)
    page_a(OUT / "a_visual.pdf", visual=True)
    page_b(OUT / "b_columns.pdf")
    print("samples106/ written")


if __name__ == "__main__":
    main()
