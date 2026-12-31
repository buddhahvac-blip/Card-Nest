import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isSyntheticAssistantQA,ASSISTANT_QA_REF,ASSISTANT_QA_AUTH_URL,ASSISTANT_QA_DB_HOST,ASSISTANT_QA_DB_NAME,ASSISTANT_QA_DB_ROLE} from '../lib/nest-mind-synthetic-assistant-policy';
import {activityConnection} from '../lib/nest-mind-activity';
import {isIsolatedPilotAuth,permittedIsolatedAuthPost} from '../lib/nest-mind-auth-policy';
const qa={NEST_MIND_ASSISTANT_SYNTHETIC_QA:'true',NEST_MIND_ISOLATED_ONLY:'true',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:ASSISTANT_QA_REF,NEON_AUTH_BASE_URL:ASSISTANT_QA_AUTH_URL,NEST_MIND_ACTIVITY_EXPECTED_HOST:ASSISTANT_QA_DB_HOST,NEST_MIND_ACTIVITY_ENABLED:'true',NEST_MIND_ACTIVITY_DATABASE_URL:'postgresql://'+ASSISTANT_QA_DB_ROLE+':fake@'+ASSISTANT_QA_DB_HOST+'/'+ASSISTANT_QA_DB_NAME};
test('synthetic assistant ref and exact isolated identity required',()=>{
 assert.equal(isSyntheticAssistantQA(qa),true);assert.equal(isIsolatedPilotAuth(qa),true);
 assert.match(activityConnection(qa)??'',/sslmode=verify-full/);
 for(const bad of [{...qa,NEST_MIND_ASSISTANT_SYNTHETIC_QA:undefined},{...qa,NEST_MIND_ISOLATED_ONLY:undefined},{...qa,VERCEL_ENV:'production'},{...qa,VERCEL_GIT_COMMIT_REF:'main'},{...qa,DATABASE_URL:'postgresql://store'},{...qa,NEON_AUTH_BASE_URL:'https://wrong.invalid'},{...qa,NEST_MIND_ACTIVITY_EXPECTED_HOST:'wrong.invalid'}]){
  assert.equal(isSyntheticAssistantQA(bad),false);assert.equal(isIsolatedPilotAuth(bad),false);assert.equal(activityConnection(bad),null);
 }
 for(const bad of [{...qa,NEST_MIND_ACTIVITY_DATABASE_URL:qa.NEST_MIND_ACTIVITY_DATABASE_URL.replace(ASSISTANT_QA_DB_NAME,'wrong')},{...qa,NEST_MIND_ACTIVITY_DATABASE_URL:qa.NEST_MIND_ACTIVITY_DATABASE_URL.replace(ASSISTANT_QA_DB_ROLE,'wrong')},{...qa,NEST_MIND_ACTIVITY_DATABASE_URL:qa.NEST_MIND_ACTIVITY_DATABASE_URL.replace(ASSISTANT_QA_DB_HOST,'ep-other.neon.tech')}])assert.equal(activityConnection(bad),null);
});
test('synthetic auth only permits email sign in and sign out, never signup, reset or OTP emails',()=>{
 for(const p of ['/api/auth/sign-in/email','/api/auth/sign-out'])assert.equal(permittedIsolatedAuthPost(p,qa),true);
 for(const p of ['/api/auth/sign-up/email','/api/auth/request-password-reset','/api/auth/email-otp/send-verification-otp','/api/auth/reset-password','/api/auth/sign-in/social'])assert.equal(permittedIsolatedAuthPost(p,qa),false);
 assert.equal(permittedIsolatedAuthPost('/api/auth/sign-in/email',{...qa,NEON_AUTH_BASE_URL:'wrong'}),false);
});
