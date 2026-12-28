"""Publish the approved resume without regenerating its content or design.

Edit design/resume/resume.html and run `node design/resume/make.mjs`, which writes latest.pdf, first.
Run this script, which also redraws the page in the 3D scene, then build_site.py to update all versioned resume links.
--private copies the approved PDF to the ignored private/ directory instead.
"""
import argparse
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'design' / 'resume' / 'latest.pdf'
OUT = ROOT / 'assets' / 'Mruthulan-Senthil-Nathan-Resume.pdf'
OLD = ROOT / 'assets' / 'Senthil-Nathan-Mruthulan-Resume.pdf'
PICTURE = ROOT / 'assets' / 'studio' / 'cv.webp'  # the page that stands in the 3D scene


def picture():
    """Draw the 3D page from the same PDF, so it always shows what the links open."""
    import pymupdf
    from PIL import Image
    with pymupdf.open(SOURCE) as doc:
        page = doc[0]
        pix = page.get_pixmap(matrix=pymupdf.Matrix(2480 / page.rect.width, 2480 / page.rect.width))
    sheet = Image.frombytes('RGB', (pix.width, pix.height), pix.samples).resize((1240, 1754), Image.LANCZOS)
    sheet.save(PICTURE, 'WEBP', quality=88, method=6)
    print(f'wrote {PICTURE.relative_to(ROOT)}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--private', action='store_true', help='Copy to private/ for application edits.')
    args = parser.parse_args()
    if not SOURCE.is_file() or not SOURCE.read_bytes().startswith(b'%PDF-'):
        parser.error('design/resume/latest.pdf must contain the approved PDF')
    targets = [ROOT / 'private' / OUT.name] if args.private else [OUT, OLD]
    for target in targets:
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SOURCE, target)
        print(f'wrote {target.relative_to(ROOT)}')
    if not args.private:
        picture()


if __name__ == '__main__':
    main()
