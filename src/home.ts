export const setupPrompt =
  "Set up your inbox using https://postperch.xyz/llms.txt and open signup for me.";

export const home = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Give your AI agent its own email inbox for signups and verification codes. Connect via MCP without sharing your personal mail."><link rel="canonical" href="https://postperch.xyz/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PostPerch">
<meta property="og:url" content="https://postperch.xyz/">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:title" content="PostPerch · An inbox for your AI agent">
<meta name="twitter:title" content="PostPerch · An inbox for your AI agent">
<meta property="og:description" content="Let your agent sign up for services, read verification codes and follow login links while keeping your personal inbox private.">
<meta name="twitter:description" content="Let your agent sign up for services, read verification codes and follow login links while keeping your personal inbox private.">
<meta property="og:image" content="https://postperch.xyz/assets/postperch.png">
<meta name="twitter:image" content="https://postperch.xyz/assets/postperch.png">
<meta property="og:image:alt" content="PostPerch pixel art of a yellow mailbox delivering an envelope. An inbox for your AI agent.">
<meta name="twitter:image:alt" content="PostPerch pixel art of a yellow mailbox delivering an envelope. An inbox for your AI agent.">
<link rel="alternate" type="text/plain" href="/llms.txt" title="Agent setup"><title>PostPerch · Email inboxes for AI agents</title>
<link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/terminal.css">
<style>
main,footer{width:min(1108px,90%);margin:auto}
header,nav,.hero,.prompt,.demo{display:flex;align-items:center;justify-content:space-between;gap:24px}
header{height:97px;border-bottom:1px solid}
nav{gap:clamp(24px,4vw,60px)}
nav a,footer a{text-decoration:none}
nav a:hover,footer a:hover{text-decoration:underline}
#signin,#close{background:none;border:none;padding:8px 0;font-weight:400}
#signin:before{content:"[ "}#signin:after{content:" ]"}
#signin:hover{background:var(--yellow)}
.hero{padding:54px 0 42px}
.hero img{width:38%;max-width:416px}
h1{font-size:clamp(50px,6vw,79px)}
.hero p,.demo p{color:var(--muted);max-width:47ch;font-size:clamp(16px,1.5vw,19px);margin:28px 0 0}
#setup{scroll-margin:30px;font-size:16px}
#clients{display:flex;flex-wrap:wrap;gap:5px;margin-top:12px}
#clients button{background:transparent;border-color:transparent;padding:6px 11px;font-size:14px;font-weight:400}
#clients button:hover{background:var(--soft)}
#clients button[aria-pressed=true]{background:var(--ink);color:white}
#install{white-space:nowrap}
.prompt{border:1px solid;border-radius:6px;padding:10px 10px 10px 23px;background:white;margin:14px 0 15px;gap:18px;font-size:18px}
.prompt:before{content:">";font-weight:bold}
#prompt{flex:1;overflow-wrap:anywhere;user-select:all}
#copy{padding:15px 32px;font-size:16px}
#feedback{font-size:14px;color:var(--muted)}
.demo,#pricing,#faq,footer{border-top:1px solid;padding:38px 0 62px;margin-top:16px}
.demo{align-items:start;margin-top:72px}
.demo p{max-width:31ch;font-size:17px}
.log{background:var(--soft);width:52%;border-radius:5px;flex-shrink:0}
.log div{display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:12px 18px}
.log samp{display:block;font:16px/1.8 Plex,monospace;padding:12px 18px 18px}
.log span{margin-left:1em;color:var(--muted)}
mark{margin-left:1em;background:var(--yellow);padding:1px 4px}
table{width:100%;border-collapse:collapse;margin:34px 0 20px;text-align:left;table-layout:fixed}
th,td{padding:12px 0 12px 8px;vertical-align:top}
th:first-child,td:first-child{width:43%;color:var(--muted);padding-left:0}
tbody tr,details{border-top:1px solid var(--line)}
th b{display:inline-block;margin-top:10px;font:600 42px Inter;letter-spacing:-2px}
th a{display:inline-block;margin:6px 0;font-weight:400}


small{color:var(--muted);font-size:14px}
#faq h2{margin-bottom:36px}
summary{list-style:none;font:500 19px/1.35 Inter,sans-serif;letter-spacing:-.02em;cursor:pointer;padding:18px 0;display:flex;justify-content:space-between;gap:16px}
summary::-webkit-details-marker{display:none}
summary:after{content:"+"}details[open] summary:after{content:"−"}
details p{max-width:74ch;color:var(--muted);margin:0 0 20px}
footer{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;align-items:start;gap:32px;font-size:14px}
footer .brand{font-size:21px;gap:8px;justify-self:start}
footer .brand img{width:32px;height:32px}
footer div{display:grid;justify-items:start;gap:9px}
footer strong{margin-bottom:5px}
footer div a{color:var(--muted)}
footer div a:hover{color:var(--ink)}
@media(max-width:900px){footer{grid-template-columns:1.4fr repeat(3,1fr);gap:20px}}
@media(max-width:700px){footer{grid-template-columns:repeat(3,1fr);gap:28px 14px}footer .brand{grid-column:1/-1}}
@media(max-width:480px){footer{grid-template-columns:0.8fr 1fr 1.24fr;column-gap:9px;font-size:clamp(12px,3.4vw,14px)}footer div{gap:0}footer div a{padding:7px 0}}
dialog button{width:100%}
#close{width:auto;float:right;font-size:22px;line-height:1}
#status,#client{overflow-wrap:anywhere}
#deny{margin-top:10px}
@media(max-width:800px){
header{height:73px}nav a{display:none}
.hero{flex-direction:column-reverse;align-items:start;padding:18px 0 28px;gap:12px}
.hero img{width:min(260px,78%);align-self:center}
h1{font-size:clamp(38px,11vw,58px)}h2{font-size:30px}
.hero p,.demo p{font-size:15px;margin-top:18px}
.prompt{display:grid;grid-template-columns:auto 1fr;align-items:start;gap:10px;padding:12px;font-size:14px}
#copy,#install{grid-column:1/-1;padding:11px}
#clients button{padding:6px 8px;font-size:13px}
#setup,#feedback,small{font-size:13px}
.demo{display:block;margin-top:48px}.demo p{max-width:44ch}
.log{margin-top:22px;width:100%}.log samp{font-size:14px;padding:12px}
.demo,#pricing,#faq,footer{padding:30px 0 40px}
table{font-size:13px;margin:20px 0}th b{font-size:28px}th:first-child,td:first-child{width:39%}

summary{font-size:16px}
}
.choices{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0 0 24px}.choices a:first-child{color:white;background:var(--ink)}@media(min-width:801px){.choices{margin-left:43%;gap:0}.choices a{width:min(194px,95%);margin-left:8px}}
</style><script defer src="/assets/signals.js"></script></head><body><main>
<header><a class="brand" href="/"><img src="/assets/postbot.svg" alt="">PostPerch</a>
<nav><a href="#setup">Setup</a><a href="#pricing">Plans</a><a href="#faq">FAQ</a><a href="https://github.com/SammitBadodekar/postperch#agent-integrations">Docs ↗</a><button id="signin">Sign in</button></nav></header>
<section class="hero"><div><h1>An inbox for<br>your AI agent.</h1><p>Your agent can sign up, read verification codes and open login links without ever touching your personal email.</p></div><img src="/assets/mailbox.svg" width="416" height="320" style="height:auto" alt=""></section>
<section id="setup"><strong>Connect your agent via MCP</strong>
<div id="clients" role="group" aria-label="Setup method">
<button aria-pressed="true">AI prompt</button><button aria-pressed="false">Codex</button><button aria-pressed="false">Claude Code</button><button aria-pressed="false">Cursor</button><button aria-pressed="false">VS Code</button><button aria-pressed="false">Gemini CLI</button><button aria-pressed="false">Other</button>
</div>
<div class="prompt"><span id="prompt">${setupPrompt}</span><a hidden id="install" class="button"></a><button id="copy" class="primary">Copy prompt</button></div>
<div id="feedback"><span role="status" id="result">Paste this into an assistant that supports MCP and OAuth</span> / <a href="/llms.txt">Agent guide ↗</a> / <a href="/?start=agent">Set up in browser</a></div></section>
<section class="demo"><div><h2>A signup, start to finish.</h2><p>Approve one inbox once. Your agent handles the next verification email on its own.</p></div>
<div class="log"><div>~/postperch <span>example.log</span></div><samp><b>$ list_inboxes</b><br><span>nova@mail.postperch.xyz</span><br><b>$ wait</b><br><span>1 new message · Verify your email</span><br><b>$ read_message</b><br><mark>✓ Code received. Email verified.</mark></samp></div></section>
<section id="pricing"><h2>Plans</h2><table><thead><tr><th scope="col"></th><th scope="col">Free<br><b>$0</b></th><th scope="col">Pro<br><b>$3</b>/mo<br><a href="/?start=year">or $30/year</a></th></tr></thead>
<tbody>${[["Inboxes","3","25"],["Mail received per month","100","2,500"],["Storage","10 MB","250 MB"],["History","7 days","While Pro"],["Sending per month","—","100 (20/day)"],["Webhooks","—","5"],["Receive-only subdomain","—","1"]].map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table>
<div class="choices"><a class="button" href="/?start=free">Start free</a><a class="button primary" href="/?start=month">Choose Pro</a></div>
<small>Pro renews until cancelled. <a href="/refund">Seven-day refund on first purchase.</a></small></section>

<section id="faq"><h2>Questions</h2>
<details><summary>Can my agent sign up for services on its own?</summary><p>After you connect PostPerch, an agent with browser and mail tools can use its own address and read verification codes for sign-ups you authorize.</p></details>
<details open><summary>Can it read my personal email?</summary><p>No. The connection only gives read access to the PostPerch inbox you approve. Signing in with Google doesn’t grant access to Gmail.</p></details>
<details><summary>Will this work in any AI chat?</summary><p>Automatic connection requires a remote MCP client with OAuth support. If your chat can’t add tools, <a href="/?start=agent">create an inbox in your browser</a>. Your assistant needs access to that browser or a connection to https://postperch.xyz/mcp to read mail.</p></details>
<details><summary>Do I need Pro to receive codes?</summary><p>No. Free inboxes can receive verification emails. Some services restrict which email domains they accept.</p></details>
<details><summary>What if a site requires a human check?</summary><p>You’ll need to complete identity checks and CAPTCHAs yourself.</p></details>
<details><summary>Can I send replies or use my own domain?</summary><p>Pro supports sending from PostPerch addresses through the dashboard or an API key. Custom subdomains receive mail only. The automatic agent connection is read-only.</p></details></section>
</main>
<footer>
  <a class="brand" href="/"><img src="/assets/postbot.svg" alt="">PostPerch</a>
  <div><strong>Product</strong>
    <a href="#pricing">Plans</a>
    <a href="#faq">FAQ</a>
    <a href="/contact">Contact</a>
  </div>
  <div><strong>Resources</strong>
    <a href="/llms.txt">MCP setup</a>
    <a href="https://github.com/SammitBadodekar/postperch#agent-integrations">API docs ↗</a>
    <a href="https://github.com/SammitBadodekar/postperch">GitHub ↗</a>
    <a href="/security">Security</a>
  </div>
  <div><strong>Legal</strong>
    <a href="/terms">Terms</a>
    <a href="/privacy">Privacy</a>
    <a href="/refund">Refunds</a>
    <a href="/acceptable-use">Acceptable use</a>
  </div>
</footer>
<dialog id="auth" aria-labelledby="title"><button id="close" aria-label="Close">×</button>
<section id="login"><h2 id="title">Sign in to PostPerch</h2>
<button id="google">Continue with Google</button><hr>
<form><label for="email">Email address</label><input id="email" autocomplete="email" type="email" required placeholder="you@example.com"><button type="submit">Email me a sign-in link</button></form><p style="font-size:14px">By continuing, you agree to the <a href="/terms">Terms</a> and <a href="/acceptable-use">Acceptable Use Policy</a>. Read our <a href="/privacy">Privacy Policy</a>.</p></section>
<section id="consent" hidden><h2>Connect your agent</h2><p id="client"></p><p>Allow this client to read messages, login codes and attachments in one inbox until revoked. Only approve a connection you started.</p><label for="box">Inbox</label><select id="box"><option value="">Create a new inbox</option></select><label id="newbox">Mailbox name<input id="address" required minlength="3" maxlength="63"></label><button class="primary" id="allow">Allow read access</button><button id="deny">Cancel</button></section><p id="status" role="status"></p></dialog>
<script type="module">
const params=new URLSearchParams(location.search);
const connecting=location.pathname.startsWith('/connect/');
const plan=params.get('start');
const target=plan==='agent'?'/app?setup=agent':['month','year'].includes(plan)?'/app?plan='+plan:'/app';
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
  run(async()=>{await post('sign-in/magic-link',{email:el('email').value,callbackURL});window.postperchSignal?.('magic_link_requested');el('status').textContent='Check your email. Your sign-in link expires in 10 minutes.'});
};

el('signin').onclick=()=>el('auth').showModal();
el('close').onclick=()=>el('auth').close();

const endpoint='https://postperch.xyz/mcp';
const methods={
  'AI prompt':{value:el('prompt').textContent,hint:el('result').textContent},
  'Codex':{command:'codex mcp add postperch --url ',hint:'Run in your terminal and approve one inbox in the browser. If needed, run codex mcp login postperch.'},
  'Claude Code':{command:'claude mcp add --transport http --scope user postperch ',hint:'Run in your terminal for all projects. In Claude Code, open /mcp and authenticate PostPerch.'},
  'Gemini CLI':{command:'gemini mcp add --transport http --scope user postperch ',hint:'Run in your terminal for all projects. In Gemini CLI, run /mcp auth postperch.'},
  'Cursor':{link:'cursor://anysphere.cursor-deeplink/mcp/install?name=postperch&config='+encodeURIComponent(btoa(JSON.stringify({url:endpoint}))),hint:'Review the server in Cursor, install it and connect to approve an inbox.'},
  'VS Code':{link:'vscode:mcp/install?'+encodeURIComponent(JSON.stringify({name:'postperch',type:'http',url:endpoint})),hint:'Review and install the server in VS Code. Start it and approve one inbox in the browser.'},
  'Other':{hint:'Add this URL as a remote Streamable HTTP server with OAuth. Sign in and approve one inbox.'}
};
const buttons=el('clients').querySelectorAll('button');
const field=el('prompt'),output=el('result'),install=el('install');
for(const button of buttons)button.onclick=()=>{
  const name=button.textContent;
  const method=methods[name];
  for(const item of buttons)item.setAttribute('aria-pressed',String(item===button));
  field.textContent=method.value || (method.command || '')+endpoint;
  install.hidden=!method.link;
  if(method.link){
    install.href=method.link;
    install.textContent='Add to '+name+' ↗';
  }else install.removeAttribute('href');
  el('copy').textContent=method.value?'Copy prompt':method.command?'Copy command':'Copy URL';
  el('copy').classList.toggle('primary',!method.link);
  install.classList.toggle('primary',!!method.link);
  output.textContent=method.hint;
};
el('copy').onclick=async()=>{
  const selected=el('clients').querySelector('[aria-pressed=true]');
  const method=methods[selected.textContent];
  try {
    await navigator.clipboard.writeText(field.textContent);
    if(method.value)window.postperchSignal?.('setup_prompt_copied');
    if(selected.getAttribute('aria-pressed')==='true')output.textContent='Copied! '+method.hint;
  } catch {
    if(selected.getAttribute('aria-pressed')!=='true')return;
    const range=document.createRange();range.selectNodeContents(field);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    output.textContent='Use your device’s Copy command on the selection.';
    field.scrollIntoView({block:'center'});
  }
};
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
 el('consent').hidden=false;window.postperchSignal?.('consent_viewed');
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
