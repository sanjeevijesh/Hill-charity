"""Read-only responsive checks against a running local app (Python Playwright)."""
import json
import os
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get('QA_BASE_URL', 'http://127.0.0.1:3000')
routes = [urllib.parse.urlparse(node.text).path for node in ET.fromstring(urllib.request.urlopen(BASE + '/sitemap.xml').read()).iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc')]
out = Path('tmp/mobile-audit')
out.mkdir(parents=True, exist_ok=True)
failures = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page()
    page.on('pageerror', lambda error: failures.append(str(error)))
    for width in (() if os.environ.get('QA_INTERACTIONS_ONLY') else (320, 390, 768, 1024)):
        page.set_viewport_size({'width': width, 'height': 844})
        for route in routes:
            response = page.goto(BASE + route, wait_until='domcontentloaded')
            page.locator('.site-view').wait_for(timeout=10000)
            page.evaluate('document.fonts.ready')
            overflow = page.evaluate('document.documentElement.scrollWidth > innerWidth + 1')
            if route == '/donate' and width == 320:
                # A clipped menu can be unreachable even if the page hides overflow.
                assert page.locator('.mobile-toggle').evaluate(
                    '(button) => button.offsetWidth > 0 && button.getBoundingClientRect().right <= innerWidth'
                ), 'Donation menu is outside the 320px viewport'
            if overflow or response.status != 200:
                failures.append(f'{width} {route}: overflow={overflow}, status={response.status}')
            if width == 390 and route in ('/', '/donate', '/contact', '/alumni'):
                page.screenshot(path=str(out / (route.strip('/') or 'home')) + '.png', full_page=True)
        print(f'Checked {len(routes)} pages at {width}px', flush=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    page.goto(BASE + '/contact')
    page.get_by_role('button', name='Open navigation', exact=True).click()
    page.locator('.main-nav summary').first.click()
    page.keyboard.press('Escape')
    assert page.get_by_role('button', name='Open navigation', exact=True).evaluate('(el) => el === document.activeElement')
    assert page.locator('input[name="name"]').evaluate('(el) => parseFloat(getComputedStyle(el).fontSize) >= 16')
    page.goto(BASE + '/gallery')
    page.locator('.gallery-button').first.click()
    next_photo = page.get_by_role('button', name='Next photo', exact=True)
    next_photo.click()
    assert next_photo.evaluate('(el) => el === document.activeElement')
    page.keyboard.press('Escape')
    assert page.locator('.gallery-button').first.evaluate('(el) => el === document.activeElement')
    page.goto(BASE + '/')
    pause = page.get_by_role('button', name='Pause slideshow', exact=True)
    if pause.count():
        pause.click()
        assert page.get_by_role('button', name='Resume slideshow', exact=True).get_attribute('aria-pressed') == 'true'
    print('Mobile navigation, form sizing, gallery focus, and slideshow controls passed', flush=True)
    page.goto(BASE + '/alumni')
    cards = page.locator('.alumni-card:not([data-repeat])')
    if cards.count():
        assert cards.first.locator('.alumni-card-content').evaluate('(el) => getComputedStyle(el).opacity') == '1'
        assert page.locator('.alumni-card[data-repeat]:visible').count() == 0
    page.set_viewport_size({'width': 1440, 'height': 900})
    page.goto(BASE + '/donate')
    for theme in ('warm', 'blue'):
        page.locator('.site-view').evaluate('(el, theme) => { el.dataset.theme = theme; el.style.width = "390px"; }', theme)
        assert page.locator('.donation-grid').evaluate('(el) => getComputedStyle(el).gridTemplateColumns.split(" ").length') == 1
        assert page.locator('.donation-form .form-grid').evaluate('(el) => getComputedStyle(el).gridTemplateColumns.split(" ").length') == 1
    print('Alumni touch layout and narrow preview in both themes passed', flush=True)
    browser.close()
print(json.dumps(failures, indent=2))
raise SystemExit(bool(failures))
