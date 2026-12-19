import assert from 'node:assert/strict';
import {totpCode} from '../lib/totp.ts';
// Optional real-browser checks against the operation audit's isolated server/database.
export async function checkAdminSecurityBrowser({base,username,password,passwordHash,mfaUsername,mfaSecret,check}) {
  const {chromium}=await import(process.env.QA_PLAYWRIGHT_MODULE||'../tmp/browser-tools/node_modules/playwright/index.mjs');
  const browser=await chromium.launch({channel:process.env.QA_BROWSER_CHANNEL||'msedge',headless:true});
  try {
    const context=await browser.newContext();const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',error=>errors.push(error.message));
    let submittedCode='';await page.route('**/api/admin/login',async route=>{submittedCode=route.request().postDataJSON().code||'';await route.continue();});
    await page.goto(base+'/edit/admin');const code=page.getByLabel('Authenticator code (if enabled for your account)',{exact:true});await code.waitFor();
    check('Admin login renders an accessible authenticator-code field',await code.isVisible());
    const step=Math.floor(Date.now()/30000);const valid=new Set([step-1,step,step+1].map(s=>totpCode(mfaSecret,s)));let invalid='000000';while(valid.has(invalid))invalid=String(Number(invalid)+1).padStart(6,'0');
    await page.getByLabel('Username',{exact:true}).fill(mfaUsername);await page.getByLabel('Password',{exact:true}).fill(password);await code.fill(invalid);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.form-error[role=alert]').waitFor();
    check('Browser submits the code and rejects invalid MFA',submittedCode===invalid&&await page.locator('.admin-toolbar').count()===0);
    await page.getByLabel('Username',{exact:true}).fill(username);await code.fill('');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.admin-toolbar').waitFor();
    const cookie=(await context.cookies()).find(cookie=>cookie.name==='hill_admin_session');assert.ok(cookie?.httpOnly&&cookie.sameSite==='Strict');
    check('Existing local admin can sign in through the browser without changing credentials',true);
    check('MFA seeds and password hashes are never rendered to the browser',!(await page.content()).includes(mfaSecret)&&!(await page.content()).includes(passwordHash));check('Admin browser workflow has no runtime errors',errors.length===0);
  }finally{await browser.close();}
}
