import test from 'node:test';
import assert from 'node:assert/strict';
import {migratePrivateStaging} from '../scripts/staging-migrate.js';
const env={ROOMWORK_ENVIRONMENT:'staging',NODE_ENV:'staging',ROOMWORK_STAGING_PROJECT_ID:'project-stage',ROOMWORK_STAGING_ENVIRONMENT_ID:'env-stage',ROOMWORK_BUILD_ID:'candidate',GOOGLE_CLIENT_ID:'client',AUTH_STORAGE:'postgres',PLAN_STORAGE:'postgres',READINESS_STORAGE:'postgres',ROOMWORK_STAGING_SINGLE_INSTANCE:'true',ROOMWORK_STAGING_TESTER_EMAILS:'tester@example.test',WEB_ORIGIN:'https://stage.example.test',ROOMWORK_API_ORIGIN:'https://stage.example.test',ROOMWORK_PAYMENT_DATABASE_NAME:'roomwork_staging',ROOMWORK_PAYMENT_DATABASE_ISOLATED:'true',DATABASE_URL:'postgres://user:unused@localhost/roomwork_staging'};
test('staging migration refuses wrong runtime, URL and connected database before migration',async()=>{
 let reads=0,migrations=0;
 const pool={query:async()=>{reads++;return {rows:[{name:'roomwork_staging'}]};}};
 const migrate=async()=>{migrations++;return ['001_auth.sql'];};
 await assert.rejects(migratePrivateStaging(pool,{...env,ROOMWORK_ENVIRONMENT:'local'},migrate),/restricted/);
 await assert.rejects(migratePrivateStaging(pool,{...env,NODE_ENV:'production'},migrate),/production/);
 await assert.rejects(migratePrivateStaging(pool,{...env,DATABASE_URL:'postgres://user:unused@localhost/founder'},migrate),/URL identity/);
 assert.equal(reads,0);assert.equal(migrations,0);
 await assert.rejects(migratePrivateStaging({query:async()=>({rows:[{name:'founder'}]})},env,migrate),/Connected staging/);
 assert.equal(migrations,0);
 assert.deepEqual(await migratePrivateStaging(pool,env,migrate),['001_auth.sql']);assert.equal(migrations,1);
});
