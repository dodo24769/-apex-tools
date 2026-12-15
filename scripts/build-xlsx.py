"""Builds the ApexRx formulary workbook from the exported CSVs.

    python scripts/build-xlsx.py <export-dir> <out.xlsx>

One sheet per table, each with a frozen, filterable header row, sized
columns and wrapped text, so it opens ready to read and filter.
"""
import csv
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])

SHEETS = [
    ("Doses", "doses.csv", {"Dose as written": 44, "Species / comment on the dose": 30, "Notes": 60, "Calculated amounts": 26, "Section": 34, "Drug": 30, "Species group": 24}),
    ("Study references", "references.csv", {"Study citation": 110, "Species group": 24}),
    ("Drug notes", "drug-notes.csv", {"Note about the drug": 90, "Section": 34, "Drug": 30, "Species group": 24}),
    ("Held back for review", "withheld.csv", {"Row as written": 40, "Why it was held back": 40, "Doses on that row": 60, "Section": 34, "Species group": 24}),
]

HEAD_FILL = PatternFill("solid", fgColor="1E1E1E")
HEAD_FONT = Font(color="FFFFFF", bold=True)

wb = Workbook()
wb.remove(wb.active)

for title, filename, widths in SHEETS:
    rows = list(csv.reader((SRC / filename).open(encoding="utf-8-sig", newline="")))
    ws = wb.create_sheet(title)
    for row in rows:
        ws.append(row)

    header = rows[0]
    for i, name in enumerate(header, start=1):
        c = ws.cell(row=1, column=i)
        c.fill, c.font = HEAD_FILL, HEAD_FONT
        c.alignment = Alignment(vertical="center")
        ws.column_dimensions[get_column_letter(i)].width = widths.get(name, max(12, min(len(name) + 4, 22)))

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(header))}{len(rows)}"
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = Alignment(vertical="top", wrap_text=True)

    # Reference numbers read as numbers so they sort and match the other sheet.
    if title == "Study references":
        for r in range(2, len(rows) + 1):
            try:
                ws.cell(row=r, column=2).value = int(ws.cell(row=r, column=2).value)
            except (TypeError, ValueError):
                pass

wb.save(OUT)
print(OUT, OUT.stat().st_size)
