from pathlib import Path
p = Path('tools/minimal_head.html')
s = p.read_text(encoding='utf-8')
repls = [
 ("main { flex: 1 1 auto; display: grid; grid-template-columns: minmax(0, 1fr) 452px; min-height: 0; }",
  "main { flex: 1 1 auto; display: grid; grid-template-rows: minmax(320px, 54vh) auto; min-height: 0; overflow: hidden; }"),
 (".stage { position: relative; min-height: 560px; display: flex; align-items: center; justify-content: center; overflow: hidden; border-right: 1px solid var(--line); }",
  ".stage { position: relative; min-height: 560px; display: flex; align-items: center; justify-content: center; overflow: hidden; border-bottom: 1px solid var(--line); }"),
 (".remote { overflow-y: auto; padding: 18px 18px 34px; background: var(--surface); scrollbar-width: thin; scrollbar-color: var(--line) transparent; }",
  ".remote { overflow-y: auto; padding: 18px 24px 34px; background: var(--surface); display: grid; gap: 16px; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }"),
]
for a,b in repls:
    if a not in s:
        raise SystemExit('MISSING: ' + a[:80])
    s = s.replace(a,b,1)
anchor = "    @media (max-width: 1040px)"
addition = """    .console-top { display: grid; grid-template-columns: 1fr 118px; gap: 16px; align-items: stretch; grid-column: 1 / -1; }
    .power-area { display: flex; flex-direction: column; gap: 8px; align-items: flex-end; justify-content: space-between; }
    .power-area .remote-title, .power-area .remote-model, .power-area .temp-note { text-align: right; }
    .temp-row { grid-column: 1 / -1; }
    .range-labels { grid-column: 1 / -1; }
    .console-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; grid-column: 1 / -1; }
    .console-col { display: grid; gap: 16px; }
    .remote-section.energy { grid-column: 1 / -1; }
    .foot { grid-column: 1 / -1; }
"""
if anchor not in s:
    raise SystemExit('anchor missing')
s = s.replace(anchor, addition + anchor, 1)
p.write_text(s, encoding='utf-8')
print('updated head')