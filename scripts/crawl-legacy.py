"""Read-only content migration inventory. Never submits forms or payment requests."""
import concurrent.futures
import datetime
import hashlib
import io
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from bs4 import BeautifulSoup
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://hillcharity.com'
ASSET_DIR = ROOT / 'public/media/legacy'
ASSET_DIR.mkdir(parents=True, exist_ok=True)
HEADERS = {'User-Agent': 'HillCharity-ContentMigration/1.0 (read-only audit)'}
ASSET_EXT = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.ico', '.svg', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.mp4'}

def fetch(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=25) as response:
            return response.status, response.read(), response.headers.get('Content-Type', ''), response.url
    except Exception as exc:
        return getattr(exc, 'code', 0), b'', str(exc), url

def clean(value):
    return re.sub(r'\s+', ' ', value).strip()

def absolute(url, base=BASE + '/'):
    return urllib.parse.urljoin(base, url.strip())

def same_domain(url):
    return urllib.parse.urlsplit(url).hostname in {'hillcharity.com', 'www.hillcharity.com', 'hillcharity.org', 'www.hillcharity.org'}

def path_for(url):
    path = urllib.parse.unquote(urllib.parse.urlsplit(url).path)
    return '/' if path in {'', '/', '/index.html', '/index'} else re.sub(r'\.html$', '', path).rstrip('/')

def filename(url):
    path = urllib.parse.unquote(urllib.parse.urlsplit(url).path).strip('/')
    result = re.sub(r'[^a-zA-Z0-9._-]+', '-', path).lower()
    if urllib.parse.urlsplit(url).query:
        stem, suffix = result.rsplit('.', 1)
        result = stem + '-' + hashlib.sha256(url.encode()).hexdigest()[:8] + '.' + suffix
    return result

def run():
    status, raw, _, _ = fetch(BASE + '/sitemap.xml')
    sitemap = re.findall(r'<loc>(.*?)</loc>', raw.decode('utf-8', errors='replace'))
    pending = {'/'} | {path_for(x) for x in sitemap}
    pages, failed_pages, visited, assets, css_seen = [], [], set(), {}, set()
    aliases = {urllib.parse.urlsplit(x).path: path_for(x) for x in sitemap if urllib.parse.urlsplit(x).path != path_for(x)}
    external = set()
    shared = {}

    def add_asset(url, origin):
        url = absolute(url, origin)
        if same_domain(url) and Path(urllib.parse.urlsplit(url).path).suffix.lower() in ASSET_EXT:
            assets.setdefault(url, {'source': url, 'local': '/media/legacy/' + filename(url), 'usedBy': []})
            if origin not in assets[url]['usedBy']:
                assets[url]['usedBy'].append(origin)

    def crawl_css(url):
        if url in css_seen or not same_domain(url):
            return
        css_seen.add(url)
        _, raw_css, _, _ = fetch(url)
        css = raw_css.decode('utf-8', errors='replace')
        for value in re.findall(r'url\(\s*[\'"]?([^\)\'"\s]+)', css):
            if not value.startswith('data:'):
                add_asset(value, url)
        for value in re.findall(r'@import\s+(?:url\()?\s*[\'"]([^\'"]+)', css):
            crawl_css(absolute(value, url))

    while pending:
        batch = sorted(pending - visited)
        if not batch:
            break
        pending.clear()
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
            results = list(executor.map(lambda route: (route, fetch(BASE + route)), batch))
        for route, (code, raw_page, kind, final_url) in results:
            visited.add(route)
            if code != 200 or 'html' not in kind:
                failed_pages.append({'route': route, 'status': code, 'detail': kind})
                continue
            soup = BeautifulSoup(raw_page, 'html.parser')
            if route == '/':
                shared = {key: clean((soup.find(key) or soup.select_one('.' + key + '-area')).get_text(' ', strip=True)) if (soup.find(key) or soup.select_one('.' + key + '-area')) else '' for key in ['header', 'footer']}
            links = []
            for node in soup.find_all('a', href=True):
                href = node['href'].strip()
                url = absolute(href, final_url)
                links.append({'text': clean(node.get_text(' ', strip=True)), 'href': href, 'source': url})
                if href.startswith('#'):
                    continue
                if same_domain(url):
                    ext = Path(urllib.parse.urlsplit(url).path).suffix.lower()
                    if ext in ASSET_EXT:
                        add_asset(url, final_url)
                    elif ext in {'', '.html'}:
                        pending.add(path_for(url))
                        if urllib.parse.urlsplit(url).path != path_for(url):
                            aliases[urllib.parse.urlsplit(url).path] = path_for(url)
                elif not href.startswith(('mailto:', 'tel:', 'javascript:')):
                    external.add(url)
            images = []
            for node in soup.find_all('img'):
                for attr in ['src', 'data-src', 'data-original']:
                    if node.get(attr):
                        url = absolute(node[attr], final_url)
                        add_asset(url, final_url)
                        if attr == 'src':
                            images.append({'source': url, 'local': '/media/legacy/' + filename(url), 'alt': node.get('alt', '')})
                for part in node.get('srcset', '').split(','):
                    if part.strip():
                        add_asset(part.strip().split()[0], final_url)
            for node in soup.find_all(style=True):
                for value in re.findall(r'url\([\'"]?([^\)\'"]+)', node['style']):
                    add_asset(value, final_url)
            for node in soup.find_all('link', href=True):
                if 'stylesheet' in node.get('rel', []):
                    crawl_css(absolute(node['href'], final_url))
                elif 'icon' in ' '.join(node.get('rel', [])):
                    add_asset(node['href'], final_url)
            forms = [{'action': x.get('action', ''), 'method': x.get('method', 'get'), 'fields': [{'name': f.get('name'), 'type': f.get('type', f.name), 'required': f.has_attr('required')} for f in x.find_all(['input', 'select', 'textarea'])]} for x in soup.find_all('form')]
            title = clean(soup.title.get_text()) if soup.title else route
            for node in soup.find_all(['header', 'footer', 'script', 'style', 'nav']):
                node.decompose()
            for node in soup.select('.footer-area, .totop'):
                node.decompose()
            content = soup.body or soup
            sections = []
            for node in content.find_all(recursive=False):
                text = clean(node.get_text(' ', strip=True))
                if text:
                    sections.append({'classes': node.get('class', []), 'headings': [clean(x.get_text(' ', strip=True)) for x in node.find_all(re.compile('^h[1-6]$'))], 'text': text, 'paragraphs': [clean(x.get_text(' ', strip=True)) for x in node.find_all('p') if clean(x.get_text())], 'links': [{'text': clean(x.get_text(' ', strip=True)), 'href': x['href']} for x in node.find_all('a', href=True)]})
            pages.append({'route': route, 'source': BASE + route, 'title': title, 'headings': [clean(x.get_text(' ', strip=True)) for x in content.find_all(re.compile('^h[1-6]$'))], 'paragraphs': [clean(x.get_text(' ', strip=True)) for x in content.find_all('p') if clean(x.get_text())], 'text': clean(content.get_text(' ', strip=True)), 'sections': sections, 'images': images, 'links': links, 'forms': forms})
            print('PAGE', route, len(images), flush=True)

    def download(entry):
        code, body, kind, final_url = fetch(entry['source'])
        entry.update(status=code, contentType=kind, bytes=len(body))
        if code == 200:
            output = ROOT / 'public' / entry['local'].lstrip('/')
            output.write_bytes(body)
            try:
                with Image.open(io.BytesIO(body)) as im:
                    entry.update(width=im.width, height=im.height)
            except Exception:
                pass
        return entry

    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as executor:
        asset_records = list(executor.map(download, assets.values()))
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        alias_checks = list(executor.map(lambda alias: {'path': alias, 'canonical': aliases[alias], 'status': fetch(BASE + alias)[0]}, aliases))
    form_actions = sorted({absolute(f['action'], p['source']) for p in pages for f in p['forms'] if f['action']})
    form_endpoint_checks = [{'source': url, 'getStatus': fetch(url)[0], 'note': 'GET only; form POST delivery untested'} for url in form_actions if same_domain(url)]
    result = {'source': BASE, 'crawledAt': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'scope': 'Public GET requests only; homepage, sitemap routes, reachable same-domain HTML, images, linked documents, and CSS image references. No form submissions, merchant checks, or private pages.', 'shared': shared, 'pages': sorted(pages, key=lambda x: x['route']), 'aliases': aliases, 'aliasChecks': alias_checks, 'formEndpointChecks': form_endpoint_checks, 'assets': sorted(asset_records, key=lambda x: x['source']), 'failedPages': failed_pages, 'externalLinks': sorted(external), 'sitemapOriginalUrls': sitemap}
    (ROOT / 'data/legacy-inventory.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    failed_assets = [x for x in asset_records if x['status'] != 200]
    placeholders = [x['route'] for x in pages if 'update soon' in x['text'].lower()]
    docs = [x for x in asset_records if Path(x['source']).suffix.lower() in {'.pdf', '.doc', '.docx', '.xls', '.xlsx'}]
    lines = ['# Legacy content audit', '', 'Fresh public read-only crawl: ' + result['crawledAt'], '', f'- Successful HTML pages: {len(pages)}', f'- Failed page requests: {len(failed_pages)}', f'- Referenced assets: {len(asset_records)}; successful downloads: {len(asset_records)-len(failed_assets)}', f'- Linked reports/documents: {len(docs)}', f'- Placeholder pages: {", ".join(placeholders)}', '', '## Routes', '', '| Route | Title | Images |', '|---|---|---:|']
    lines += [f'| {p["route"]} | {p["title"]} | {len(p["images"])} |' for p in result['pages']]
    lines += ['', '## Redirects', '', 'Preserve all existing extensionless routes. Redirect each inventoried `.html` alias to its matching extensionless path; `/index.html` to `/`. The old sitemap uses HTTP hillcharity.org; replace sitemap and robots with the launch origin. Redirect the old domain only after ownership and DNS control are confirmed.', '', '## Unverified and incomplete legacy content', '', '- Social icons target `#`; no verified social accounts should be invented.', '- Legacy event/payment links are recorded as sources, not endorsements of current availability.', '- Current live donation bank information is preserved in source inventory; financial and foreign-contribution details require owner verification before launch.', '- Do not republish historical COVID campaigns as current appeals or historical sponsorship costs as current prices without approval.', '- Existing programme figures, registration information, addresses, beneficiary photos, and stories require owner approval.', '- Source contact forms are inventoried only. No enquiries, payment requests, or applications were submitted.', '- No linked annual-report PDFs were found if the document count above is zero. Do not fabricate reports.', '', '## External links', '']
    lines += ['- ' + value for value in sorted(external)]
    lines += ['', '## Legacy alias checks', '', json.dumps(alias_checks, indent=2), '', '## Form endpoint GET checks', '', json.dumps(form_endpoint_checks, indent=2), '', '## Failed pages', '', json.dumps(failed_pages, indent=2), '', '## Failed assets', '', json.dumps(failed_assets, indent=2), '', '## Original shared contact text', '', shared.get('header', ''), '', shared.get('footer', '')]
    (ROOT / 'docs/CONTENT-AUDIT.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(json.dumps({'pages': len(pages), 'assets': len(asset_records), 'failedAssets': len(failed_assets), 'failedPages': failed_pages, 'documents': len(docs)}), flush=True)

if __name__ == '__main__':
    run()
