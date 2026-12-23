from pathlib import Path
import datetime
import shutil

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'redesign.html'
BACKUP = Path(r'C:\Users\fizan\AppData\Local\Temp\opencode\redesign.backup-before-minimalist-style.html')
HEAD = ROOT / 'tools' / 'minimal_head.html'
BODY = ROOT / 'tools' / 'minimal_body.html'
SCRIPT_HEAD = ROOT / 'tools' / 'minimal_script_head.js'
SCRIPT_TAIL = ROOT / 'tools' / 'minimal_script_tail.js'
TARGETS = [ROOT / 'redesign.html', ROOT / 'web-dashboard' / 'redesign.html']

start_marker = '    // 3D DIGITAL TWIN & KINEMATICS ENGINE'
end_marker = '/* ========= Controls & rendering ========= */'
backup_text = SRC.read_text(encoding='utf-8')
BACKUP.write_text(backup_text, encoding='utf-8')
src = BACKUP.read_text(encoding='utf-8')
start = src.index(start_marker)
end = src.index(end_marker)
three_d = src[start:end].rstrip() + '\n'
parts = [
    HEAD.read_text(encoding='utf-8').rstrip() + '\n',
    BODY.read_text(encoding='utf-8').rstrip() + '\n',
    SCRIPT_HEAD.read_text(encoding='utf-8').rstrip() + '\n\n',
    three_d + '\n',
    SCRIPT_TAIL.read_text(encoding='utf-8').rstrip() + '\n',
    '  </script>\n</body>\n</html>\n'
]
output = ''.join(parts)
for target in TARGETS:
    target.write_text(output, encoding='utf-8')
print(f'backup: {BACKUP}')
for target in TARGETS:
    print(f'wrote: {target} ({target.stat().st_size} bytes)')
