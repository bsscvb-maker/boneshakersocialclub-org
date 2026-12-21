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
})();
