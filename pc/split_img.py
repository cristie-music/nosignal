"""Режет образ диска на части для GitHub (лимит 100 МБ на файл).

    python split_img.py путь\\к\\WIN95.img [ещё образы...]

Рядом с этим скриптом создаются WIN95.img.part01.bin, part02.bin, ... и список
частей WIN95.img.json - его читает index.html. Старые части образа удаляются.
Сам .img игре не нужен, в git его класть нельзя.
"""
import hashlib, json, sys
from pathlib import Path

PART = 24 * 1024 * 1024   # меньше 25 МБ - пройдёт и загрузка через сайт GitHub
OUT = Path(__file__).resolve().parent

for src in map(Path, sys.argv[1:]):
    for old in OUT.glob(src.name + '.part*.bin'):
        old.unlink()
    whole, parts = hashlib.md5(), []
    with src.open('rb') as f:
        while data := f.read(PART):
            name = f'{src.name}.part{len(parts) + 1:02d}.bin'
            (OUT / name).write_bytes(data)
            whole.update(data)
            parts.append({'file': name, 'size': len(data)})
    # Проверка: части, прочитанные с диска подряд, дают исходный образ
    check = hashlib.md5()
    for p in parts:
        check.update((OUT / p['file']).read_bytes())
    if check.digest() != whole.digest():
        sys.exit(f'{src.name}: части не совпали с образом!')
    manifest = {'size': sum(p['size'] for p in parts), 'md5': whole.hexdigest(), 'parts': parts}
    (OUT / (src.name + '.json')).write_text(json.dumps(manifest, indent=1), encoding='utf-8')
    print(src.name, len(parts), 'частей, md5', whole.hexdigest())
