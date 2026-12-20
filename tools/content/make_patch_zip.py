import os, subprocess, zipfile

root = os.getcwd()
raw = subprocess.run(['git', '-c', 'core.quotepath=false', 'status', '--porcelain', '-uall', '-z'],
                     capture_output=True, check=True).stdout
entries = raw.split(b'\x00')
paths = []
for entry in entries:
    if not entry:
        continue
    path = entry[3:].decode('utf-8')
    if path == 'package-lock.json':
        continue
    paths.append(path)

missing = [p for p in paths if not os.path.exists(p)]
out = '/downloads/Hos-Eroaf-Services-Full.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in paths:
        if os.path.exists(p):
            z.write(p, p)
    for extra in ('NOTES-AR.md', 'APPLY.md'):
        if os.path.exists(extra) and extra not in paths:
            z.write(extra, extra)

names = zipfile.ZipFile(out).namelist()
lit = [n for n in names if n.startswith('resources/content/liturgy/') and n.endswith('.json')]
print('paths:', len(paths), 'missing:', len(missing))
print('entries:', len(names), 'liturgy json:', len(lit))
print('size MB:', round(os.path.getsize(out) / 1048576, 1))
print('sample:', [n for n in names if 'liturgy/' in n and not n.startswith('resources/content/liturgy/prologue')][:3])
