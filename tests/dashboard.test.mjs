import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dashboardReminders,statusTone} from '../src/dashboard.js';
import {locales,translator,resolveLocale} from '../src/i18n.js';
import {reminders} from '../src/domain.js';

test('all overdue and today reminders remain visible',()=>{
 const items=[{group:0},{group:0},{group:1},{group:2},{group:2}];
 const v=dashboardReminders(items);
 assert.equal(v.priority,items[0]);assert.deepEqual(v.due,items.slice(1,3));
 assert.deepEqual(v.upcoming,items.slice(3));assert.equal(v.hiddenUpcoming,0);
});
test('future-only reminders are not the priority card; overflow expands',()=>{
 const items=Array.from({length:5},(_,i)=>({group:2,id:i}));
 const v=dashboardReminders(items);
 assert.equal(v.priority,undefined);assert.equal(v.upcoming.length,3);
 assert.equal(v.hiddenUpcoming,2);
 assert.deepEqual(dashboardReminders(items,true).upcoming,items);
});
test('empty dashboard is safe',()=>{
 assert.deepEqual(dashboardReminders([]),{priority:undefined,due:[],upcoming:[],hiddenUpcoming:0});
});
test('status tones retain explicit distinction between due, paid and inactive',()=>{
 for(const s of ['paid','bought']) assert.equal(statusTone(s),'mint');
 for(const s of ['won','door']) assert.equal(statusTone(s),'attention');
 for(const s of ['lost','notGoing']) assert.equal(statusTone(s),'neutral');
 for(const s of ['waiting','applied']) assert.equal(statusTone(s),'pending');
});
test('locale choice respects saved setting before device preference',()=>{
 assert.equal(resolveLocale('ja-JP',['en-US']),'ja-JP');
 assert.equal(resolveLocale(null,['fr-FR','en-GB']),'en');
 assert.equal(resolveLocale(null,['ja']),'ja-JP');
 assert.equal(resolveLocale(null,['zh-Hans']),'zh-CN');
 assert.equal(resolveLocale('invalid',['fr']),'zh-CN');
});
test('new interface text exists for all three supported locales',()=>{
 for(const lang of locales) for(const key of ['dueToday','noUpcoming','noMatches','mainNav'])
  assert.notEqual(translator(lang)(key),key);
});
test('dashboard grouping follows the existing ticket deadline domain',()=>{
 const now=Date.parse('2026-12-23T09:00:00+09:00');
 const live=(name,at)=>({id:name,name,date:'2027-01-01',end:'',notGoing:false,rounds:[{id:name,status:'waiting',deadline:at}],pickupStart:'',pickupEnd:''});
 const items=reminders([live('future','2026-12-25T00:00'),live('due','2026-12-23T23:00'),live('late','2026-12-22T23:00')],now);
 const v=dashboardReminders(items);
 assert.equal(v.priority.live.id,'late');
 assert.deepEqual(v.due.map(r=>r.live.id),['due']);
 assert.deepEqual(v.upcoming.map(r=>r.live.id),['future']);
});
