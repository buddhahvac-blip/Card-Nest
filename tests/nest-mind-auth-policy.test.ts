import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isIsolatedPilotAuth,PILOT_AUTH_URL,permittedIsolatedAuthPost,isolatedAuthQuotaKey} from '../lib/nest-mind-auth-policy';
const env={NEST_MIND_ISOLATED_ONLY:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'nest-mind-commerce-pilot',NEON_AUTH_BASE_URL:PILOT_AUTH_URL};
test('preview authentication refuses production, fallback, wrong branch and storefront database',()=>{
 assert.equal(isIsolatedPilotAuth(env),true);
 for(const e of [{...env,VERCEL_ENV:'production'},{...env,VERCEL_GIT_COMMIT_REF:'main'},{...env,NEON_AUTH_BASE_URL:undefined},{...env,DATABASE_URL:'postgres://store'}])assert.equal(isIsolatedPilotAuth(e),false);
});
test('only owner login, reset, OTP and signout commands allowed',()=>{
 assert.equal(permittedIsolatedAuthPost('/api/auth/sign-in/email'),true);
 assert.equal(permittedIsolatedAuthPost('/api/auth/email-otp/verify-email'),true);
 for(const p of ['/api/auth/sign-up/email','/api/auth/admin/update-user','/api/auth/sign-in/social','/api/auth/sign-in/email/extra'])assert.equal(permittedIsolatedAuthPost(p),false);
});
test('quota keys are bounded, stable, non-user and do not retain raw IP',()=>{
 const key=isolatedAuthQuotaKey('192.0.2.1');
 assert.match(key,/^auth-v1:[0-9a-f]{32}$/);assert.equal(key,isolatedAuthQuotaKey('192.0.2.1'));assert.notEqual(key,isolatedAuthQuotaKey('192.0.2.2'));
});
