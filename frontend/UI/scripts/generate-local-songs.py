"""Extract metadata and cover art from the root local-songs folder.
Run from any directory with Python 3 and mutagen installed.
"""
import json
from pathlib import Path
from mutagen.mp3 import MP3

ui = Path(__file__).resolve().parents[1]
root = ui.parents[1]
output = ui / 'src' / 'assets' / 'local-songs'
output.mkdir(parents=True, exist_ok=True)
tracks = []
for path in sorted((root / 'local-songs').glob('*.mp3'), key=lambda p: p.name.casefold()):
    audio = MP3(path)
    tags = audio.tags
    def tag(key, fallback=''):
        value = tags.get(key) if tags is not None else None
        return str(value) if value else fallback
    rank = len(tracks) + 1
    pictures = tags.getall('APIC') if tags is not None else []
    picture = next((p for p in pictures if p.type == 3), pictures[0] if pictures else None)
    cover = None
    if picture and picture.mime in {'image/jpeg', 'image/png', 'image/webp'}:
        ext = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'}[picture.mime]
        cover = f'cover-{rank}.{ext}'
        (output / cover).write_bytes(picture.data)
    tracks.append(dict(id=f'local:{path.name}', rank=rank, filename=path.name,
                       title=tag('TIT2', path.stem), artist=tag('TPE1', 'Unknown artist'),
                       album=tag('TALB', 'Unknown album'), genre=tag('TCON'),
                       durationSeconds=round(audio.info.length, 3), cover=cover))
(output / 'tracks.json').write_text(json.dumps(tracks, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print(f'Extracted {len(tracks)} local tracks.')
