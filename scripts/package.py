"""Builds public/mix-aura-projeto.zip from an allowlist and validates it (open, CRC, extract, hash compare)."""
import hashlib, os, shutil, sys, tempfile, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'mix-aura-projeto.zip')
INCLUDE = ['src', 'public', 'scripts', 'package.json', 'tsconfig.json', 'tsconfig.app.json', 'vite.config.ts', 'tailwind.config.ts',
           'postcss.config.js', 'zite.config.json', 'README.md', 'OVERVIEW.md', 'TESTES.md', 'INSTALAR.md']
SKIP = ('.env', '.tsbuildinfo', '.DS_Store', 'mix-aura-projeto.zip')
def files():
    for item in INCLUDE:
        p = os.path.join(ROOT, item)
        if os.path.isfile(p): yield item
        for d, _, fs in os.walk(p):
            for f in fs:
                rel = os.path.relpath(os.path.join(d, f), ROOT)
                if not any(rel.endswith(s) or os.path.basename(rel).startswith('.env') for s in SKIP): yield rel
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
lst = sorted(set(files()))
tmp = OUT + '.tmp'
with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for rel in lst: z.write(os.path.join(ROOT, rel), 'mix-aura/' + rel)
# validation
with zipfile.ZipFile(tmp) as z:
    assert z.testzip() is None, 'CRC falhou'
    names = z.namelist()
    assert len(names) == len(lst), 'arquivos ausentes'
    d = tempfile.mkdtemp(); z.extractall(d)
for rel in lst:
    ext = os.path.join(d, 'mix-aura', rel)
    assert os.path.getsize(ext) == os.path.getsize(os.path.join(ROOT, rel)) and sha(ext) == sha(os.path.join(ROOT, rel)), f'diferente: {rel}'
for must in ['src/audio/engine.ts', 'src/audio/presets.ts', 'package.json', 'INSTALAR.md']:
    assert must in lst and os.path.getsize(os.path.join(ROOT, must)) > 0, f'faltando {must}'
assert not any('.env' in n for n in names), 'segredo no pacote'
shutil.rmtree(d); os.replace(tmp, OUT)
print(f'OK {len(lst)} arquivos, {os.path.getsize(OUT)} bytes, todos extraídos e com SHA-256 idêntico')
