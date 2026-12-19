"""Local-only integration checks. Requires the app running and Python Playwright.
Only creates uniquely identified QA records; restores website content afterwards.
"""
import json, re, uuid, os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE=os.environ.get('QA_BASE_URL','http://localhost:3000')
report=[]
def check(name,condition):
 if not condition: raise AssertionError(name)
 report.append(name);print('PASS',name)
access=Path('.local/admin-access.txt').read_text()
username=re.search(r'Username: (.+)',access).group(1)
password=re.search(r'Password: (.+)',access).group(1)
seed=json.loads(Path('data/seed.json').read_text(encoding='utf-8'))
test_email='qa-'+uuid.uuid4().hex+'@example.test'
Path('tmp/qa-email.txt').write_text(test_email)
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True)
 anon=browser.new_context(viewport={'width':1440,'height':1000})
 page=anon.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 check('Anonymous admin data blocked',anon.request.get(BASE+'/api/admin/content').status==401)
 check('Cross-origin login blocked',anon.request.post(BASE+'/api/admin/login',headers={'Origin':'https://attacker.example'},data={'username':'x','password':'x'}).status==403)
 check('Invalid credentials blocked',anon.request.post(BASE+'/api/admin/login',headers={'Origin':BASE},data={'username':username,'password':'wrong'}).status==401)
 check('Unsigned payment webhook blocked',anon.request.post(BASE+'/api/donations/webhook',data={'event':'payment.captured'}).status==400)
 check('Anonymous upload blocked',anon.request.post(BASE+'/api/admin/upload',headers={'Origin':BASE}).status==401)
 for route in [x['path'] for x in seed['pages']]:
  response=anon.request.get(BASE+route);check('Route '+route,response.status==200)
 for route in ['/women.html','/gallery.html','/index.html']:
  response=anon.request.get(BASE+route,max_redirects=0);check('Legacy alias '+route,response.status==308)
 page.goto(BASE,wait_until='networkidle');check('No public admin navigation',page.locator('a[href*="edit/admin"]').count()==0)
 page.screenshot(path='tmp/home-desktop.png',full_page=True)
 for width in [360,390,768,1024]:
  page.set_viewport_size({'width':width,'height':844});page.reload(wait_until='networkidle');check('Homepage width '+str(width),page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
 page.set_viewport_size({'width':390,'height':844});page.screenshot(path='tmp/home-mobile.png',full_page=True);page.screenshot(path='tmp/home-mobile-top.png')
 page.get_by_role('button',name='Open navigation',exact=True).click();check('Mobile navigation opens',page.get_by_role('navigation').is_visible());page.get_by_role('button',name='Close navigation').click()
 page.goto(BASE+'/gallery',wait_until='networkidle');check('Full gallery migrated',page.locator('.gallery-button').count()==len(next(x for x in seed['pages'] if x['path']=='/gallery')['sections'][0]['images']))
 page.locator('.gallery-button').first.click();check('Photo viewer opens',page.get_by_role('dialog').is_visible());page.keyboard.press('ArrowRight');page.keyboard.press('Escape');check('Photo viewer closes',page.get_by_role('dialog').count()==0)
 page.goto(BASE+'/donate?amount=2000',wait_until='networkidle');check('Selected donation amount retained',page.get_by_role('button',name='₹2,000',exact=True).get_attribute('aria-pressed')=='true');check('Donation configuration displayed',page.get_by_text('Online giving will be available soon.',exact=False).is_visible() if page.locator('.donation-submit').is_disabled() else page.get_by_text('Payments processed securely by Razorpay',exact=True).is_visible());page.screenshot(path='tmp/donate-mobile.png',full_page=True)
 page.goto(BASE+'/contact',wait_until='networkidle');page.get_by_label('Your name',exact=True).fill('Local QA Visitor');page.get_by_label('Email address',exact=True).fill(test_email);page.get_by_label('Your message',exact=True).fill('Local verification message. This is a QA record.');page.get_by_role('checkbox').check();page.get_by_role('button',name='Send message',exact=True).click();page.get_by_text('Thank you for reaching out.').wait_for();check('Enquiry submitted and acknowledged',page.get_by_text('Thank you for reaching out.').is_visible())
 check('Unknown page returns 404',anon.request.get(BASE+'/missing-'+uuid.uuid4().hex).status==404)
 page.set_viewport_size({'width':1440,'height':1000});page.goto(BASE+'/edit/admin',wait_until='networkidle');check('Admin route shows login',page.get_by_role('heading',name='Welcome back.').is_visible());page.screenshot(path='tmp/admin-login.png')
 page.get_by_label('Username',exact=True).fill(username);page.get_by_label('Password',exact=True).fill(password);page.get_by_role('button',name='Sign in',exact=True).click();page.locator('.admin-toolbar').wait_for();check('Administrator login works',page.locator('.admin-toolbar').is_visible())
 cookie=next(c for c in anon.cookies() if c['name']=='hill_admin_session');check('Session cookie is HTTP-only and strict',cookie['httpOnly'] and cookie['sameSite']=='Strict')
 initial=anon.request.get(BASE+'/api/admin/content').json();original=initial['site'];current_version=initial['version']
 try:
  section_count=page.locator('.admin-preview .content-section').count()
  page.locator('.admin-preview .section-boundary').first.click()
  chooser=page.get_by_role('dialog',name='Add section',exact=True)
  chooser.get_by_role('button',name='Text & links',exact=True).click()
  selected=page.locator('.editor-body').get_by_label('Section',exact=True).input_value()
  check('Inline section insertion uses the selected position',page.locator('.admin-preview .content-section').nth(1).get_attribute('id')==selected)
  page.locator('.editor-body').get_by_role('button',name='Duplicate',exact=True).click()
  copied=page.locator('.editor-body').get_by_label('Section',exact=True).input_value()
  check('Section duplication creates a distinct adjacent section',copied!=selected and page.locator('.admin-preview .content-section').nth(2).get_attribute('id')==copied)
  page.locator('.editor-body').get_by_role('button',name='Move up',exact=True).click()
  check('Section reordering updates the live preview',page.locator('.admin-preview .content-section').nth(1).get_attribute('id')==copied)
  for section_id in [copied,selected]:
   page.locator('.editor-body').get_by_label('Section',exact=True).select_option(section_id)
   page.locator('.editor-body').get_by_role('button',name='Remove section',exact=True).click()
   page.get_by_role('alertdialog').get_by_role('button',name='Confirm',exact=True).click()
  check('Section removal restores the original section count',page.locator('.admin-preview .content-section').count()==section_count)
  page.locator('.editor-panel').get_by_role('button',name='Close editor',exact=True).click()
  page.locator('.admin-toolbar').get_by_role('button',name='Edit page',exact=True).click();headline=page.locator('.editor-body').get_by_label('Headline',exact=True);headline.fill('A little care.\nA lifetime of change. QA');page.locator('.admin-toolbar').get_by_role('button',name='Save draft',exact=True).click();page.get_by_text('Draft saved.',exact=True).wait_for()
  public=anon.request.get(BASE).text();check('Draft changes stay private','A lifetime of change. QA' not in public)
  page.locator('.admin-toolbar').get_by_role('button',name='Publish',exact=True).click();page.get_by_role('alertdialog').get_by_role('button',name='Confirm').click();page.get_by_text('Changes published.',exact=True).wait_for();check('Publishing updates public page','A lifetime of change. QA' in anon.request.get(BASE).text())
  current=anon.request.get(BASE+'/api/admin/content').json()
  stale=anon.request.put(BASE+'/api/admin/content',headers={'Origin':BASE},data={'site':original,'version':current['version']-1,'publish':False});check('Concurrent stale update rejected',stale.status==409)
  invalid=json.loads(json.dumps(original));invalid['settings']['homePrimaryHref']='javascript:alert(1)';check('Unsafe content link blocked',anon.request.put(BASE+'/api/admin/content',headers={'Origin':BASE},data={'site':invalid,'version':current['version'],'publish':False}).status==400)
  page.get_by_role('button',name='Inbox',exact=True).click();page.get_by_text(test_email,exact=True).wait_for();check('Submission visible only to admin',page.get_by_text(test_email,exact=True).is_visible())
  page.get_by_role('button',name='Content',exact=True).click();page.screenshot(path='tmp/admin-editor.png',full_page=False)
  page.get_by_role('button',name='Pages',exact=True).click();page.get_by_role('button',name='Add page',exact=True).click();new_path='/qa-page-'+uuid.uuid4().hex[:8]
  page.locator('.new-page-form').get_by_label('Page title').fill('Local QA page');page.locator('.new-page-form').get_by_label('Page URL').fill(new_path);page.get_by_role('button',name='Create page',exact=True).click();check('Page creation opens live editor',page.locator('.editor-breadcrumb').inner_text().startswith(new_path))
  page.get_by_role('button',name='Text & links',exact=True).click();page.locator('.editor-body').get_by_label('Heading',exact=True).fill('QA content section');page.locator('.editor-body').get_by_label('Content',exact=True).fill('A locally created page and editable content section.');page.locator('.admin-toolbar').get_by_role('button',name='Save draft',exact=True).click();page.get_by_text('Draft saved.',exact=True).wait_for();check('New draft page remains private',anon.request.get(BASE+new_path).status==404)
  page.locator('.admin-toolbar').get_by_role('button',name='Publish',exact=True).click();page.get_by_role('alertdialog').get_by_role('button',name='Confirm').click();page.get_by_text('Changes published.',exact=True).wait_for();check('New page and section publish correctly','QA content section' in anon.request.get(BASE+new_path).text())
  check('Version history retained',len(anon.request.get(BASE+'/api/admin/history').json())>=4)
  current=anon.request.get(BASE+'/api/admin/content').json();restored=anon.request.put(BASE+'/api/admin/content',headers={'Origin':BASE},data={'site':original,'version':current['version'],'publish':True});check('Original content restored',restored.status==200)
  payload=Path('public/media/legacy/img-img-about.png').read_bytes();upload=anon.request.post(BASE+'/api/admin/upload',headers={'Origin':BASE},multipart={'file':{'name':'qa-photo.png','mimeType':'image/png','buffer':payload}});check('Authenticated image upload works',upload.status==200)
  if upload.status==200:check('Uploaded image served',anon.request.get(BASE+upload.json()['src']).status==200)
  bad=anon.request.post(BASE+'/api/admin/upload',headers={'Origin':BASE},multipart={'file':{'name':'unsafe.svg','mimeType':'image/svg+xml','buffer':b'<svg onload="alert(1)"/>'}});check('Active image uploads rejected',bad.status==400)
  session=anon.cookies();anon.request.post(BASE+'/api/admin/logout',headers={'Origin':BASE});check('Logout revokes session',anon.request.get(BASE+'/api/admin/content').status==401)
  replay=browser.new_context();replay.add_cookies(session);check('Logged-out token cannot be replayed',replay.request.get(BASE+'/api/admin/content').status==401);replay.close()
 finally:
  # Restore via a new session if an earlier assertion interrupted the checks.
  anon.request.post(BASE+'/api/admin/login',headers={'Origin':BASE},data={'username':username,'password':password})
  state=anon.request.get(BASE+'/api/admin/content')
  if state.status==200 and state.json()['site']!=original:anon.request.put(BASE+'/api/admin/content',headers={'Origin':BASE},data={'site':original,'version':state.json()['version'],'publish':True})
  anon.request.post(BASE+'/api/admin/logout',headers={'Origin':BASE})
 check('No browser runtime errors',not errors)
 browser.close()
Path('tmp/browser-checks.json').write_text(json.dumps({'passed':report,'errors':errors},indent=2))
print('ALL CHECKS PASSED:',len(report))
