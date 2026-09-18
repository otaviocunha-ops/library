"""Encode responsive derivatives without reapplying Blender's display transform."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
for source in (root/'public/books').glob('*-4k.webp'):
    with Image.open(source) as original:
        for width in (1200,600):
            image=original.resize((width,round(original.height*width/original.width)),Image.Resampling.LANCZOS)
            image.save(source.with_name(source.name.replace('-4k',f'-{width}')),format='WEBP',quality=90,method=6)
print('Responsive WebP files encoded from the original 4K renders.')
