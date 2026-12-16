import {links} from "./policies";
const letter = await Bun.file(new URL("./airmail.svg", import.meta.url)).text();

export const setupPrompt =
  "Use https://postperch.xyz/llms.txt to get yourself an inbox.";

export const home = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Give your AI agent its own email inbox for signups and verification codes. Connect via MCP without sharing your personal mail."><link rel="canonical" href="https://postperch.xyz/">
<link rel="alternate" type="text/plain" href="/llms.txt" title="Agent setup"><title>PostPerch · Email inboxes for AI agents</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#211f19;font:17px/1.5 "DM Sans",system-ui,sans-serif;color-scheme:light;background:white}
.sky{background:white;position:relative;isolation:isolate}
header,.hero,.setup{max-width:1340px;margin:auto;padding:26px 5%;display:flex;align-items:center;justify-content:space-between}
nav,.brand,.actions{display:flex;align-items:center;gap:clamp(18px,3vw,48px)}
.brand{font-weight:800;font-size:25px;letter-spacing:-1.3px;gap:8px}
button,a{font:inherit;font-weight:650;font-size:15px;color:inherit;cursor:pointer;text-decoration:none}
a:hover{text-decoration:underline}button{border:none;background:#211f19;color:white;padding:13px 24px;border-radius:32px}
.primary{background:#ffda36;color:#211f19;padding:17px 26px;display:inline-flex;gap:12px;align-items:center}
button:hover{background:#423d31;color:white}button:disabled{opacity:.6}button:focus-visible,a:focus-visible{outline:3px solid #ad5200;outline-offset:4px}
.hero{padding:1% 0 8% 5%}.intro{width:48%;z-index:1}.art{width:54%;margin-left:-2%}.art svg{width:100%;height:auto;display:block}
h1{font-size:clamp(48px,6.15vw,84px);letter-spacing:-.063em;line-height:1.03;margin:0 0 32px;font-weight:800}
p{margin:16px 0 30px;max-width:44ch}.intro p{font-size:clamp(17px,1.45vw,21px)}
.note{font-size:14px;color:#565249;margin-top:18px;min-height:42px}
.setup{align-items:start;gap:6%;padding-block:60px 100px}h2{font-size:clamp(30px,3.3vw,44px);line-height:1.1;letter-spacing:-.05em;margin:0 0 20px}
details{width:52%;flex:none;background:#fff9df;padding:24px;border-radius:20px}summary{cursor:pointer;font-weight:750}textarea,input{font:inherit;color:inherit;border:1px solid #ddd;background:white;width:100%;border-radius:10px;padding:12px;margin:14px 0}textarea{height:91px;font-size:15px}
dialog{color:inherit;width:min(440px,92vw);border:0;border-radius:24px;padding:36px}dialog::backdrop{background:#211f1966}dialog button{width:100%}#close{width:auto;float:right;padding:3px 10px;margin:-20px -20px 10px 0;background:#eee;color:inherit}#login{clear:both}#google{margin-bottom:20px}#status{margin:12px 0 0;font-size:15px}
@media(max-width:800px){header{padding-block:18px}.brand{font-size:21px}nav a{display:none}.hero,.setup{display:block;padding:42px 6%}.intro,details{width:100%}h1{font-size:clamp(41px,10.5vw,70px);margin-bottom:20px}.art{width:min(100%,480px);margin:0 auto}.actions{gap:14px;flex-wrap:wrap}.actions>*{font-size:14px}.primary{padding:14px 15px;gap:8px}.note{min-height:0}.setup{padding-bottom:80px}details{margin-top:26px}.hero{padding-bottom:0}}
#pricing,#faq,footer{max-width:1340px;margin:auto;padding:58px 5%}
#setup{background:#fff9df;padding-block:56px}#preview{background:white;width:100%}#setup>div{flex:1;min-width:0}ol{padding-left:21px}ol li{padding:6px}
.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:24px}
article{padding:30px;border-radius:22px;background:#f7f6f2}article+article{background:#fff9df}
article h3{margin:0;font-size:24px}article b{font-size:46px;letter-spacing:-2px}
ul{padding-left:20px;line-height:1.85}article > a{display:inline-block;padding:12px 20px;border-radius:32px;background:#211f19;color:white;margin:6px 3px}
article+article > a:first-of-type{background:#ffda36;color:#211f19}
#faq details{width:100%;background:white;border-top:1px solid #e5e5df;border-radius:0;padding:21px 0;margin:0}#faq p{max-width:72ch}
footer{border-top:1px solid #eee;display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}
select{font:inherit;width:100%;padding:10px;background:white;border-radius:10px;margin:12px 0}#allow{justify-content:center}#deny{margin-top:12px}#client{overflow-wrap:anywhere}
@media(max-width:800px){nav a[href="#pricing"]{display:block}nav{gap:10px}header button{padding:10px 14px}}
</style></head><body><main>
<div class="sky"><header><div class="brand"><svg width="35" height="35" viewBox="0 0 100 100" aria-hidden="true"><path fill="#211f19" d="M7 4H62Q78 4 87 14L49 39ZM7 17L49 55L94 24Q104 68 62 68H36V96H7Z"/><path fill="#211f19" d="M7 96L36 68V96Z"/></svg>PostPerch</div>
<nav><a href="#faq">FAQ</a><a href="https://github.com/SammitBadodekar/postperch#agent-integrations">Docs</a><a href="#pricing">Pricing</a><a href="https://github.com/SammitBadodekar/postperch">GitHub</a><button id="signin">Sign in</button></nav></header>
<section class="hero"><div class="intro"><h1>Your agent can<br>sign itself up.</h1>
<p>Give it an inbox for sign-up codes and login links. It can verify accounts without asking you for a code or opening your personal email.</p>
<div class="actions"><button class="primary" id="copy"><svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="7" y="7" width="11" height="11" rx="2"/><path d="M4 13H3Q2 13 2 11V4Q2 2 4 2H11Q13 2 13 4V5"/></svg>Copy setup prompt</button><a id="view" href="#setup">View prompt ↓</a></div>
<div class="note" role="status" id="feedback">Paste into your AI chat. Sign-ups require browser and inbox access.</div></div>
<div class="art" aria-hidden="true">${letter}</div></section></div>
<section id="setup" class="setup"><div><h2>No more forwarding codes.</h2><p>Ask your agent to sign up for a service. It uses its own address, reads the one-time code and finishes the sign-up while you keep working.</p><a href="/llms.txt">Read the agent guide ↗</a></div>
<div><h2>After you paste the prompt</h2><ol><li>Open the sign-in link from your assistant.</li><li>Approve a new or existing inbox. No key to copy.</li><li>Check the address your agent reports, then give it a task.</li></ol><details id="preview"><summary>Setup prompt</summary><textarea readonly aria-label="PostPerch setup prompt" id="prompt">${setupPrompt}</textarea><button id="again" class="primary">Copy setup prompt</button><div role="status" id="result"></div></details></div></section>
<section id="pricing"><h2>Plans for your agents</h2><p>All inboxes in a workspace share the plan limits.</p><div class="plans">
<article><h3>Free</h3><b>$0</b> per month<p>No credit card required.</p><ul><li>3 inboxes</li><li>100 incoming emails per month</li><li>10 MB storage and 7 days of history</li><li>Receive only, one listener</li></ul><a href="/?start=free">Start free</a></article>
<article><h3>Pro</h3><b>$3</b> per month<p>Or $30 a year. Save $6. Auto-renews until cancelled. <a href="/refund">7-day first-purchase refund</a>.</p><ul><li>25 inboxes and 250 MB storage</li><li>2,500 incoming emails per month</li><li>100 outgoing recipients per month, 20 per day</li><li>5 webhooks and 1 receive-only subdomain</li></ul><a href="/?start=month">Pay monthly</a><a href="/?start=year">Pay yearly</a></article></div></section>
<section id="faq"><h2>Frequently asked questions</h2>
<details open><summary>Can my agent sign up for services on its own?</summary><p>After you connect PostPerch, an agent with browser and mail tools can use its own address and read verification codes for sign-ups you authorize.</p></details>
<details><summary>Can it read my personal email?</summary><p>No. The connection only gives read access to the PostPerch inbox you approve. Signing in with Google doesn’t grant access to Gmail.</p></details>
<details><summary>Will this work in any AI chat?</summary><p>Automatic connection requires a remote MCP client with OAuth support. If your assistant can’t add tools, add https://postperch.xyz/mcp in its connector settings. A text-only chat can guide you through setup.</p></details>
<details><summary>Do I need Pro to receive codes?</summary><p>No. Free inboxes can receive verification emails. Some services restrict which email domains they accept.</p></details>
<details><summary>What if a site requires a human check?</summary><p>You’ll need to complete identity checks and CAPTCHAs yourself.</p></details>
<details><summary>Can I send replies or use my own domain?</summary><p>Pro supports sending from PostPerch addresses through the dashboard or an API key. Custom subdomains receive mail only. The automatic agent connection is read-only.</p></details></section>
<footer><strong>PostPerch</strong><a href="/llms.txt">MCP setup</a><a href="https://github.com/SammitBadodekar/postperch">API docs and GitHub</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a>${links}</footer>
<dialog id="auth" aria-labelledby="title"><button id="close" aria-label="Close">×</button>
<section id="login"><h2 id="title">Sign in to PostPerch</h2>
<button id="google">Continue with Google</button><hr>
<form><label for="email">Email address</label><input id="email" autocomplete="email" type="email" required placeholder="you@example.com"><button type="submit">Email me a sign-in link</button></form><p style="font-size:14px">By continuing, you agree to the <a href="/terms">Terms</a> and <a href="/acceptable-use">Acceptable Use Policy</a>. Read our <a href="/privacy">Privacy Policy</a>.</p></section>
<section id="consent" hidden><h2>Connect your agent</h2><p id="client"></p><p>Allow this client to read messages, login codes and attachments in one inbox until revoked. Only approve a connection you started.</p><label for="box">Inbox</label><select id="box"><option value="">Create a new inbox</option></select><label id="newbox">Mailbox name<input id="address" required minlength="3" maxlength="63"></label><button class="primary" id="allow">Allow read access</button><button id="deny">Cancel</button></section><p id="status" role="status"></p></dialog></main>
<script type="module">
const params=new URLSearchParams(location.search);
const connecting=location.pathname.startsWith('/connect/');
const plan=params.get('start');
const target=['month','year'].includes(plan)?'/app?plan='+plan:'/app';
const callbackURL=connecting?location.pathname+location.search:target;
const el = id => document.getElementById(id);
async function post(path, body) {
  const res = await fetch('/api/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!res.ok) throw Error();
  return res.json();
}
async function run(action){
  el('login').querySelectorAll('button').forEach(b=>b.disabled=true);
  el('status').textContent='';
  try{await action()}catch{el('status').textContent='That request failed. Please try again in a moment.'}
  finally{el('login').querySelectorAll('button').forEach(b=>b.disabled=false)}
}
el('google').onclick=()=>run(async()=>location.assign((await post('sign-in/social',{provider:'google',callbackURL})).url));
document.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  run(async()=>{await post('sign-in/magic-link',{email:el('email').value,callbackURL});el('status').textContent='Check your email. Your sign-in link expires in 10 minutes.'});
};

el('signin').onclick=()=>el('auth').showModal();
el('close').onclick=()=>el('auth').close();
el('view').onclick=()=>{el('preview').open=true};
async function copyPrompt(event){
  const output=event.currentTarget.id==='again'?el('result'):el('feedback');
  const field=el('prompt');
  el('result').textContent='';
  try {
    await navigator.clipboard.writeText(field.value);
    output.textContent='Copied! Paste the prompt into your AI chat.';
  } catch {
    el('preview').open=true;
    field.focus();
    field.select();
    el('result').textContent='Use your device’s Copy command on the selected prompt.';
    field.scrollIntoView({block:'center'});
  }
}
el('copy').onclick=el('again').onclick=copyPrompt;
async function init(){
 const session=await (await fetch('/api/auth/get-session')).json();
 if(!connecting){
  if(session?.user){el('signin').textContent='Dashboard';el('signin').onclick=()=>location.assign('/app');if(plan)location.replace(target)}
  else if(plan)el('auth').showModal();
  return;
 }
 el('auth').showModal();
 el('auth').addEventListener('close',()=>location.replace('/'));
 if(!session?.user)return;
 if(location.pathname==='/connect/login'){
  const q=new URLSearchParams();
  for(const k of ['client_id','redirect_uri','resource','scope','state','response_type','code_challenge','code_challenge_method','nonce'])for(const v of params.getAll(k))q.append(k,v);
  return location.replace('/api/auth/oauth2/authorize?'+q);
 }
 el('login').hidden=true;
 const redirect=new URL(params.get('redirect_uri'));
 el('client').textContent='Signed in as '+session.user.email+'. Return address: '+redirect.origin;
 const boxes=await (await fetch('/v1/inboxes')).json();
 for(const box of boxes)el('box').add(new Option(box.address,box.id));
 el('address').value='agent-'+crypto.randomUUID().slice(0,10);
 el('address').insertAdjacentText('afterend','@mail.postperch.xyz');
 el('box').onchange=()=>el('newbox').hidden=!!el('box').value;
 el('consent').hidden=false;
 el('auth').setAttribute('aria-label','Connect your agent');
 el('auth').removeAttribute('aria-labelledby');
 async function decide(accept){
  el('allow').disabled=el('deny').disabled=true;
  try{
   const response=await fetch('/connect/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accept,query:location.search.slice(1),inbox:el('box').value,name:el('address').value})});
   const data=await response.json();
   if(!response.ok||!data.url)throw Error(data.error||'Restart the connection.');
   location.assign(data.url);
  }catch(e){el('status').textContent=e.message;el('allow').disabled=el('deny').disabled=false}
 }
 el('allow').onclick=()=>decide(true);
 el('deny').onclick=()=>decide(false);
}
init().catch(()=>{if(connecting)el('status').textContent='Connection unavailable. Restart setup in your assistant.'});
</script></body></html>`;
