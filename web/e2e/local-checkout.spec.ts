import { test, expect } from '@playwright/test';
const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const jwt = ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now()/1000)+3600 })).toString('base64url'), 'test'].join('.');
const session = { access_token: jwt, refresh_token: 'test-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now()/1000)+3600, user };
test.beforeEach(async ({ page }) => {
 await page.route('**/api/membership/config', r => r.fulfill({json:{url:'https://test.supabase.co',anonKey:'test-anon',checkoutEnabled:true,plans:{CA:true,CAAnnual:true,US:true}}}));
 await page.route('https://test.supabase.co/**', r => {
  if(r.request().url().includes("/rest/"))return r.fulfill({json:[]});if(r.request().url().includes('/logout')) return r.fulfill({status:204});
  if(r.request().url().includes('/user')) return r.fulfill({json:user});
  return r.fulfill({json:session});
 });
});
for(const [country,interval,postal] of [['CA','monthly','S4P3Y2'],['CA','annual','S4P3Y2'],['US','monthly','10001']]){
 test(country+' '+interval+' approval redirect',async({page})=>{
 await page.route('**/api/coverage',r=>r.fulfill({json:{total:10,available:true,counts:{meat:2,dairy:2,fruits:2,vegetables:2,grains:2}}}));
 await page.route('**/api/paypal/subscriptions',r=>r.fulfill({json:{approveUrl:'https://www.paypal.com/mock-approval'}}));
 await page.route('https://www.paypal.com/**',r=>r.fulfill({body:'Mock approval'}));
 await page.goto('/');
 await page.getByLabel('Email',{exact:true}).fill('test@example.com');
 await page.getByLabel('Password',{exact:true}).fill('password-123');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByText('Sign out',{exact:true})).toBeVisible();
 await page.locator('#membership-country').selectOption(country);
 await page.locator('#coverage input').fill(postal);
 if(country==='CA')await page.getByLabel('Billing frequency').selectOption(interval);
 await page.getByRole('checkbox',{name:/I shop in/}).check();
 const payment=page.waitForRequest(r=>r.url().endsWith('/api/paypal/subscriptions'));
 await page.getByRole('button',{name:'Continue to PayPal'}).click();
 expect((await payment).postDataJSON()).toEqual({country,interval,postal});
 await expect(page).toHaveURL('https://www.paypal.com/mock-approval');
 });
}
