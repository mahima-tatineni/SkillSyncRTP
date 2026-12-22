// Browser smoke test: logs in as a seeded user and walks every page and the main flows.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const BASE = process.env.APP_URL;
const SHOTS = process.env.SHOTS_DIR;
const errors = [];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 500) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
  const step = (n) => console.log('✓', n);

  // public + redirect guard
  await page.goto(BASE + '/'); await page.getByText('SkillSync').first().waitFor();
  await shot('01-home'); step('home renders');
  await page.goto(BASE + '/projects');
  await page.waitForURL(/\/login\?redirect=%2Fprojects/); step('private route redirects to login');

  // bad login, then good login honouring redirect
  await page.getByLabel('Email').fill('aarav@skillsync.demo');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('alert').waitFor(); step('bad password shows error');
  await shot('02-login-error');
  await page.getByLabel('Password').fill('Password123!');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(BASE + '/projects'); step('login redirects back to /projects');
  await page.getByText('AI Study Assistant').waitFor();
  assert.equal(await page.locator('a[href^="/projects/"]').count() >= 8, true);
  await shot('03-projects'); step('projects list shows seeded projects');

  // search + filter
  await page.getByLabel('Search projects').fill('attendance');
  await page.getByText('Smart Attendance with QR').waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes('AI Study Assistant'));
  await page.getByLabel('Search projects').fill(''); await page.getByText('AI Study Assistant').waitFor();
  step('project search works');

  // dashboard
  await page.goto(BASE + '/dashboard'); await page.getByText('Hi, Aarav').waitFor();
  await page.getByText('Needs your reply').waitFor(); await page.getByText('Recommended for you').waitFor();
  await shot('04-dashboard'); step('dashboard');

  // project detail + join request (Aarav -> Campus Event Hub, led by Ananya)
  await page.goto(BASE + '/projects'); await page.getByText('Campus Event Hub').click();
  await page.getByRole('heading', { name: 'Campus Event Hub' }).waitFor();
  await shot('05-project-detail');
  await page.getByRole('button', { name: /Request to join/ }).click();
  await page.getByLabel('Message').fill('I would love to help with the backend.');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Your request is pending.').waitFor(); step('join request sent, UI reflects pending');

  // outgoing requests + cancel
  await page.goto(BASE + '/requests'); await page.getByRole('tab', { name: 'Outgoing' }).click();
  await page.getByText('Campus Event Hub').first().waitFor(); await shot('06-requests-outgoing');
  await page.getByRole('button', { name: 'Cancel request' }).first().click();
  await page.getByText('cancelled').first().waitFor(); step('outgoing request can be cancelled');

  // incoming: accept a join request to Aarav's Virtual Study Rooms (from Meera)
  await page.getByRole('tab', { name: /Incoming/ }).click();
  await page.getByText('Happy to review the WebRTC').waitFor();
  const meera = page.locator('li', { hasText: 'Happy to review the WebRTC' });
  await meera.getByRole('button', { name: 'Accept' }).click();
  await meera.getByText('accepted').waitFor(); step('incoming join request accepted');
  await page.goto(BASE + '/projects'); await page.getByText('Virtual Study Rooms').click();
  await page.getByText('Meera Joshi').waitFor(); await shot('07-team-after-accept'); step('accepted member appears on team');

  // people + collaborate
  await page.goto(BASE + '/people'); await page.getByText('Priya Nair').first().waitFor(); await shot('08-people');
  await page.getByLabel('Filter by skills').fill('Figma');
  await page.getByText('Ananya Iyer').waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes('Priya Nair'));
  step('people filter by skill');
  await page.getByRole('button', { name: 'Collaborate' }).first().click();
  await page.getByLabel('Message').fill('Want to build something together?');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Request sent!').waitFor(); step('collab request sent');

  // shoutouts: post + close
  await page.goto(BASE + '/shoutouts'); await page.getByText('Need a UI/UX designer for hackathon').waitFor(); await shot('09-shoutouts');
  await page.getByRole('button', { name: 'New shoutout' }).click();
  await page.getByLabel('Title').fill('E2E test shoutout');
  await page.getByLabel('Details').fill('Looking for a tester for the e2e flow.');
  await page.getByLabel('Skills you need').fill('Testing');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await page.getByText('E2E test shoutout').waitFor(); step('shoutout posted');

  // resources: add + vote
  await page.goto(BASE + '/resources'); await page.getByText('The Odin Project').waitFor(); await shot('10-resources');
  await page.getByRole('button', { name: 'Share a resource' }).click();
  await page.getByLabel('Title').fill('E2E resource'); await page.getByLabel('Link').fill('https://example.com/e2e');
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByText('E2E resource').waitFor();
  const voteBtn = page.getByRole('button', { name: /Upvote E2E resource/ });
  await voteBtn.click(); await page.getByRole('button', { name: /Remove upvote from E2E resource/ }).waitFor(); step('resource shared and voted');

  // create project, edit, delete
  await page.goto(BASE + '/projects/new');
  await page.getByLabel('Title').fill('E2E Project'); await page.getByLabel('Description').fill('A project created by the browser test.');
  await page.getByLabel('Skills needed').fill('Testing, Playwright');
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('heading', { name: 'E2E Project' }).waitFor(); await shot('11-new-project');
  await page.getByRole('button', { name: 'Edit project' }).click();
  await page.getByLabel('Title').fill('E2E Project v2'); await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByRole('heading', { name: 'E2E Project v2' }).waitFor(); step('project created and edited');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete project' }).click();
  await page.waitForURL(BASE + '/projects'); step('project deleted');

  // profile edit
  await page.goto(BASE + '/profile'); await page.getByLabel('Bio').fill('Edited by e2e test.');
  await page.getByRole('button', { name: 'Save profile' }).click(); await page.getByText('Profile saved').waitFor(); await shot('12-profile'); step('profile saved');
  await page.goto(BASE + '/people/00000000-0000-4000-8000-000000000002'); await page.getByRole('heading', { name: 'Priya Nair' }).waitFor(); await shot('13-person'); step('person page');

  // notifications bell + logout
  await page.goto(BASE + '/dashboard');
  await page.getByRole('button', { name: /Notifications/ }).click(); await page.getByText('Mark all read').waitFor(); await shot('14-notifications'); step('notification bell');
  await page.getByRole('button', { name: 'Log out' }).click(); await page.waitForURL(/\/login/);
  await page.goto(BASE + '/dashboard'); await page.waitForURL(/\/login/); step('logout ends the session');

  // mobile layout
  const m = await browser.newContext({ viewport: { width: 390, height: 800 } }); const mp = await m.newPage();
  await mp.goto(BASE + '/'); await mp.getByRole('button', { name: 'Toggle menu' }).click(); if (SHOTS) await mp.screenshot({ path: `${SHOTS}/15-mobile-menu.png` }); step('mobile menu');

  await browser.close();
  const real = errors.filter((e) => !/favicon|Download the React DevTools|ERR_TUNNEL_CONNECTION_FAILED|status of 400/.test(e));
  if (real.length) { console.error('\nBrowser errors:\n' + [...new Set(real)].join('\n')); process.exit(1); }
  console.log('\nE2E SMOKE PASSED');
})().catch(async (e) => { console.error('\nE2E FAILED:', e.message); if (errors.length) console.error([...new Set(errors)].join('\n')); process.exit(1); });
