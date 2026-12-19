"""Audit all migrated local links, available assets, and legacy aliases."""
import json, urllib.request, urllib.parse, concurrent.futures, os
from bs4 import BeautifulSoup
from pathlib import Path

base=os.environ.get('QA_BASE_URL','http://127.0.0.1:3000').rstrip('/')
inventory=json.loads(Path('data/legacy-inventory.json').read_text(encoding='utf-8'))
seed=json.loads(Path('data/seed.json').read_text(encoding='utf-8'))
urls=set()
for asset in inventory['assets']:
 if asset['status']==200:
  urls.add(asset['local']);urls.add(urllib.parse.urlparse(asset['source']).path)
for alias in inventory['aliasChecks']:urls.add(alias['path'])
for page in seed['pages']:
 soup=BeautifulSoup(urllib.request.urlopen(base+page['path'],timeout=10).read(),'html.parser')
 for anchor in soup.select('a[href]'):
  href=anchor['href']
  if href.startswith('/') and not href.startswith('//'):urls.add(href.split('#')[0])
def check(url):
 try:
  response=urllib.request.urlopen(urllib.request.Request(base+url,method='HEAD'),timeout=10)
  return {'url':url,'status':response.status}
 except Exception as error:return {'url':url,'error':str(error)}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
 results=list(executor.map(check,sorted(urls)))
bad=[r for r in results if r.get('status')!=200]
Path('tmp').mkdir(exist_ok=True)
Path('tmp/link-checks.json').write_text(json.dumps({'checked':len(results),'failures':bad},indent=2))
print('Checked',len(results),'links, assets, and aliases. Failures:',len(bad),flush=True)
for result in bad:print(result,flush=True)
if bad:raise SystemExit(1)
