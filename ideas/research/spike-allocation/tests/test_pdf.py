import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE))
from checker import check, parse_invoice  # noqa: E402
from pdf_reader import extract_text, is_visual_order  # noqa: E402

SAMPLES = HERE / "samples"
NAMES = sorted(p.stem for p in SAMPLES.glob("*.txt"))


def from_txt(name):
    return check(parse_invoice((SAMPLES / f"{name}.txt").read_text(encoding="utf-8"), name))


@pytest.mark.parametrize("flavour", ["logical", "visual"])
@pytest.mark.parametrize("name", NAMES)
def test_pdf_gives_same_result_as_text(flavour, name):
    pdf = SAMPLES / "pdf" / flavour / f"{name}.pdf"
    r_pdf = check(parse_invoice(extract_text(pdf), name))
    r_txt = from_txt(name)
    assert r_pdf.status == r_txt.status
    assert r_pdf.problems == r_txt.problems
    assert r_pdf.invoice.allocation == r_txt.invoice.allocation
    assert r_pdf.invoice.before_vat == r_txt.invoice.before_vat
    assert r_pdf.invoice.supplier == r_txt.invoice.supplier


def test_detects_visual_order():
    assert is_visual_order("10234 סמ תינובשח\n03/11/2026 :ךיראת")
    assert not is_visual_order("חשבונית מס 10234\nתאריך: 03/11/2026")
