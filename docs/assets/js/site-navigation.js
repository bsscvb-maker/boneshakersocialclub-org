(()=>{
  const nav=document.getElementById('bssc-migration-nav');if(!nav)return;
  const toggle=nav.querySelector('.mn-toggle'),links=nav.querySelector('.mn-links');
  if(!toggle||!links)return;
  const menus=[...links.querySelectorAll('details')];
  const closeMenus=except=>menus.forEach(menu=>{if(menu!==except)menu.open=false});
  const set=open=>{
    nav.classList.toggle('menu-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close menu':'Open menu');
    if(!open)closeMenus();
  };
  toggle.addEventListener('click',()=>set(toggle.getAttribute('aria-expanded')!=='true'));
  menus.forEach(menu=>menu.addEventListener('toggle',()=>{if(menu.open)closeMenus(menu)}));
  document.addEventListener('click',e=>{if(!nav.contains(e.target))closeMenus()});
  nav.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    const menu=menus.find(item=>item.open);
    if(menu){e.preventDefault();menu.open=false;menu.querySelector('summary').focus()}
    else if(nav.classList.contains('menu-open')){e.preventDefault();set(false);toggle.focus()}
  });
  const mobile=window.matchMedia('(max-width: 1180px)');
  const onResize=()=>set(false);
  if(mobile.addEventListener)mobile.addEventListener('change',onResize);
  else if(mobile.addListener)mobile.addListener(onResize);
  set(false);nav.classList.add('nav-ready');
  // Use the actual tab's history, not a separate synthetic list of public links.
  const toolbar=document.createElement('div');toolbar.className='mn-browser-nav';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Page navigation');
  toolbar.innerHTML='<button type="button" data-history="back"><span aria-hidden="true">←</span> Back</button><button type="button" data-history="forward">Forward <span aria-hidden="true">→</span></button><button type="button" data-history="refresh"><span aria-hidden="true">↻</span> Refresh</button><button type="button" data-history="home"><span aria-hidden="true">⌂</span> Home</button>';
  nav.append(toolbar);document.documentElement.classList.add('bssc-page-controls');
  const updateHistory=()=>{
    const n=window.navigation;
    toolbar.querySelector('[data-history="back"]').disabled=n&&typeof n.canGoBack==='boolean'?!n.canGoBack:history.length<=1;
    toolbar.querySelector('[data-history="forward"]').disabled=n&&typeof n.canGoForward==='boolean'?!n.canGoForward:history.length<=1;
    const home=nav.querySelector('.mn-brand');toolbar.querySelector('[data-history="home"]').disabled=!!home&&new URL(home.href).pathname===location.pathname;
  };
  toolbar.addEventListener('click',e=>{
    const b=e.target.closest('button[data-history]');if(!b||b.disabled)return;
    switch(b.dataset.history){
      case 'back':history.back();break;
      case 'forward':history.forward();break;
      case 'refresh':location.reload();break;
      case 'home':nav.querySelector('.mn-brand')?.click();break;
    }
  });
  window.addEventListener('pageshow',updateHistory);window.addEventListener('popstate',updateHistory);
  window.navigation?.addEventListener('currententrychange',updateHistory);
  updateHistory();
})();
