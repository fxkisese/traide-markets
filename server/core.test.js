import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApi } from './core.js';
// Runs the real API against an in-memory Postgres: npm run test:api
test('accounts, privacy rules and attack attempts', async () => {
const pg = new PGlite();
await pg.exec(readFileSync(new URL('../db/schema.sql', import.meta.url),'utf8'));
const api = createApi({ db: async (t,p)=> (await pg.query(t,p)).rows, adminEmails:['boss@x.com'], secureCookies:true });
const H = (c)=>({ 'x-traide':'1', ...(c?{cookie:c}:{}) });
const call = (method,path,{c,body,query}={}) => api({method,path,headers:H(c),body,query});
const ck = (r)=> r.headers['Set-Cookie'].split(';')[0];
let r;
// signup/login
r = await call('POST','auth/signup',{body:{email:'A@x.com',password:'short'}}); assert.equal(r.status,400);
r = await call('POST','auth/signup',{body:{email:'A@x.com',password:'longpassword1',full_name:'A'}}); assert.equal(r.status,201); assert.equal(r.body.role,'user'); assert.match(r.headers['Set-Cookie'],/HttpOnly.*SameSite=Lax.*Secure/);
const a = ck(r);
r = await call('POST','auth/signup',{body:{email:'a@x.com',password:'longpassword1'}}); assert.equal(r.status,409);
r = await call('POST','auth/signup',{body:{email:'b@x.com',password:'longpassword2'}}); const b = ck(r);
r = await call('POST','auth/signup',{body:{email:'boss@x.com',password:'longpassword3'}}); assert.equal(r.body.role,'admin'); const boss=ck(r);
r = await call('GET','auth/me',{c:a}); assert.equal(r.body.email,'a@x.com'); assert.equal(r.body.password_hash,undefined);
r = await call('GET','auth/me',{c:'traide_session=forged'}); assert.equal(r.status,401);
// csrf header
r = await api({method:'POST',path:'entities/Trade',headers:{cookie:a},body:{}}); assert.equal(r.status,403);
// me update cannot escalate
r = await call('PATCH','auth/me',{c:a,body:{role:'admin',email:'z@z.com',trading_style:'Swing',bio:'hi'}}); assert.equal(r.body.role,'user'); assert.equal(r.body.email,'a@x.com'); assert.equal(r.body.trading_style,'Swing'); assert.equal(r.body.bio,'hi');
// owner privacy
r = await call('POST','entities/Trade',{c:a,body:{symbol:'EURUSD',quantity:'0.5',tags:['x'],entry_date:new Date().toISOString(),custom_field:{k:1},created_by:'b@x.com'}}); assert.equal(r.status,201); const tid=r.body.id;
assert.equal(r.body.quantity,0.5); assert.deepEqual(r.body.custom_field,{k:1}); assert.equal(r.body.created_by,'a@x.com');
r = await call('GET','entities/Trade',{c:b}); assert.deepEqual(r.body,[]);
r = await call('GET','entities/Trade/'+tid,{c:b}); assert.equal(r.status,404);
r = await call('PATCH','entities/Trade/'+tid,{c:b,body:{pnl:1}}); assert.equal(r.status,404);
r = await call('DELETE','entities/Trade/'+tid,{c:b}); assert.equal(r.status,404);
r = await call('GET','entities/Trade',{c:a,query:{q:JSON.stringify({tags:'x',quantity:{$gte:0.1},custom_field:{$ne:null}}),sort:'-entry_date',limit:'5'}}); assert.equal(r.body.length,1);
r = await call('PATCH','entities/Trade/'+tid,{c:a,body:{pnl:12.5,more:'y'}}); assert.equal(r.body.pnl,12.5); assert.equal(r.body.more,'y'); assert.deepEqual(r.body.custom_field,{k:1});
// sql injection attempts
r = await call('GET','entities/Trade',{c:a,query:{sort:'-pnl; drop table trade',q:JSON.stringify({"symbol' or '1'='1":1})}}); assert.equal(r.status,400);
r = await call('GET','entities/Trade',{c:a,query:{sort:'id desc; drop table trade--'}}); assert.equal(r.status,200);
r = await call('GET','entities/app_user',{c:a}); assert.equal(r.status,404);
r = await call('GET','entities/constructor',{c:a}); assert.equal(r.status,404);
// bulk
r = await call('POST','entities/ChecklistItem',{c:a,body:[{label:'a',order:1},{label:'b',order:2}]}); assert.equal(r.body.length,2);
// open: posts
r = await call('POST','entities/SocialPost',{c:a,body:{content:'hi',user_email:'b@x.com',likes_count:0,trade_data:{s:1}}}); const pid=r.body.id; assert.equal(r.body.user_email,'a@x.com'); assert.deepEqual(r.body.trade_data,{s:1});
r = await call('GET','entities/SocialPost',{c:b}); assert.equal(r.body.length,1);
r = await call('PATCH','entities/SocialPost/'+pid,{c:b,body:{likes_count:1}}); assert.equal(r.status,200);
r = await call('PATCH','entities/SocialPost/'+pid,{c:b,body:{content:'hacked'}}); assert.equal(r.status,403);
r = await call('DELETE','entities/SocialPost/'+pid,{c:b}); assert.equal(r.status,403);
r = await call('PATCH','entities/SocialPost/'+pid,{c:boss,body:{content:'moderated'}}); assert.equal(r.body.content,'moderated');
// reports visible only to reporter/admin
await call('POST','entities/Report',{c:a,body:{post_id:pid,reason:'spam'}});
r = await call('GET','entities/Report',{c:b}); assert.equal(r.body.length,0);
r = await call('GET','entities/Report',{c:boss}); assert.equal(r.body.length,1);
// admin tables
r = await call('GET','entities/BotRun',{c:a}); assert.equal(r.status,403);
r = await call('POST','entities/StrategySignal',{c:a,body:{symbol:'X'}}); assert.equal(r.status,403);
r = await call('POST','entities/BotAuditLog',{c:boss,body:{action:'x',payload:{a:1},timestamp:new Date().toISOString()}}); assert.equal(r.status,201);
// date column
r = await call('POST','entities/EmotionLog',{c:a,body:{date:'2026-12-14',intensity:3}}); assert.equal(r.body.date,'2026-12-14');
// lockout
for (let i=0;i<5;i++) { r = await call('POST','auth/login',{body:{email:'b@x.com',password:'wrong-wrong'}}); assert.equal(r.status,401); }
r = await call('POST','auth/login',{body:{email:'b@x.com',password:'longpassword2'}}); assert.equal(r.status,429);
r = await call('POST','auth/login',{body:{email:'a@x.com',password:'longpassword1'}}); assert.equal(r.status,200);
r = await call('POST','auth/login',{body:{email:'nobody@x.com',password:'longpassword1'}}); assert.equal(r.status,401);
// logout invalidates
r = await call('POST','auth/logout',{c:a}); r = await call('GET','auth/me',{c:a}); assert.equal(r.status,401);

}, { timeout: 120000 });
