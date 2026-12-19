// Run with Playwright on NODE_PATH and Chrome installed.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const base=pathToFileURL(process.cwd()+'/').href;
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const issues=[];
  try {
    const page=await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>issues.push(e.message));
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,150))});
    await page.route(/^https?:/,r=>r.fulfill({status:200,body:'Offline test'}));
    const go=async name=>{await page.goto(base+name+'.html');await page.evaluate(()=>document.fonts.ready)};
    const pages=fs.readdirSync('.').filter(f=>f.endsWith('.html'));
    const widths=[320,375,390,430,768,1024,1280,1440,1920];
    if(!process.argv.includes('--short')){
      for(const file of pages){
        await go(file.slice(0,-5));
        const stats=await page.evaluate(()=>[document.querySelectorAll('h1').length,Array.from(document.links,a=>a.getAttribute('href')),Array.from(document.images,i=>i.getAttribute('src')).filter(Boolean)]);
        if(stats[0]!==1)issues.push([file,'heading',stats[0]]);
        for(const link of [...stats[1],...stats[2]]){
          if(link&&!/^(https?:|tel:|mailto:|#)/.test(link) && !fs.existsSync(link.split(/[?#]/)[0])) issues.push([file,link]);
        }
        for(const width of widths){
          await page.setViewportSize({width,height:860});
          const dimensions=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,document.querySelector('.mast nav')?.scrollHeight]);
          if(dimensions[0]>width || width>=1024 && dimensions[2]>60) issues.push([file,width,dimensions]);
        }
      }
      console.log(pages.length,'pages,',pages.length*widths.length,'viewport checks',issues);
    }
    await page.setViewportSize({width:1280,height:900});await go('index');
    const click=selector=>page.locator(selector).first().click();
    for(const button of await page.locator('.drop>button').all()){
      await button.focus();await page.keyboard.press('Enter');assert.equal(await button.getAttribute('aria-expanded'),'true');
      await page.keyboard.press('Escape');assert.equal(await button.getAttribute('aria-expanded'),'false');
    }
    await click('[aria-label="Next photograph"]');assert.match(await page.locator('.lead img').getAttribute('alt'),/School/);
    for(const button of await page.locator('.worklist button').all()){
      await button.click();assert.equal(await button.getAttribute('aria-expanded'),'true');
    }
    for(const button of await page.locator('.catalogue button').all()){
      await button.click();assert(await page.locator('.catalogue article').count()>0);
    }
    await page.setViewportSize({width:375,height:810});
    await click('.menu');await click('.drop>button');await page.keyboard.press('Escape');await page.keyboard.press('Escape');
    assert.equal(await page.locator('.menu').getAttribute('aria-expanded'),'false');
    await click('.questions summary');assert(await page.locator('.questions details[open]').count());
    await page.selectOption('.gift-box select','birthday');await page.fill('.gift-box input[type=number]','0');await click('.gift-action');
    assert(page.url().endsWith('index.html'));
    await page.fill('.gift-box input[type=number]','2510');await click('.gift-action');
    await page.waitForURL(/donate.html\?/);
    await page.waitForFunction(()=>document.querySelector('.gift-box select').value==='birthday');
    assert.equal(await page.inputValue('.gift-box input[type=number]'),'2510');
    for(const [name,selector] of [['donate','.gift-box form'],['donate','.sponsorship-form'],['volunteer','form'],['contact','form'],['corporate','form'],['individual','form']]){
      await go(name);
      const form=page.locator(selector).first();
      assert(!await form.evaluate(f=>f.checkValidity()));
      for(const field of await form.locator('input[required],textarea[required],select[required]').all()){
        const t=await field.evaluate(e=>e.type);
        if(t==='checkbox')await field.check();
        else if(t==='select-one')await field.selectOption({index:1});
        else await field.fill(({email:'preview@example.invalid',tel:'9000000000',number:'500'})[t]||'Test only for local evaluation');
      }
      assert(await form.evaluate(f=>f.checkValidity()),name);
      await form.locator('button.button,.gift-action').first().click();
      await page.waitForSelector('[role="alert"]');
      assert.match(await page.locator('[role="alert"]').first().innerText(),/offline/);
    }
    await go('gallery');await click('.filters button:has-text("Education")');
    await click('.album button');await page.waitForSelector('dialog[open] img[src]');
    await page.keyboard.press('ArrowRight');assert.match(await page.innerText('dialog figcaption'),/2 \//);
    await page.keyboard.press('Escape');assert(!await page.isVisible('dialog'));
    await go('events');await page.fill('input[type=search]','2019');assert.equal(await page.locator('.news-list figure').count(),4);
    await go('faq');await page.fill('#faq-search','receipt');assert(await page.locator('.faq-answer:visible').count()>0);
    await page.fill('#faq-search','absenttext1122');await page.waitForSelector('.faq-empty');
    await click('.faq-controls button');assert(!await page.isVisible('.faq-empty'));
    assert.deepEqual(issues,[]);
    console.log('Public UI checks passed');
  }finally{await browser.close()}
})();
