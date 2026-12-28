"""Puts everything into one page. dist/index.html: a complete file. dist/page.html: the same without the outer tags, for hosts that add their own"""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent; t = (R / 'index.html').read_text()
t = re.sub(r'<script src="([\w.]+)"></script>', lambda m: '<script>' + (R / m[1]).read_text().replace('</script', '<\\/script') + '</script>', t)
(R / 'dist').mkdir(exist_ok=True); (R / 'dist/index.html').write_text(t); print('dist/index.html', len(t))
p = re.sub(r'<!DOCTYPE html>\n|</?(html|head|body)\b[^>]*>\n?|<meta (charset|name="viewport")[^>]*>\n', '', t)
p = p.replace('<style>', "<script>document.documentElement.dir='rtl';document.documentElement.lang='ar'</script>\n<style>", 1)
(R / 'dist/page.html').write_text(p)
