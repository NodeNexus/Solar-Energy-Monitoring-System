// The page this board serves. Kept in flash.
#pragma once
#include <Arduino.h>

const char PAGE[] PROGMEM = R"HTML(<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Solar monitor</title>
<style>
:root{--bg:#f2f5f4;--card:#fff;--ink:#16201c;--dim:#56645e;--line:#d3dbd7;--accent:#0a6e4b;--on:#fff;--bad:#b3261e}
@media(prefers-color-scheme:dark){:root{--bg:#0f1412;--card:#18201d;--ink:#e6eeea;--dim:#97a69f;--line:#2b3632;--accent:#53c794;--on:#08150f;--bad:#ff8f85}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif}
header,main{max-width:680px;margin:auto;padding:16px}header{padding-bottom:0}h1{font-size:1.4rem;margin:0}p{margin:0}
.link,.note{color:var(--dim);font-size:.92rem}.bad{color:var(--bad)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px}main>.card{margin-top:12px}
.card h2{font-size:.92rem;font-weight:600;color:var(--dim);margin:0 0 4px}
.val{font-size:2rem;font-weight:650;line-height:1.2;font-variant-numeric:tabular-nums}.val small{font-size:1rem;font-weight:500;color:var(--dim)}
button,input,select{font:inherit;color:inherit}button{background:var(--accent);color:var(--on);border:0;border-radius:8px;padding:10px 16px;min-height:44px;cursor:pointer}
button.alt{background:none;color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}button:disabled{opacity:.45;cursor:default}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
input,select{background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:9px;min-height:44px;max-width:100%}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin-top:10px}label{display:grid;gap:4px;font-size:.92rem;color:var(--dim)}
meter{width:100%;height:18px}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}td,th{text-align:left;padding:7px 4px;border-top:1px solid var(--line);font-size:.95rem}
.tank{height:150px;border:2px solid var(--line);border-top:0;border-radius:0 0 10px 10px;display:flex;align-items:end;overflow:hidden}.tank i{display:block;width:100%;background:var(--accent);transition:height .5s}
svg{display:block;width:100%;height:120px}polyline{fill:none;stroke:var(--accent);stroke-width:2;vector-effect:non-scaling-stroke}
</style>
</head>
<body>
<header><h1>Solar monitor</h1><p id="link" class="link">Connecting</p></header>
<main>
<section class="card"><h2>Panel power</h2><p class="val"><span id="w">--</span> <small>W</small></p></section>
<section class="grid">
<div class="card"><h2>Voltage</h2><p class="val"><span id="v">--</span> <small>V</small></p></div>
<div class="card"><h2>Current</h2><p class="val"><span id="i">--</span> <small>A</small></p></div>
<div class="card"><h2>Energy</h2><p class="val"><span id="e">--</span> <small>Wh</small></p></div>
</section>
<section class="card"><h2>Load</h2><p class="val" id="load">--</p><p class="note" id="why"></p></section>
</main>
<script>
const $=id=>document.getElementById(id);
const num=(v,d=1)=>v==null?'--':Number(v).toFixed(d);
const set=(id,v)=>{$(id).textContent=v};
function link(ok){$('link').textContent=ok?'Live from the device':'No answer from the device. Retrying.';$('link').className=ok?'link':'link bad'}
function poll(render,ms){const tick=async()=>{try{const r=await fetch('/api/state',{cache:'no-store'});if(!r.ok)throw 0;render(await r.json());link(true)}catch(e){link(false)}setTimeout(tick,ms||2000)};tick()}
async function send(url,form){let text='No answer from the device.',ok=false;try{const r=await fetch(url,{method:'POST',body:new URLSearchParams(form||{})});ok=r.ok;text=await r.text()}catch(e){}if($('msg')){$('msg').textContent=text;$('msg').className=ok?'note':'note bad'}return ok}
poll(s=>{set('w',num(s.watts));set('v',num(s.volts));set('i',num(s.amps,2));set('e',num(s.wattHours));set('load',s.connected?'Connected':'Disconnected');set('why',s.status)});
</script>
</body>
</html>
)HTML";
