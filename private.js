'use strict';
window.shopwayPrivate=(()=>{
  if(location.hostname!=='www.shopway.ai')return null;
  const name='shopway:creator:v2';
  const unlock='/login.html?next='+encodeURIComponent(location.pathname+location.search);
  const post=async data=>{
    const body=JSON.stringify(data);
    if(body.length>4300000)throw Error('Fichier trop volumineux. Utilise une transcription ou réduis sa taille.');
    const res=await fetch('/api/private',{method:'POST',headers:{'Content-Type':'application/json','X-Shopway':'private'},body});
    if(res.status===401 && data.op!=='login')location.replace(unlock);
    const value=await res.json();
    if(!res.ok)throw Error(value.message||'Connexion impossible.');
    return value;
  };
  const logout=async()=>{await post({op:'logout'});location.replace('/login.html');};
  const lock=fn=>navigator.locks.request(name,fn);
  const request=(path,options={})=>lock(async()=>{
    const {cloud}=await session;
    const input={path:path.slice('/api/creator/'.length),method:options.method||'GET',cloud};
    if(!cloud)input.vault=localStorage.getItem(name);
    if(options.body instanceof FormData){
      const fields=Object.fromEntries(options.body);
      const file=fields.file;
      delete fields.file;
      if(file.size>3000000)throw Error('Fichier limité à 3 Mo en ligne. Utilise un lien ou une transcription.');
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=()=>reject(Error('Lecture du fichier impossible.'));
        reader.readAsDataURL(file);
      });
      input.upload={fields,data,name:file.name,type:file.type};
    }else input.body=options.body;
    const result=await post(input);
    if(result.vault)localStorage.setItem(name,result.vault);
    if(result.file)return new Blob([Uint8Array.from(atob(result.file),c=>c.charCodeAt(0))]);
    return result.data;
  });
  const session=document.querySelector('[data-auth-form]')?null:post({op:'session'});
  // A 401 can arrive before workspace.js loads. Its boot routine still awaits the original promise.
  session?.catch(() => {});
  function login(form){
    document.querySelectorAll('.top-mode,.provider-stack,.auth-divider,.mode-copy,.auth-options').forEach(el=>el.remove());
    document.querySelector('[data-auth-title]').textContent='Espace privé';
    document.querySelector('[data-auth-subtitle]').textContent='Connexion propriétaire';
    form.innerHTML='<label class="field"><input name="access" type="password" placeholder="Code d’accès privé" aria-label="Code d’accès privé" required autocomplete="current-password"></label><button class="auth-submit" type="submit">Ouvrir mon espace →</button><p class="auth-error" role="alert"></p><p class="auth-note">Accès réservé au propriétaire de Shopway.</p>';
    form.onsubmit=async e=>{
      e.preventDefault();
      const btn=form.querySelector('button');
      btn.disabled=true;
      try{
        await post({op:'login',code:form.elements.access.value.trim()});
        form.reset();
        const dest=new URL(new URLSearchParams(location.search).get('next')||'/workspace',location.origin);
        location.replace(dest.origin===location.origin && ['/workspace','/app','/workspace.html'].includes(dest.pathname)?dest.href:'/workspace');
      }catch(err){form.querySelector('[role=alert]').textContent=err.message;btn.disabled=false;}
    };
  }
  async function controls(){
    const {cloud}=await session;
    const bar=document.querySelector('.ac-side')?document.querySelector('[data-ac-privacy]'):document.querySelector('.ws-sidebar-foot')?.parentElement;
    if(!bar||bar.querySelector('.owner-controls'))return;
    const box=document.createElement('div');
    box.className='owner-controls';
    box.innerHTML=(cloud?'Stockage privé en ligne':'Sur ce navigateur · chiffré<div><button data-backup>Sauvegarder</button> · <button data-restore>Restaurer</button><input type="file" accept=".shopway" hidden></div>')+'<button data-exit>Se déconnecter</button><p role="alert"></p>';
    bar.append(box);
    box.querySelector('[data-exit]').onclick=logout;
    if(cloud)return;
    const backup=()=>{
      const archive=localStorage.getItem(name);
      if(!archive)return;
      const link=document.createElement('a');
      link.download='Shopway-'+new Date().toISOString().slice(0,10)+'.shopway';
      link.href=URL.createObjectURL(new Blob([archive]));link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),3000);
    };
    box.querySelector('[data-backup]').onclick=backup;
    const file=box.querySelector('input');
    box.querySelector('[data-restore]').onclick=()=>file.click();
    file.onchange=()=>lock(async()=>{
      try{
        const upload=file.files[0];
        if(!upload||!upload.size||upload.size>4000000)throw Error('Archive invalide.');
        const vault=await upload.text();
        if(!/^[a-zA-Z0-9+/]+=*$/.test(vault))throw Error('Archive invalide.');
        const result=await post({path:'state',method:'GET',vault,cloud:false});
        if(!confirm('Une copie sera téléchargée avant de remplacer les données de ce navigateur. Continuer ?'))return;
        backup();localStorage.setItem(name,result.vault||vault);location.reload();
      }catch(err){box.querySelector('p').textContent=err.message;}
    });
  }
  let active=session;
  async function studioToken(renew=false){
    if(renew)active=post({op:'session'});
    const token=(await active)?.studio;
    if(!renew&&(!token||Number(token.split('.')[0])<=Date.now()))return studioToken(true);
    if(!token)throw Error('Autorisation temporairement indisponible. Réessaie dans un instant.');
    return token;
  }
  return {login,session,controls,request,studioToken};
})();
