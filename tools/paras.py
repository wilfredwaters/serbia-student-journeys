"""Print the <p> paragraphs of saved HTML pages: python3 -I tools/paras.py page.html [min_len]."""
import html, re, sys

s = open(sys.argv[1], encoding='utf-8', errors='ignore').read()
n = int(sys.argv[2]) if len(sys.argv) > 2 else 40
for p in re.findall(r'<p\b[^>]*>(.*?)</p>', s, flags=re.S):
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', p))).strip()
    if len(t) >= n:
        print(t)
