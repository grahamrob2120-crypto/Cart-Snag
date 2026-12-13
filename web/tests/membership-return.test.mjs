import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../app/membership/return/page.tsx', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}}).outputText;
for (const [name, user, row, error, expected] of [
  ['signed out', null, null, null, 'signin'],
  ['pending', {id:'buyer'}, {status:'pending'}, null, 'pending'],
  ['no recorded payment', {id:'buyer'}, null, null, 'pending'],
  ['confirmed payment', {id:'buyer'}, {status:'active',current_period_end:new Date(Date.now()+86400000).toISOString()}, null, 'active'],
  ['expired period', {id:'buyer'}, {status:'active',current_period_end:'2020-01-01'}, null, 'inactive'],
  ['suspended', {id:'buyer'}, {status:'suspended'}, null, 'inactive'],
  ['database failure', {id:'buyer'}, null, Error('offline'), 'error'],
]) {
  test('payment return: '+name, async () => {
    const states=[]; const effects=[]; const filters=[]; const timers=[];
    let index=0;
    const react={useState:initial=>{const i=index++;states[i]=initial;return [initial,v=>states[i]=v]},useEffect:fn=>effects.push(fn)};
    const query={select:()=>query,eq:(...args)=>{filters.push(args);return query},maybeSingle:async()=>({data:row,error})};
    const client={auth:{getUser:async()=>({data:{user},error:null})},from:()=>query};
    const exports={};
    const require=name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:()=>null,jsxs:()=>null}:{getAuthClient:async()=>({client})};
    new Function('require','exports','window','setTimeout','clearTimeout',js)(require,exports,{location:{search:'?subscription_id=I-TEST'}},fn=>{timers.push(fn);return timers.length},()=>{});
    exports.default();effects[0]();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(states[0],expected);
    assert.equal(timers.length,expected==='pending'?1:0);
    if(user){assert.ok(filters.some(([key,value])=>key==='user_id'&&value==='buyer'));assert.ok(filters.some(([key,value])=>key==='environment'&&value==='live'));assert.ok(filters.some(([key,value])=>key==='paypal_subscription_id'&&value==='I-TEST'));}
  });
}
