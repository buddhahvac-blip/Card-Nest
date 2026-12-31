// Deliberately exact, non-secret endpoint identity for the disposable QA project.
// This branch can never use production credentials or the existing owner data.
export const ASSISTANT_QA_REF='meridian-assistant-approval-preview';
export const ASSISTANT_QA_AUTH_URL='https://ep-frosty-queen-boyhono2.neonauth.c-11.us-east-2.aws.neon.tech/meridian_qa/auth';
export const ASSISTANT_QA_DB_HOST='ep-frosty-queen-boyhono2-pooler.c-11.us-east-2.aws.neon.tech';
export const ASSISTANT_QA_DB_ROLE='meridian_qa_app_login';
export const ASSISTANT_QA_DB_NAME='meridian_qa';
type Env=Record<string,string|undefined>;
export function isSyntheticAssistantQA(env:Env){
 return env.NEST_MIND_ASSISTANT_SYNTHETIC_QA==='true'&&env.NEST_MIND_ISOLATED_ONLY==='true'&&env.VERCEL_ENV==='preview'&&env.VERCEL_GIT_COMMIT_REF===ASSISTANT_QA_REF&&!env.DATABASE_URL&&env.NEON_AUTH_BASE_URL===ASSISTANT_QA_AUTH_URL&&env.NEST_MIND_ACTIVITY_EXPECTED_HOST===ASSISTANT_QA_DB_HOST;
}
export function isSyntheticAssistantRef(env:Env){return env.VERCEL_GIT_COMMIT_REF===ASSISTANT_QA_REF||env.NEST_MIND_ASSISTANT_SYNTHETIC_QA==='true'}
