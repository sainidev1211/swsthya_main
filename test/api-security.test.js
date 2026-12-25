import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEndpoint, apiRequestOptions } from '../src/api/config.js';
test('production API rejects absent, insecure, loopback and credentialed URLs', () => {
  for (const url of ['', 'http://localhost:5005/api', 'https://localhost/api', 'https://user:password@example.com/api', 'https://example.com/api?key=x']) assert.equal(resolveEndpoint(url), '');
  assert.equal(resolveEndpoint('',true,'http://localhost:5005/api'),'http://localhost:5005/api');
  assert.equal(resolveEndpoint('https://example.com/api/'),'https://example.com/api');
});
test('private healthcare API requires auth and never sends credentials to another origin or redirected server', () => {
 const base='https://example.com/api';
 assert.throws(()=>apiRequestOptions(base,base+'/users/demo'));
 assert.throws(()=>apiRequestOptions(base,'https://example.com/other',{},'synthetic'));
 assert.throws(()=>apiRequestOptions(base,'https://evil.example/api/users/demo',{},'synthetic'));
 const request=apiRequestOptions(base,base+'/users/demo',{},'synthetic');
 assert.equal(request.headers.get('Authorization'),'Bearer synthetic');
 assert.equal(request.redirect,'error');
 assert.equal(request.credentials,'omit');
 assert.equal(apiRequestOptions(base,base+'/auth/login',{headers:{Authorization:'Bearer stale'}},'synthetic').headers.get('Authorization'),null);
});
test('patient-facing unverified clinical AI endpoints fail closed',()=>{
 const base='https://example.com/api';
 for (const path of ['/ai/proxy','/ai/check-safety','/medical-records/analysis/latest?userId=demo']) assert.throws(()=>apiRequestOptions(base,base+path,{},'synthetic'),/Automated clinical advice/);
});
