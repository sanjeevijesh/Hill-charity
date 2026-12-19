"""Browser checks with a simulated checkout/provider response; no provider payments.

Run against a configured test-mode local server using Python Playwright.
Backend verification, persistence and signature checks are tested separately.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('QA_BASE_URL', 'http://localhost:3000')
passed = []


def check(name, condition=True):
    assert condition, name
    passed.append(name)
    print('PASS', name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    for width in [1440, 390]:
        page.set_viewport_size({'width': width, 'height': 844})
        page.goto(BASE + '/edit/admin', wait_until='networkidle')
        password = page.get_by_label('Password', exact=True)
        password.fill('visibility-check-only')
        expect(password).to_have_attribute('type', 'password')
        page.get_by_role('button', name='Show password', exact=True).click()
        expect(password).to_have_attribute('type', 'text')
        expect(password).to_have_value('visibility-check-only')
        page.get_by_role('button', name='Hide password', exact=True).click()
        expect(password).to_have_attribute('type', 'password')
        check('Password visibility and retained value at width ' + str(width))
        check('Login fits viewport ' + str(width), page.evaluate('document.documentElement.scrollWidth <= innerWidth'))

    page.add_init_script("""window.Razorpay = class {
        constructor(options) { window.qaCheckout = options; window.qaEvents = {}; }
        on(name, fn) { window.qaEvents[name] = fn; }
        open() { window.qaOpened = true; }
    };""")
    counts = {'order': 0, 'verify': 0}
    mode = {'value': 'confirmed'}

    def order(route):
        counts['order'] += 1
        data = route.request.post_data_json
        assert data['amount'] == 100 and data['consent'] is True
        route.fulfill(json={'orderId': 'order_uiQA', 'key': 'rzp_test_uiQA', 'amount': 100, 'currency': 'INR', 'reference': 'ui-qa-donation-reference'})

    def verify(route):
        counts['verify'] += 1
        if mode['value'] == 'confirmed' and counts['verify'] >= 3:
            route.fulfill(json={'confirmed': True, 'message': 'Thank you. Your donation is confirmed.'})
        elif mode['value'] == 'invalid':
            route.fulfill(status=400, json={'error': 'Payment verification failed.'})
        else:
            route.fulfill(status=202, json={'confirmed': False, 'message': 'Your payment is being confirmed.'})

    page.route('**/api/donations/order', order)
    page.route('**/api/donations/verify', verify)
    receipt_state = {'reject': False, 'calls': 0}
    def receipt(route):
        receipt_state['calls'] += 1
        assert route.request.post_data_json['razorpay_payment_id'] == 'pay_uiQA'
        if receipt_state['reject']:
            route.fulfill(status=403, json={'error': 'Receipt access denied.'})
        else:
            route.fulfill(content_type='application/pdf', body=Path('tmp/pdfs/receipt-standard.pdf').read_bytes())
    page.route('**/api/donations/receipt', receipt)

    def begin():
        page.goto(BASE + '/donate?amount=1', wait_until='networkidle')
        page.locator('form.donation-form').get_by_label('Full name', exact=True).fill('UI Test Donor')
        page.locator('form.donation-form').get_by_label('Email address', exact=True).fill('ui-test@example.test')
        page.locator('form.donation-form').get_by_role('checkbox').check()
        page.locator('.donation-submit').click()
        page.wait_for_function('window.qaOpened === true')

    result = {'razorpay_order_id': 'order_uiQA', 'razorpay_payment_id': 'pay_uiQA', 'razorpay_signature': '0' * 64}
    begin()
    expect(page.locator('.donation-submit')).to_be_disabled()
    check('Checkout prevents duplicate submission', counts['order'] == 1)
    page.evaluate('result => window.qaCheckout.handler(result)', result)
    expect(page.get_by_role('dialog')).to_be_visible()
    check('Confirmed payment opens the gift journey')
    page.get_by_role('button', name='View receipt', exact=True).click()
    expect(page.get_by_role('dialog')).to_have_count(0)
    expect(page.get_by_role('heading', name='Thank you, UI Test Donor.')).to_be_visible()
    expect(page.get_by_text('ui-qa-donation-reference', exact=True)).to_be_visible()
    expect(page.get_by_text('pay_uiQA', exact=True)).to_be_visible()
    expect(page.locator('.donation-confirmation')).to_be_visible()
    expect(page.locator('.donation-confirmation')).to_be_focused()
    check('Pending confirmation retries until confirmed', counts['verify'] == 3)
    check('Confirmed payment shows personalised thanks and both references')
    check('Confirmation receives keyboard focus')
    check('Confirmation fits mobile viewport', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    page.locator('.donation-confirmation').screenshot(path='tmp/donation-confirmation-mobile.png')
    with page.expect_download() as download:
        page.get_by_role('button', name='Download receipt', exact=True).click()
    download.value.save_as('tmp/pdfs/receipt-ui-download.pdf')
    check('Confirmed payment downloads a branded PDF', Path('tmp/pdfs/receipt-ui-download.pdf').read_bytes().startswith(b'%PDF-') and receipt_state['calls'] == 1)
    receipt_state['reject'] = True
    page.get_by_role('button', name='Download receipt', exact=True).click()
    expect(page.get_by_role('alert').get_by_text('Receipt access denied.', exact=True)).to_be_visible()
    check('Receipt errors are visible and download can be retried')

    mode['value'] = 'pending'
    counts['verify'] = 0
    begin()
    page.evaluate('result => window.qaCheckout.handler(result)', result)
    expect(page.locator('.donation-submit')).to_be_disabled()
    expect(page.get_by_text('pay_uiQA', exact=False)).to_be_visible()
    check('Unconfirmed payment is not thanked or offered another charge', page.locator('.form-success').count() == 0 and counts['verify'] == 4)
    check('Unconfirmed payment never opens a gift journey', page.get_by_role('dialog').count() == 0)

    mode['value'] = 'invalid'
    counts['verify'] = 0
    begin()
    page.evaluate('result => window.qaCheckout.handler(result)', result)
    check('Rejected verification is not retried or thanked', counts['verify'] == 1 and page.locator('.form-success').count() == 0)

    begin()
    page.evaluate("window.qaEvents['payment.failed']()")
    expect(page.locator('.donation-submit')).to_be_disabled()
    page.evaluate('window.qaCheckout.modal.ondismiss()')
    expect(page.locator('.donation-submit')).to_be_enabled()
    check('Failed checkout stays locked until dismissed')
    browser.close()

Path('tmp/payment-ui-checks.json').write_text(json.dumps({'simulatedProvider': True, 'passed': passed}, indent=2))
print('ALL PAYMENT UI CHECKS PASSED:', len(passed))
