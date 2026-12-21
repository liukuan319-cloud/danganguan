/* 党案馆 · 全站软着陆动效脚本
   1) 站内链接点击先轻淡出 150ms 再跳转；2) 统一 toast 工具；3) 返回缓存页时复位离场态。 */
(function(){
  if(window.__dzMotionLoaded) return;
  window.__dzMotionLoaded = true;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function root(){ return document.documentElement; }

  window.addEventListener('pageshow', function(){
    if(root()) root().classList.remove('leaving');
  });

  if(!reduce){
    document.addEventListener('click', function(e){
      if(e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if(!a) return;
      if(a.hasAttribute('download')) return;
      if(a.target && a.target !== '_self') return;
      var href = a.getAttribute('href') || '';
      if(!href || href.charAt(0) === '#' || /^(javascript:|mailto:|tel:)/i.test(href)) return;
      var url;
      try { url = new URL(a.href, location.href); } catch(err){ return; }
      if(url.origin !== location.origin) return;
      if(url.pathname.indexOf('/api/') === 0) return;
      if(url.pathname === location.pathname && url.search === location.search){ return; }
      if(root().classList.contains('leaving')) { e.preventDefault(); return; }
      e.preventDefault();
      var dest = url.href;
      root().classList.add('leaving');
      setTimeout(function(){ location.href = dest; }, 150);
    }, true);
  }

  /* 全局轻提示：页面没有 .toast 时按需创建 */
  window.dzToast = function(msg, ms){
    if(!msg) return;
    var t = document.querySelector('.toast');
    if(!t){
      t = document.createElement('div');
      t.className = 'toast';
      t.id = 'toast';
      t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._dzTm);
    t._dzTm = setTimeout(function(){ t.classList.remove('show'); }, ms || 2200);
  };

  /* 真实登录态：读取 /api/auth/me，回填侧栏与右上角用户信息，并广播 dz:auth 事件 */
  function applyUser(u){
    if(!u) return;
    window.__dzUser = u;
    var initial = (u.name || '党').slice(0, 1);
    document.querySelectorAll('.user .uav').forEach(function(el){ el.textContent = initial; });
    document.querySelectorAll('.user .uname b').forEach(function(el){ el.textContent = u.name || ''; });
    document.querySelectorAll('.user .uname small').forEach(function(el){ el.textContent = u.dept || ('党务部 · ' + u.role_label); });
    document.querySelectorAll('.mav span').forEach(function(el){ el.textContent = initial; });
    document.querySelectorAll('.user .uav, .user .uname').forEach(function(el){ el.title = (u.name || '') + ' · ' + (u.role_label || ''); });
    document.dispatchEvent(new CustomEvent('dz:auth', { detail: u }));
  }
  window.dzAuth = fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(j){
      if(j && j.ok && j.data){ applyUser(j.data); return j.data; }
      return null;
    })
    .catch(function(){ return null; });

  function logoutAndGo(){
    var done = function(){
      if(reduce){ location.href = 'login.html'; return; }
      if(root()) root().classList.add('leaving');
      setTimeout(function(){ location.href = 'login.html'; }, 120);
    };
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      .then(function(){ done(); })
      .catch(function(){ done(); });
  }

  /* 各页右上角头像 / 侧栏退出图标：统一退出真实会话后回登录页 */
  document.querySelectorAll('.mav').forEach(function(el){
    var isLink = !!el.closest('a');
    if(isLink){
      var a = el.closest('a');
      a.setAttribute('href', 'login.html');
      a.setAttribute('title', '切换账号');
      a.addEventListener('click', function(e){ e.preventDefault(); logoutAndGo(); });
      return;
    }
    el.style.cursor = 'pointer';
    el.title = '切换账号';
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', '切换账号');
    el.addEventListener('click', logoutAndGo);
    el.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); logoutAndGo(); } });
  });
  document.querySelectorAll('.user svg').forEach(function(svg){
    svg.onclick = null;
    svg.removeAttribute('onclick');
    svg.style.cursor = 'pointer';
    svg.setAttribute('role', 'button');
    svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', '退出登录');
    svg.addEventListener('click', logoutAndGo);
    svg.addEventListener('keydown', function(e){ if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); logoutAndGo(); } });
  });

  /* 侧栏搜索框：把各页原本只能看的 .search 占位块升级为可输入的模块快筛 */
  document.querySelectorAll('.search').forEach(function(box){
    if(box.querySelector('input')) return;
    var nav = box.parentElement ? box.parentElement.querySelector('.nav') : null;
    var links = nav ? Array.prototype.slice.call(nav.querySelectorAll('a')) : [];
    var label = (box.textContent || '').trim() || '搜索模块…';
    var svg = box.querySelector('svg');
    var inp = document.createElement('input');
    inp.type = 'search'; inp.placeholder = label; inp.autocomplete = 'off';
    inp.setAttribute('aria-label', label);
    box.textContent = '';
    if(svg) box.appendChild(svg);
    box.appendChild(inp);
    box.classList.add('dz-search-ready');
    var matched = [];
    function apply(){
      var q = inp.value.trim().toLowerCase().replace(/\s+/g, '');
      matched = [];
      if(!q){ links.forEach(function(a){ a.classList.remove('search-hide'); }); return; }
      links.forEach(function(a){
        if(a.textContent.replace(/\s+/g, '').toLowerCase().indexOf(q) > -1) matched.push(a);
      });
      if(!matched.length){ links.forEach(function(a){ a.classList.remove('search-hide'); }); return; }
      links.forEach(function(a){ a.classList.toggle('search-hide', matched.indexOf(a) === -1); });
    }
    inp.addEventListener('input', apply);
    inp.addEventListener('keydown', function(e){
      if(e.key === 'Escape'){ inp.value = ''; apply(); inp.blur(); }
      else if(e.key === 'Enter'){
        e.preventDefault();
        if(matched.length){ matched[0].click(); }
        else if(inp.value.trim()){ window.dzToast('没有找到与「' + inp.value.trim() + '」相关的模块，试试“材料、通知、名册”'); }
      }
    });
  });

  /* 侧栏角标统一口径：所有内页只发一次请求，数字与真实台账一致；为 0 的角标自动收起 */
  function setNavBadge(href, n){
    var a = document.querySelector('.nav a[href="' + href + '"]');
    if(!a) return;
    var bd = a.querySelector('.bdg');
    if(n === null || n === undefined || isNaN(Number(n))) return;
    n = Number(n);
    if(n <= 0){ if(bd) bd.hidden = true; return; }
    if(!bd){ bd = document.createElement('span'); bd.className = 'bdg'; a.appendChild(bd); }
    bd.textContent = String(n);
    bd.hidden = false;
  }
  if(window.dzAuth){
    window.dzAuth.then(function(u){
      if(!u) return;
      var bk = document.querySelector('a[href="/api/settings/backup"]');
      var canManage = u.capabilities ? !!u.capabilities.manage : (u.role === 'director' || u.role === 'secretary' || u.role === 'coordinator');
      if(bk && !canManage){
        bk.setAttribute('aria-disabled', 'true');
        bk.style.opacity = '.42';
        bk.style.cursor = 'not-allowed';
        bk.title = '仅统筹管理员账号可下载整库快照';
      }
      fetch('/api/nav/badges', { credentials: 'same-origin' })
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(function(j){
          if(!j || !j.ok || !j.data) return;
          var d = j.data;
          setNavBadge('collect.html', d.missing_items !== undefined ? d.missing_items : d.next_items);
          setNavBadge('collect_center.html', d.collect_pending !== undefined ? d.collect_pending : d.collect_active);
          setNavBadge('review.html', d.review_pending);
          var revLink = document.querySelector('.nav a[href="review.html"]');
          if(revLink){
            var hideRev = !d.review_pending && location.pathname !== 'review.html';
            revLink.style.display = hideRev ? 'none' : '';
          }
          setNavBadge('materials.html', d.generations);
          setNavBadge('roster.html', d.persons);
          setNavBadge('notices.html', d.notice_overdue);
        }).catch(function(){});
    });
  }

  /* 整库备份下载：只允许部长 / 书记账号，其余角色在点击时给出提示 */
  document.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('a[href="/api/settings/backup"]') : null;
    if(!a) return;
    var u = window.__dzUser;
    var canManage = u && (u.capabilities ? !!u.capabilities.manage : (u.role === 'director' || u.role === 'secretary' || u.role === 'coordinator'));
    if(!canManage){
      e.preventDefault();
      if(window.dzToast) window.dzToast('只有统筹管理员账号可以下载整库备份');
    }
  }, true);
})();