import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from checker import check, parse_invoice  # noqa: E402

SAMPLES = Path(__file__).resolve().parent.parent / "samples"


def run(name):
    return check(parse_invoice((SAMPLES / name).read_text(encoding="utf-8"), name))


def test_valid_invoice_ok():
    r = run("inv_001.txt")
    assert r.status == "OK" and r.invoice.allocation.endswith("123456789")
    assert r.invoice.before_vat == 12500.0


def test_missing_number_above_threshold():
    r = run("inv_002.txt")
    assert r.status == "EXCEPTION"
    assert "חסר מספר הקצאה" in r.problems
    assert "דפוס השרון" in r.supplier_message and "877" in r.supplier_message


def test_placeholder_customer_id_is_exception_even_with_number():
    r = run("inv_003.txt")
    assert r.status == "EXCEPTION"
    assert any("999999998" in p for p in r.problems)


def test_below_threshold_not_required():
    assert run("inv_004.txt").status == "NOT_REQUIRED"


def test_estimated_amount_at_threshold_and_bad_format():
    r = run("inv_005.txt")
    assert r.invoice.before_vat_estimated and r.invoice.before_vat == 5000.0
    assert r.status == "EXCEPTION"
    assert any("פורמט חשוד" in p for p in r.problems)


def test_exactly_threshold_requires_number():
    text = 'חשבונית מס 1\nספק: א   ע.מ. 1\nלקוח: ב   ע.מ. 2\nתאריך: 1/1/2027\nסה"כ לפני מע"מ: 5,000.00\n'
    assert check(parse_invoice(text)).status == "EXCEPTION"


def test_no_amount_is_manual_check():
    r = check(parse_invoice("חשבונית מס 2\nספק: א   ע.מ. 1\n"))
    assert r.status == "EXCEPTION" and "ידנית" in r.problems[0]


def test_full_length_allocation_number_ok():
    from checker import short_allocation
    r = run("inv_001.txt")
    assert r.status == "OK"
    assert short_allocation(r.invoice.allocation) == "123456789"


def test_invalid_supplier_vat_id_flagged():
    r = run("inv_005.txt")
    assert any("ספרת ביקורת" in p for p in r.problems)


def test_israeli_id_check_digit():
    from checker import valid_israeli_id
    assert valid_israeli_id("516179157")      # known valid company number (python-stdnum example)
    assert not valid_israeli_id("516179158")
    assert not valid_israeli_id("12345678A")
