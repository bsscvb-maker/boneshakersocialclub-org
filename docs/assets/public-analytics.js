/* Public BoneShakers .org page-view measurement. Never loaded in Members Only, admin, or standalone forms. */
(()=>{const hosts=new Set(['boneshakerssocialclub.org','www.boneshakerssocialclub.org']);if(location.protocol!=='https:'||!hosts.has(location.hostname))return;
 const publicPaths=new Set(['/',"/about.html","/bike-night.html","/bikes-for-tykes.html","/code-of-conduct.html","/contact.html","/events.html","/gallery.html","/history.html","/impact.html","/index.html","/join.html","/leadership.html","/marketplace.html","/ride-partners.html","/signature-rides.html","/sponsors.html","/volunteer.html","/about","/bike-night","/bikes-for-tykes","/code-of-conduct","/contact","/events","/gallery","/history","/impact","/index","/join","/leadership","/marketplace","/ride-partners","/signature-rides","/sponsors","/volunteer"]);
 const path=location.pathname.replace(/\/$/,'')||'/';if(!publicPaths.has(path))return;
 const id='G-JWZPHKYVMR',page=location.origin+path;let ref='';try{const u=new URL(document.referrer);ref=u.origin+(hosts.has(u.hostname)&&publicPaths.has(u.pathname)?u.pathname:'');}catch{}
 const layer=window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){layer.push(arguments)};const g=window.gtag;
 g('js',new Date());g('config',id,{send_page_view:false,page_location:page,page_referrer:ref,allow_google_signals:false,allow_ad_personalization_signals:false});
 g('event','page_view',{send_to:id,page_location:page,page_referrer:ref,page_title:document.title});
 const script=document.createElement('script');script.async=true;script.referrerPolicy='origin';script.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.append(script);
})();
