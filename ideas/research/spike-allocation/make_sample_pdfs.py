"""
Build sample PDF invoices from samples/*.txt, in two flavours:
  samples/pdf/logical/  Hebrew stored in logical order (modern systems)
  samples/pdf/visual/   Hebrew stored in visual order (common in older systems)
All data is invented. Usage: python3 make_sample_pdfs.py
"""
from pathlib import Path

from bidi.algorithm import get_display
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"  # has Hebrew glyphs
HERE = Path(__file__).resolve().parent


def build(src: Path, out: Path, visual: bool) -> None:
    c = canvas.Canvas(str(out))
    c.setFont("DV", 12)
    y = 800
    for line in src.read_text(encoding="utf-8").splitlines():
        c.drawRightString(550, y, get_display(line) if visual else line)
        y -= 20
    c.save()


def main() -> None:
    pdfmetrics.registerFont(TTFont("DV", FONT))
    for flavour in ("logical", "visual"):
        folder = HERE / "samples" / "pdf" / flavour
        folder.mkdir(parents=True, exist_ok=True)
        for src in sorted((HERE / "samples").glob("*.txt")):
            build(src, folder / f"{src.stem}.pdf", visual=(flavour == "visual"))
    print("samples/pdf/logical and samples/pdf/visual written")


if __name__ == "__main__":
    main()
