import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';import {getAuth,setPersistence,inMemoryPersistence,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
const firebaseConfig = Object.freeze({
  apiKey: "AIzaSyAL69asMTVDMO5tU9jmdzTmDzdlWr07OnY",
  authDomain: "bssc-members-portal.firebaseapp.com",
  projectId: "bssc-members-portal",
  storageBucket: "bssc-members-portal.firebasestorage.app",
  messagingSenderId: "236359787541",
  appId: "1:236359787541:web:81aefac5490ff43988da1c"
});
const auth=getAuth(initializeApp(firebaseConfig));await setPersistence(auth,inMemoryPersistence);const form=document.querySelector('#check'),result=document.querySelector('#result');form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;result.textContent='Checking identity and roster…';try{const u=await signInWithEmailAndPassword(auth,form.email.value.trim(),form.password.value);form.password.value='';const token=await u.user.getIdToken(true);const r=await fetch('/api/check',{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'same-origin',redirect:'error'});const data=await r.json();result.textContent=data.verified?'PASS — Existing Firebase identity, verified member, official roster, and Spark authorization matched. '+(data.scanner?'Officer verification authorized.':'Officer verification not authorized.'):'NOT VERIFIED — No card was issued.';}catch{result.textContent='Unable to verify the connection. No card was issued.';}finally{form.password.value='';await signOut(auth).catch(()=>{});button.disabled=false;}};
