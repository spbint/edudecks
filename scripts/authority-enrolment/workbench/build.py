import json,sys
from pathlib import Path
from urllib.parse import urlsplit
rows=json.loads(Path(sys.argv[1]).read_text())
assert len(rows)==len({r['id'] for r in rows})==123
assert len(set(r['j'] for r in rows))==63
for r in rows:
 for source in [r]+r['refs']:
  u=urlsplit(source['url'])
  assert u.scheme=='https' and u.hostname and not u.username and not u.password
data=json.dumps(rows,ensure_ascii=False).replace('<',r'\u003c')
Path(sys.argv[2]).write_text(Path(__file__).with_name('index.html').read_text().replace('__DATA__',data))
