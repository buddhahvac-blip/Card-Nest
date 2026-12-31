import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {hashAlert,changeOwnerAlerts,readOwnerAlerts} from '../lib/nest-mind-owner-alerts';
test('owner inbox and device enrollment are scoped, one-use, revocable and dispatch deduplicated',async()=>{
 const db=new PGlite();await db.waitReady;
 try{
 await db.exec(`CREATE ROLE nest_mind_app;CREATE ROLE owner_alert_device;CREATE SCHEMA nest_mind_pilot;GRANT USAGE ON SCHEMA nest_mind_pilot TO nest_mind_app,owner_alert_device;
 CREATE TABLE nest_mind_pilot.controls(owner_id text PRIMARY KEY,paused boolean NOT NULL);INSERT INTO nest_mind_pilot.controls VALUES('demo-a',false),('demo-b',false);GRANT SELECT ON nest_mind_pilot.controls TO nest_mind_app;`);
 await db.exec(await readFile('db/nest-mind-pilot/016_owner_alerts.sql','utf8'));
 await db.exec("GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA nest_mind_pilot TO owner_alert_device");
 const q=async(s:string,p:unknown[]=[])=>({rows:(await db.query(s,p)).rows as Record<string,unknown>[]});
 await db.exec('SET ROLE nest_mind_app');
 const pair=await changeOwnerAlerts(q,'demo-a',{kind:'pair'});assert.equal(pair.recorded,true);
 if(!('code' in pair)||!pair.code)throw Error('missing code');
 const code=pair.code,deviceKey=hashAlert('synthetic-device-token'),dispatchKey=hashAlert('synthetic-dispatch-token');
 await db.exec('RESET ROLE');
 await db.query("INSERT INTO nest_mind_pilot.owner_alerts(owner_id,evidence_key,category,priority,title,summary,dispatch_hash,dispatch_expires) VALUES('demo-a',$1,'supplier','important','Sample action','Synthetic owner A',$2,now()+interval '1 hour'),('demo-b',$1,'finance','review','Other action','Synthetic owner B',NULL,NULL)",[hashAlert('sample'),dispatchKey]);
 await db.exec('SET ROLE owner_alert_device');
 const sub=JSON.stringify({endpoint:'https://test.push.apple.com/example',keys:{p256dh:'synthetic',auth:'synthetic'}});
 assert.equal((await db.query<{enrolled:boolean}>('SELECT nest_mind_pilot.alert_pair($1,$2,$3) enrolled',[hashAlert(code),deviceKey,sub])).rows[0].enrolled,true);
 assert.equal((await db.query<{enrolled:boolean}>('SELECT nest_mind_pilot.alert_pair($1,$2,$3) enrolled',[hashAlert(code),hashAlert('other'),sub])).rows[0].enrolled,false);
 assert.equal((await db.query('SELECT * FROM nest_mind_pilot.alert_inbox($1)',[hashAlert('unknown')])).rows.length,0);
 const inbox=(await db.query<{title:string}>('SELECT * FROM nest_mind_pilot.alert_inbox($1)',[deviceKey])).rows;assert.equal(inbox.length,1);assert.equal(inbox[0].title,'Sample action');
 assert.equal((await db.query('SELECT * FROM nest_mind_pilot.alert_claim_dispatch($1)',[dispatchKey])).rows.length,1);assert.equal((await db.query('SELECT * FROM nest_mind_pilot.alert_claim_dispatch($1)',[dispatchKey])).rows.length,0);
 await assert.rejects(db.query('SELECT * FROM nest_mind_pilot.owner_alert_devices'));
 await db.exec('RESET ROLE; SET ROLE nest_mind_app');
 const read=await readOwnerAlerts(q,'demo-a');assert.equal(read.alerts.length,1);assert.equal(read.devices.length,1);assert.ok(!('subscription'in read.devices[0]));
 assert.deepEqual(await changeOwnerAlerts(q,'demo-b',{kind:'revoke',deviceId:read.devices[0].device_id}),{recorded:false});
 assert.deepEqual(await changeOwnerAlerts(q,'demo-a',{kind:'revoke',deviceId:read.devices[0].device_id}),{recorded:true});
 await db.exec('RESET ROLE; SET ROLE owner_alert_device');
 assert.equal((await db.query('SELECT * FROM nest_mind_pilot.alert_inbox($1)',[deviceKey])).rows.length,0);
 }finally{await db.close()}
});
