"""Print readable text of a saved HTML page: python3 -I tools/text.py page.html [start] [length]."""
import html, re, sys

s = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
for tag in ('script', 'style'):
    s = re.sub(r'<%s\b[^>]*>[^<]*(?:<(?!/%s>)[^<]*)*</%s>' % (tag, tag, tag), '', s)
s = re.sub(r'<br\s*/?>|</p>|</li>|</h\d>|</div>', '\n', s)
t = html.unescape(re.sub(r'<[^>]+>', '', s))
t = re.sub(r'[ \t]+', ' ', t)
t = re.sub(r'\n\s*\n+', '\n', t)
a = int(sys.argv[2]) if len(sys.argv) > 2 else 0
n = int(sys.argv[3]) if len(sys.argv) > 3 else 8000
print(t[a:a + n])
