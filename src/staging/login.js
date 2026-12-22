// Public bootstrap only. The actual application and assets require tester auth.
const status=document.getElementById('status');
document.getElementById('retry').onclick=()=>location.reload();
async function request(path,body){
 const r=await fetch('/v1'+path,{credentials:'same-origin',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const v=await r.json();if(!r.ok)throw Error(v.error||'Sign-in could not be completed.');return v;
}
async function begin(){try{
 if(!window.google?.accounts?.id)throw Error('Google sign-in did not load. Check your connection and restart sign-in.');
 const c=await request('/auth/google/config');const {nonce}=await request('/auth/google/nonce',{});
 google.accounts.id.initialize({client_id:c.clientId,nonce,callback:async result=>{try{status.textContent='Checking your staging access…';await request('/auth/google',{credential:result.credential,nonce});location.reload();}catch(e){status.textContent=e.message;}}});
 google.accounts.id.renderButton(document.getElementById('google-button'),{theme:'outline',size:'large',text:'continue_with',width:Math.min(360,innerWidth-100)});
 status.textContent='Only designated tester accounts can continue.';
}catch(e){status.textContent=e.message;}}
window.addEventListener('load',begin,{once:true});
