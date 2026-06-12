#!/usr/bin/env python3
"""
Read "Pricing Flat File for HAVENS HEATING AND COOLING.xlsx" and emit a deduped CSV
for crm_pricing_catalog.

- Scans **every worksheet** (not only the first sheet) for the same header row.
- Normalizes text (trim, collapse spaces) so near-duplicate keys merge.
- Dedupes on (brand, model_number, price_list_name, start_date); last row wins.

Usage:
  pip install openpyxl
  python scripts/import-pricing-flat-file.py

Writes **UTF-8** to project root: pricing-catalog.csv (do NOT use PowerShell `>` redirect —
that creates UTF-16 files and breaks imports).

  python scripts/import-pricing-flat-file.py -o myfile.csv
  python scripts/import-pricing-flat-file.py --stdout   # Git Bash / cmd only

Then: npm run pricing:upsert

Stats print to stderr (row counts, sheets used).
"""

from __future__ import annotations

import argparse
import csv
import sys
from pathlib import Path

try:
    from openpyxl import load_workbook
except ImportError:
    print("Install openpyxl: pip install openpyxl", file=sys.stderr)
    sys.exit(1)

ROOT = Path(__file__).resolve().parents[1]
XLSX = ROOT / "Pricing Flat File for HAVENS HEATING AND COOLING.xlsx"
DEFAULT_CSV_OUT = ROOT / "pricing-catalog.csv"

HEADER = [
    "Brand",
    "Model Number",
    "Cost",
    "Price List Name",
    "Start Date",
]

merged: dict[tuple[str, str, str, str], list[str]] = {}
key_order: list[tuple[str, str, str, str]] = []


def normalize_cell(s: object | None) -> str:
    if s is None:
        return ""
    t = str(s).replace("\u00a0", " ").strip()
    return " ".join(t.split())


def row_to_key_and_values(
    row: tuple,
) -> tuple[tuple[str, str, str, str], list[str]] | None:
    if not row or all(c is None or str(c).strip() == "" for c in row[:5]):
        return None
    brand, model, cost, plist, sdate = (row[i] if i < len(row) else None for i in range(5))
    if brand is None or model is None:
        return None
    b = normalize_cell(brand)
    m = normalize_cell(model)
    p = normalize_cell(plist)
    if not b or not m:
        return None

    cost_val = float(cost) if cost is not None else 0.0
    sd = sdate
    if hasattr(sd, "strftime"):
        sd_str = sd.strftime("%Y-%m-%d")
    elif sd is not None:
        sd_str = normalize_cell(sd)[:10]
    else:
        sd_str = ""

    key = (b, m, p, sd_str)
    out = [b, m, f"{cost_val:.4f}", p, sd_str]
    return key, out


def collect_from_sheet(ws, sheet_name: str) -> tuple[int, int]:
    """Returns (data_rows_read, duplicates_overwritten_locally)."""
    rows_iter = ws.iter_rows(values_only=True)
    header_ok = False
    read = 0
    overwritten = 0
    for row in rows_iter:
        if not row:
            continue
        cells = [normalize_cell(h) for h in row[:5]]
        if cells == HEADER:
            header_ok = True
            continue
        if not header_ok:
            continue
        parsed = row_to_key_and_values(row)
        if not parsed:
            continue
        read += 1
        key, values = parsed
        if key in merged:
            overwritten += 1
        else:
            key_order.append(key)
        merged[key] = values
    if header_ok:
        print(f"  sheet {sheet_name!r}: {read} data rows", file=sys.stderr)
    else:
        print(f"  sheet {sheet_name!r}: (no header — skipped)", file=sys.stderr)
    return read, overwritten


def main() -> None:
    ap = argparse.ArgumentParser(description="Export pricing flat file to UTF-8 CSV.")
    ap.add_argument(
        "-o",
        "--output",
        type=Path,
        default=DEFAULT_CSV_OUT,
        help=f"Output CSV path (default: {DEFAULT_CSV_OUT.name})",
    )
    ap.add_argument(
        "--stdout",
        action="store_true",
        help="Write CSV to stdout instead of a file (avoid PowerShell redirect)",
    )
    args = ap.parse_args()

    if not XLSX.is_file():
        print(f"File not found: {XLSX}", file=sys.stderr)
        sys.exit(1)

    merged.clear()
    key_order.clear()

    wb = load_workbook(XLSX, read_only=True, data_only=True)
    print(f"Workbook sheets: {wb.sheetnames}", file=sys.stderr)
    total_read = 0
    for name in wb.sheetnames:
        ws = wb[name]
        r, _ = collect_from_sheet(ws, name)
        total_read += r
    wb.close()

    dup_within_file = total_read - len(merged)
    print(
        f"Total rows read: {total_read} | Unique keys: {len(merged)} | Merged duplicates: {dup_within_file}",
        file=sys.stderr,
    )

    def write_csv(f) -> None:
        writer = csv.writer(f)
        writer.writerow(["brand", "model_number", "cost", "price_list_name", "start_date"])
        for key in key_order:
            writer.writerow(merged[key])

    if args.stdout:
        write_csv(sys.stdout)
    else:
        out_path = args.output.resolve()
        with open(out_path, "w", encoding="utf-8", newline="") as f:
            write_csv(f)
        print(f"Wrote {out_path} ({len(key_order)} data rows, UTF-8)", file=sys.stderr)


if __name__ == "__main__":
    main()
