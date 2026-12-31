import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('checkout experience is preview-only and contains no real checkout integration',()=>{
 const page=readFileSync('app/shop/checkout-preview/page.tsx','utf8');
 const demo=readFileSync('app/shop/checkout-preview/checkout-preview.tsx','utf8');
 assert.match(page,/VERCEL_ENV!=='preview'\)notFound/);
 assert.match(page,/index:false,follow:false/);
 assert.match(demo,/No real payment, order, personal information, or supplier contact/);
 assert.match(demo,/Place demo order/);
 assert.match(demo,/No payment has been taken/);
 assert.match(demo,/disabled=\{needsAccept\}/);
 assert.doesNotMatch(demo,/fetch\(|\/api\/checkout|stripe\.com|paymentIntent/);
});
