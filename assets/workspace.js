/* 党枢 · v0.16 学院工作台公共脚本：接口封装、侧栏、抽屉、下载与通用小组件 */
(function(){
  if(window.__wspLoaded) return;
  window.__wspLoaded = true;

  var ICONS = {
    workbench:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
    collect:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
    fill:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
    review:'<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',
    materials:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
    roster:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5.5"/><path d="M17.5 14.3c2 .8 3.5 2.8 3.5 5.7"/>',
    rules:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M8 15h4"/>',
    notices:'<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/>',
    archive:'<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
    activities:'<path d="M12 3l2.6 5.6L21 9.3l-4.6 4.3 1.2 6.1L12 16.8 6.4 19.7l1.2-6.1L3 9.3l6.4-.7z"/>',
    dataout:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    accounts:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M17 8v6M14 11h6"/>',
    me:'<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.8 3.1-6.5 7-6.5s7 2.7 7 6.5"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 4 2c-.9.6-1.5 1.1-1.5 2.2"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>'
  };

  function icon(name){
    return '<svg viewBox="0 0 24 24">' + (ICONS[name] || '') + '</svg>';
  }

  window.wspSideHtml = function(active){
    var core = [
      ['workbench.html','工作台','workbench','','',''],
      ['collect_center.html','信息采集','collect','navCollect','manage|branch_manage|export',''],
      ['collect.html','台账补录','fill','','',''],
      ['review.html','审核中心','review','navRevPending','',''],
      ['materials.html','生成党建活动','materials','navMaterials','','']
    ];
    var more = [
      ['roster.html','名册','roster','navPersons','',''],
      ['notices.html','通知','notices','navNotices','',''],
      ['rules.html','规则卡','rules','','',''],
      ['activities.html','活动与红色资源','activities','','',''],
      ['archive.html','归档','archive','','',''],
      ['data_out.html','数据出口','dataout','','manage|export',''],
      ['accounts.html','账号与组织','accounts','','manage',''],
      ['me.html','我的档案','me','','',''],
      ['settings.html','设置','settings','','',''],
      ['help.html','帮助与反馈','help','','','']
    ];
    function navLink(it){
      var on = it[0] === active ? ' class="on"' : '';
      var cap = it[4] ? ' data-cap="' + it[4] + '"' : '';
      var bdg = it[3] ? '<span class="bdg" id="' + it[3] + '" hidden></span>' : '';
      return '<a' + on + ' href="' + it[0] + '"' + cap + '>' + icon(it[2]) + it[1] + bdg + '</a>';
    }
    var moreActive = more.some(function(it){ return it[0] === active; });
    var html = core.map(function(it){
      if(it[0] === 'review.html' && it[4] === ''){ return navLink(it); }
      return navLink(it);
    }).join('') +
      '<button type="button" class="nav-more-btn' + (moreActive ? ' open' : '') + '" id="navMoreBtn" aria-expanded="' + (moreActive ? 'true' : 'false') + '">' +
        '<span class="caret">▾</span>更多功能</button>' +
      '<div class="nav-more" id="navMoreGroup"' + (moreActive ? '' : ' hidden') + '>' + more.map(navLink).join('') + '</div>';
    return '' +
      '<a class="brand" href="workbench.html" title="返回工作台" style="text-decoration:none">' +
        '<div class="blogo"><img src="assets/img/brand/dangan-icon.svg" alt="党案馆"></div><div class="bname"><b>党案馆</b><small>支部事务工作台</small></div></a>' +
      ((['collect.html','roster.html','rules.html','notices.html','archive.html','settings.html','help.html'].indexOf(active) > -1)
        ? '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="q" type="search" autocomplete="off" placeholder="搜索本页…" aria-label="搜索本页"></div>'
        : '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>搜索模块…</div>') +
      '<nav class="nav">' + html + '</nav>' +
      '<span id="navGap" hidden></span><span id="navBatchActive" hidden></span><span id="alertTitle" hidden></span><span id="alertSub" hidden></span><span id="alertNote" hidden></span><span id="alertBar" hidden></span>' +
      '<div class="alert" id="sideAlert" style="margin-top:12px"><img class="rb" src="assets/img/ribbon_full.jpg" alt="">' +
        '<h4 id="sideAlertTitle">学院级信息采集</h4><p id="sideAlertSub">发布任务、生成支部专属链接，收齐后自动校验写回台账。</p>' +
        '<div class="arow"><a class="go" href="collect_center.html" style="text-decoration:none">进入采集</a></div></div>' +
      '<div class="user"><div class="uav">党</div><div class="uname"><b>当前用户</b><small>正在读取登录信息</small></div>' +
        '<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></div>';
  };

  function ensureSide(){
    var el = document.getElementById('side');
    if(el && !el.dataset.ready){
      var active = el.getAttribute('data-active') || location.pathname;
      el.innerHTML = window.wspSideHtml(active);
      el.dataset.ready = '1';
      var moreBtn = document.getElementById('navMoreBtn');
      var moreGroup = document.getElementById('navMoreGroup');
      if(moreBtn && moreGroup){
        moreBtn.addEventListener('click', function(){
          var open = moreGroup.hidden;
          moreGroup.hidden = !open;
          moreBtn.classList.toggle('open', open);
          moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
      }
    }
  }
  ensureSide();

  window.wsEsc = function(s){
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  };

  window.wsToast = function(msg, ms){
    if(window.dzToast){ window.dzToast(msg, ms); return; }
    var t = document.getElementById('toast');
    if(!t){ t = document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function(){ t.classList.remove('show'); }, ms || 2400);
  };

  window.wsApi = async function(url, opts){
    opts = opts || {};
    var init = { method: opts.method || 'GET', credentials: 'same-origin', headers: Object.assign({}, opts.headers || {}) };
    if(opts.body !== undefined){
      if(opts.raw){ init.body = opts.body; }
      else { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    }
    var res;
    try{ res = await fetch(url, init); }
    catch(e){ throw new Error('网络连接失败，请检查服务是否在线'); }
    if(res.status === 401 && location.pathname.indexOf('fill.html') !== 0){
      location.href = 'login.html?next=' + encodeURIComponent(location.pathname + location.search);
      throw new Error('登录已失效');
    }
    var j = null;
    try{ j = await res.json(); }catch(e){ j = null; }
    if(!res.ok || !j || !j.ok){
      var msg = (j && j.error && (j.error.message || j.error.code)) || ('请求失败（HTTP ' + res.status + '）');
      var err = new Error(msg);
      err.status = res.status;
      err.code = j && j.error ? j.error.code : '';
      err.detail = j && j.error ? j.error.detail : null;
      throw err;
    }
    return j.data;
  };

  window.wsDebounce = function(fn, ms){
    var tm = null;
    return function(){ var args = arguments, ctx = this; clearTimeout(tm); tm = setTimeout(function(){ fn.apply(ctx, args); }, ms || 220); };
  };

  window.wsFetchDownload = async function(url, fallbackName){
    var res;
    try{ res = await fetch(url, { credentials: 'same-origin' }); }
    catch(e){ window.wsToast('下载失败：网络连接异常'); return; }
    var ct = res.headers.get('content-type') || '';
    if(!res.ok || ct.indexOf('application/json') === 0){
      var msg = '下载失败（HTTP ' + res.status + '）';
      try{ var j = await res.json(); if(j && j.error && j.error.message) msg = j.error.message; }catch(e){}
      window.wsToast(msg); return;
    }
    var cd = res.headers.get('content-disposition') || '';
    var name = fallbackName || 'download';
    var m = /filename\*=UTF-8''([^;]+)/i.exec(cd);
    if(m){ try{ name = decodeURIComponent(m[1]); }catch(e){} }
    else { var m2 = /filename="?([^";]+)"?/i.exec(cd); if(m2){ try{ name = decodeURIComponent(m2[1]); }catch(e){ name = m2[1]; } } }
    var blob = await res.blob();
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 800);
  };

  function ensureDrawer(){
    if(document.getElementById('wspMask')) return;
    var mask = document.createElement('div'); mask.id = 'wspMask'; mask.className = 'w-mask';
    mask.addEventListener('click', function(e){ if(e.target === mask) window.wsCloseDrawer(); });
    var drawer = document.createElement('div'); drawer.id = 'wspDrawer'; drawer.className = 'w-drawer';
    drawer.innerHTML = '<div class="w-drawer-head"><div><b id="wspDrawerTitle"></b><small id="wspDrawerSub"></small></div><button class="close" type="button" id="wspDrawerClose" aria-label="关闭">×</button></div>' +
      '<div class="w-drawer-body" id="wspDrawerBody"></div><div class="w-drawer-foot" id="wspDrawerFoot"></div>';
    document.body.appendChild(mask); document.body.appendChild(drawer);
    document.getElementById('wspDrawerClose').addEventListener('click', window.wsCloseDrawer);
    document.addEventListener('keydown', function(e){ if(e.key === 'Escape') window.wsCloseDrawer(); });
  }

  window.wsOpenDrawer = function(title, subtitle, bodyHtml, footHtml){
    ensureDrawer();
    document.getElementById('wspDrawerTitle').textContent = title || '';
    document.getElementById('wspDrawerSub').textContent = subtitle || '';
    var body = document.getElementById('wspDrawerBody'); body.innerHTML = bodyHtml || '';
    var foot = document.getElementById('wspDrawerFoot'); foot.innerHTML = footHtml || ''; foot.style.display = footHtml ? 'flex' : 'none';
    document.getElementById('wspMask').classList.add('show');
    var dr = document.getElementById('wspDrawer'); dr.classList.add('show'); dr.dataset.open = '1';
    body.scrollTop = 0;
    return body;
  };
  window.wsCloseDrawer = function(){
    var dr = document.getElementById('wspDrawer'); if(dr){ dr.classList.remove('show'); dr.dataset.open = ''; }
    var mask = document.getElementById('wspMask'); if(mask) mask.classList.remove('show');
  };

  window.wsOpenWizard = function(title, subtitle, innerHtml){
    var mask = document.getElementById('wspWizMask');
    if(!mask){
      mask = document.createElement('div'); mask.id = 'wspWizMask'; mask.className = 'w-mask';
      mask.innerHTML = '<div class="w-wizard" id="wspWizard" role="dialog" aria-modal="true">' +
        '<div class="w-drawer-head"><div><b id="wspWizTitle"></b><small id="wspWizSub"></small></div><button class="close" type="button" id="wspWizClose">×</button></div>' +
        '<div class="w-drawer-body" id="wspWizBody"></div><div class="w-drawer-foot" id="wspWizFoot"></div></div>';
      document.body.appendChild(mask);
      document.getElementById('wspWizClose').addEventListener('click', window.wsCloseWizard);
      mask.addEventListener('click', function(e){ if(e.target === mask) window.wsCloseWizard(); });
    }
    document.getElementById('wspWizTitle').textContent = title || '';
    document.getElementById('wspWizSub').textContent = subtitle || '';
    document.getElementById('wspWizBody').innerHTML = innerHtml || '';
    document.getElementById('wspWizFoot').innerHTML = '';
    mask.classList.add('show');
    requestAnimationFrame(function(){ document.getElementById('wspWizard').classList.add('show'); });
    return document.getElementById('wspWizBody');
  };
  window.wsCloseWizard = function(){
    var wiz = document.getElementById('wspWizard'); if(wiz) wiz.classList.remove('show');
    var mask = document.getElementById('wspWizMask'); if(mask) setTimeout(function(){ mask.classList.remove('show'); }, 180);
  };

  function legacyCaps(u){
    var admin = u.role === 'director' || u.role === 'secretary' || u.role === 'coordinator' || u.role_code === 'coordinator';
    return { manage: admin, branch_manage: u.role_code === 'branch_committee' && !!u.branch_id,
             export: admin || u.role === 'statistician' || !!u.can_export,
             self_service: true, view_sensitive: !!u.can_view_sensitive, review_legacy: admin };
  }
  function capMatch(expr, caps){
    // 「|」表示任选其一，「+」表示同时具备；老写法 manage 等价于单个条件
    return String(expr || '').split('|').some(function(group){
      var need = group.split('+').map(function(x){ return x.trim(); }).filter(Boolean);
      return need.length > 0 && need.every(function(c){ return !!caps[c]; });
    });
  }
  function applyCaps(u){
    if(!u) return;
    var caps = u.capabilities || legacyCaps(u);
    document.querySelectorAll('[data-cap]').forEach(function(el){
      if(!capMatch(el.getAttribute('data-cap') || '', caps)){ el.style.display = 'none'; }
    });
  }
  document.addEventListener('dz:auth', function(e){ applyCaps(e.detail); });
  if(window.__dzUser) applyCaps(window.__dzUser);
  if(window.dzAuth){ window.dzAuth.then(function(u){ if(u) applyCaps(u); }); }

  window.wsOnAuth = function(cb){
    if(window.__dzUser){ cb(window.__dzUser); return; }
    var fired = false;
    var h = function(e){ if(fired) return; fired = true; cb(e.detail); };
    document.addEventListener('dz:auth', h, { once: true });
    if(window.dzAuth){ window.dzAuth.then(function(u){ if(u){ if(!fired){ fired = true; cb(u); } } }); }
  };

  window.wsBadge = function(kind, sel){
    var map = {
      draft:['草稿','gray'], active:['进行中','red'], closed:['已关闭','gray'], overdue:['已逾期','amber'],
      submitted:['已提交','blue'], collected:['已收齐','green'], returned:['已退回','red'], pending:['待填','gray'], branch_submitted:['已上交学院','violet']
    };
    var it = map[kind] || [kind, 'gray'];
    return '<span class="w-badge ' + it[1] + '">' + wsEsc(it[0]) + '</span>';
  };

  window.wsNum = function(n){ n = Number(n || 0); return n.toLocaleString('zh-CN'); };
  window.wsShortDate = function(v){ return v ? String(v).replace('T', ' ').slice(0, 16) : '—'; };
})();