export const home = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · PostPerch</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f6f6ef;color:#17342b;font:16px system-ui;display:grid;place-items:center;min-height:100svh}
main{width:min(370px,88vw);padding:36px 0}header{font-weight:750;letter-spacing:-.6px;font-size:21px;margin-bottom:48px}header span{background:#d1ee85;padding:6px 9px;border-radius:9px;margin-right:8px}
h1{font-size:32px;letter-spacing:-1.3px;margin:0 0 24px}input,button{font:inherit;width:100%;padding:14px;border-radius:10px;border:1px solid #c5cfc7;background:white;color:inherit;margin:8px 0}button{font-weight:600;cursor:pointer}button:hover{border-color:#17342b}button:disabled{opacity:.55}button[type=submit],#out{background:#17342b;color:white}p,label{font-size:14px}hr{border:0;border-top:1px solid #d4dad2;margin:21px 0}#status{min-height:42px;line-height:1.6}
</style></head><body><main>
<header><span>✉</span>PostPerch</header>
<section id="login" hidden><h1>Sign in to PostPerch</h1>
<button id="google">Continue with Google</button><hr>
<form><label for="email">Email address</label><input id="email" autocomplete="email" type="email" required placeholder="you@example.com"><button type="submit">Email me a sign-in link</button></form></section>
<section id="account" hidden><h1>You're signed in</h1><p id="address"></p><button id="out">Sign out</button></section>
<p id="status" role="status"></p></main>
<script type="module">
const el = id => document.getElementById(id);
async function post(path, body) {
  const res = await fetch('/api/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!res.ok) throw Error();
  return res.json();
}
async function run(action){
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  el('status').textContent='';
  try{await action()}catch{el('status').textContent='That request failed. Please try again in a moment.'}
  finally{document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
el('google').onclick=()=>run(async()=>location.assign((await post('sign-in/social',{provider:'google',callbackURL:'/'})).url));
document.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  run(async()=>{await post('sign-in/magic-link',{email:el('email').value,callbackURL:'/'});el('status').textContent='Check your email. Your sign-in link expires in 10 minutes.'});
};
el('out').onclick=()=>run(async()=>{await post('sign-out',{});location.reload()});
run(async()=>{
  const session=await (await fetch('/api/auth/get-session')).json();
  if(session?.user){el('account').hidden=false;el('address').textContent=session.user.email}
  else el('login').hidden=false;
});
</script></body></html>`;
