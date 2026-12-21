import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingPreflight} from '../src/staging/preflight.js';

test('missing staging configuration lists names, never credentials or a deployment-ready claim',()=>{
 const value=stagingPreflight({DATABASE_URL:'not-a-url-private-fixture'});
 assert.equal(value.configurationReady,false);
 assert.equal(value.deploymentReady,false);
 assert.ok(value.issues.some(x=>x.includes('ROOMWORK_STAGING_PROJECT_ID')));
 assert.ok(!JSON.stringify(value).includes('not-a-url-private-fixture'));
});

test('configuration attestations cannot establish private deployment readiness',()=>{
 const env={ROOMWORK_ENVIRONMENT:'staging',ROOMWORK_STAGING_PROJECT_ID:'project-fixture',ROOMWORK_STAGING_ENVIRONMENT_ID:'environment-fixture',ROOMWORK_STAGING_WEB_SERVICE_ID:'web-fixture',ROOMWORK_STAGING_API_SERVICE_ID:'api-fixture',ROOMWORK_STAGING_TESTER_EMAILS:'tester@example.test',ROOMWORK_PAYMENT_DATABASE_NAME:'staging_fixture',WEB_ORIGIN:'https://web.example.test',ROOMWORK_API_ORIGIN:'https://api.example.test',GOOGLE_CLIENT_ID:'public-fixture',DATABASE_URL:'postgres://fixture:private-fixture@localhost/staging_fixture',ROOMWORK_STAGING_ACCESS_CONTROL:'verified',ROOMWORK_STAGING_SINGLE_INSTANCE:'true',ROOMWORK_PAYMENT_DATABASE_ISOLATED:'true',AUTH_STORAGE:'postgres',PLAN_STORAGE:'postgres',READINESS_STORAGE:'postgres'};
 const value=stagingPreflight(env);
 assert.equal(value.configurationReady,true);
 assert.equal(value.deploymentReady,false);
 assert.ok(value.releaseBlockers.some(x=>x.includes('secure-cookie')));
 assert.ok(!JSON.stringify(value).includes('private-fixture'));
 assert.equal(stagingPreflight({...env,NODE_ENV:'production'}).configurationReady,false);
 assert.equal(stagingPreflight({...env,ROOMWORK_PHASE1C:'true'}).configurationReady,false);
 assert.equal(stagingPreflight({...env,DATABASE_URL:'postgres://localhost/wrong'}).configurationReady,false);
});
