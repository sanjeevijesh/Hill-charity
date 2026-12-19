# Hill Charity redesign

## Review the website

Extract the archive and open **index.html** in Chrome, Edge, Firefox or Safari. Keep the other files beside it. The HTML edition uses local content, responsive WebP images and fonts. The maps and external links require internet access. The gallery, menus, search and donation amount selection work offline. Form submissions stop before contacting a server. Use test details during review.

## Run the application

This directory is an independent Next.js project. The top-level HTML files are an offline review copy. Do not publish the project folder as a static site. To deploy, serve Next.js from this directory, with the private server environment configured separately.

1. Install Node 22.18 or a later 22.x release and run `npm ci` in a fresh checkout.
2. Connect a staging copy of the existing PostgreSQL database using the runtime role. See PRODUCTION-SETUP.md and .env.example for the existing environment settings. Use a staging SITE_URL for testing. Keep the production database, secrets and uploads separate. No data reset or content migration is required for the redesign.
3. Run `npm run dev` for development or `npm run build` followed by `npm start` for the production server. The default local URL is http://127.0.0.1:3000.
4. Run `npm test` for the unit checks. The browser test uses Playwright and installed Chrome. With Playwright available to Node, run `npm run test:public` to check the HTML edition.
5. Run `npm run preview:html` to regenerate the review copy from the supplied seed. It also rebuilds responsive variants for new source photos. Use this command only in a source checkout, since it writes HTML, CSS, JavaScript, image variants and search metadata.

## Where to edit

- The public route in app/[[...slug]] reads published content. Existing redirect rules remain in next.config.ts.
- lib/editorial.ts adapts legacy default copy for display. It does not update the database. Editor changes take priority. The existing disabled content-management endpoints remain disabled. The reports and transfer review tools retain their original access controls.
- components/site-view.tsx contains the page layouts, navigation and shared footer. components/front-page.tsx contains homepage features. The gallery, updates search and viewer live in components/journal.tsx.
- app/hill.css defines shared typography, colours, layouts, keyboard focus and small-screen behaviour. The included typefaces are DM Serif Display, Manrope and Noto Serif Tamil, with the requested font families first in the CSS stack when available.
- Existing forms submit to the same local API routes. Donations use one-time manual transfers. Submission of a reference means pending verification. Monthly sponsorship is an enquiry only.
- The static review includes the legacy press, newsletter and annual report pages. The production app keeps its original publication rules. Until published reports exist, the site directs visitors to contact the team.

## Before launch

- Confirm consent for all retained photographs, particularly images of children. The packaged sample alumni entries are excluded from public rendering because the supplied photographs do not substantiate named profiles. Publish only consented stories and approved photos.
- The regional postcode differs between the original page copy and structured data. It is omitted in the redesigned public view pending confirmation. Confirm both office details, registration reference and map destinations.
- Verify the named UPI payee, QR, bank details and current sponsorship amounts with Hill Charity. The catalogue has an existing meal contribution of ₹5,000 and a separately configured breakfast, lunch and dinner selection totalling ₹2,500. Confirm these offers with the team before accepting funds. Verify staff review, receipt process and notification delivery in staging.
- The local source includes no audited totals, dated recent news feed or published financial reports. The journal uses existing event photographs and supplied dates. Add current approved material through the organisation’s publishing workflow.
- Validate on physical devices, confirm keyboard and screen-reader behaviour with users, then run Lighthouse on the configured deployment. The local Chrome checks do not certify WCAG conformance or field performance.

