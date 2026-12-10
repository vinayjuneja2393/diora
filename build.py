"""Build index.html from the files in src/.

index.html is one self-contained page: head.html, then app.css in a <style> tag,
body.html, app.js in a <script> tag, and tail.html. Run `python build.py` after
editing anything in src/.
"""
from pathlib import Path

root = Path(__file__).resolve().parent
src = root / 'src'
read = lambda name: (src / name).read_text(encoding='utf-8')

page = (read('head.html') + '<style>' + read('app.css') + '</style>' + read('body.html')
        + '<script>' + read('app.js') + '</script>' + read('tail.html'))
(root / 'index.html').write_text(page, encoding='utf-8', newline='')
print(f'index.html written ({len(page.encode("utf-8")) / 1024:.0f} KB)')
