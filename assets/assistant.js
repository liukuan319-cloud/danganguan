/* 党案馆 · 全站智能助手悬浮球（v0.15：馆内知识库检索增强）
   只在内页（body 含 .app）注入；对话保存在 sessionStorage，不写库。 */
(function(){
  if(window.__dzAssistantLoaded) return;
  window.__dzAssistantLoaded = true;
  if(!document.querySelector('.app')) return;

  var MARK = '<img class="dzai-mark" src="assets/img/brand/dangan-icon.svg" alt="" aria-hidden="true">';
  var BOOK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16"/><path d="M8 7h8M8 11h6"/></svg>';
  var BACK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var RESET_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v6h6"/><path d="M4.8 10A8 8 0 1 1 6 17.6"/></svg>';
  var CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var DEFAULT_SUGGESTIONS = ['各阶段人数分布', '采集填报还缺什么？', '转正申请提前多久提出？', '怎么生成党建活动？'];
  var STORE_KEY = 'dangan_assistant_session_v1';
  var PAGE_LABELS = {
    'workbench.html': '工作台', 'collect.html': '采集填报', 'review.html': '审核中心', 'batches.html': '批次排期',
    'materials.html': '生成党建活动', 'roster.html': '名册', 'rules.html': '规则卡', 'notices.html': '通知',
    'archive.html': '归档', 'settings.html': '设置', 'help.html': '帮助与反馈'
  };

  document.documentElement.classList.add('dzai-ready');
  document.documentElement.setAttribute('data-dzai-page', location.pathname.replace(/^\/+|\/+$/g, '') || 'index');

  var root = document.createElement('div');
  root.className = 'dzai-root';
  root.id = 'dzaiRoot';
  root.innerHTML =
    '<button class="dzai-orb" id="dzaiOrb" type="button" aria-label="打开党案馆智能助手" aria-expanded="false" title="党案馆 · 智能助手">' + MARK + '</button>' +
    '<span class="dzai-tip">党案馆助手 · 问一句</span>' +
    '<section class="dzai-panel" id="dzaiPanel" role="dialog" aria-modal="false" aria-label="党案馆智能助手" aria-hidden="true">' +
      '<header class="dzai-head">' +
        '<span class="dzai-avatar">' + MARK + '</span>' +
        '<div class="dzai-title"><b>党案馆 · 智能助手</b><small id="dzaiSub">馆内知识库检索 · 实时台账</small></div>' +
        '<span class="dzai-status" id="dzaiEngine" title="正在读取助手引擎状态"><i></i><span>连接中…</span></span>' +
        '<button class="dzai-icon" id="dzaiKbBtn" type="button" title="打开馆内知识库" aria-label="打开馆内知识库">' + BOOK_ICON + '</button>' +
        '<button class="dzai-icon" id="dzaiReset" type="button" title="清空对话" aria-label="清空对话">' + RESET_ICON + '</button>' +
        '<button class="dzai-icon" id="dzaiClose" type="button" title="收起" aria-label="收起助手">' + CLOSE_ICON + '</button>' +
      '</header>' +
      '<div class="dzai-body" id="dzaiBody" aria-live="polite"></div>' +
      '<div class="dzai-foot">' +
        '<div class="dzai-quick" id="dzaiQuick"></div>' +
        '<form class="dzai-form" id="dzaiForm" autocomplete="off">' +
          '<textarea class="dzai-input" id="dzaiInput" rows="1" maxlength="300" placeholder="问一句：转正申请提前多久？" aria-label="输入问题"></textarea>' +
          '<button class="dzai-send" id="dzaiSend" type="submit" aria-label="发送" title="发送"><svg viewBox="0 0 24 24"><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></svg></button>' +
        '</form>' +
        '<div class="dzai-note">回答先检索馆内指南、规则卡与实时台账，[编号] 对应下方检索依据</div>' +
      '</div>' +
      '<section class="dzai-kb" id="dzaiKb" aria-hidden="true" aria-label="党案馆知识库">' +
        '<header class="dzai-kb-head">' +
          '<button class="dzai-icon" id="dzaiKbBack" type="button" title="返回对话" aria-label="返回对话">' + BACK_ICON + '</button>' +
          '<div class="dzai-kb-title"><b>党案馆知识库</b><small id="dzaiKbSub">馆内指南 · 规则卡 · 实时台账</small></div>' +
          '<span class="dzai-kb-badge" id="dzaiKbCount">—</span>' +
        '</header>' +
        '<div class="dzai-kb-body">' +
          '<form class="dzai-kb-search" id="dzaiKbForm" autocomplete="off">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
            '<input id="dzaiKbInput" maxlength="80" placeholder="检索馆内指南、规则卡…" aria-label="检索馆内知识库">' +
            '<button type="submit">检索</button>' +
          '</form>' +
          '<div class="dzai-kb-stats" id="dzaiKbStats"></div>' +
          '<div class="dzai-kb-sec"><span id="dzaiKbSecTitle">知识库目录</span><button id="dzaiKbClear" type="button" hidden>清除检索</button></div>' +
          '<div class="dzai-kb-list" id="dzaiKbList"></div>' +
        '</div>' +
      '</section>' +
    '</section>';
  document.body.appendChild(root);

  var orb = document.getElementById('dzaiOrb');
  var tip = root.querySelector('.dzai-tip');
  var panel = document.getElementById('dzaiPanel');
  var body = document.getElementById('dzaiBody');
  var quick = document.getElementById('dzaiQuick');
  var form = document.getElementById('dzaiForm');
  var input = document.getElementById('dzaiInput');
  var sendBtn = document.getElementById('dzaiSend');
  var engineWrap = document.getElementById('dzaiEngine');
  var engineText = engineWrap.querySelector('span');
  var resetBtn = document.getElementById('dzaiReset');
  var closeBtn = document.getElementById('dzaiClose');
  var kbBtn = document.getElementById('dzaiKbBtn');
  var kbEl = document.getElementById('dzaiKb');
  var kbBack = document.getElementById('dzaiKbBack');
  var kbSub = document.getElementById('dzaiKbSub');
  var kbCount = document.getElementById('dzaiKbCount');
  var kbStats = document.getElementById('dzaiKbStats');
  var kbList = document.getElementById('dzaiKbList');
  var kbForm = document.getElementById('dzaiKbForm');
  var kbInput = document.getElementById('dzaiKbInput');
  var kbSecTitle = document.getElementById('dzaiKbSecTitle');
  var kbClear = document.getElementById('dzaiKbClear');

  var state = {
    history: [], suggestions: DEFAULT_SUGGESTIONS.slice(), loading: false, open: false,
    kbOpen: false, kbQuery: '', kbData: null, kbLoading: false, engineFull: '', engineShort: ''
  };

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if(cls) n.className = cls;
    if(text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function pageLabel(path, fallback){
    if(path && PAGE_LABELS[path]) return PAGE_LABELS[path];
    return fallback || '页面';
  }
  function shortEngineLabel(label){
    var s = String(label || '');
    if(s.indexOf('DeepSeek') >= 0) return 'DeepSeek';
    if(s.indexOf('本地') >= 0) return '本地检索';
    if(s.indexOf('本机') >= 0) return '本机应答';
    var first = s.split('·')[0].trim();
    return (first || s || '检索引擎').slice(0, 10);
  }

  function loadStore(){
    try {
      var raw = sessionStorage.getItem(STORE_KEY);
      if(!raw) return;
      var obj = JSON.parse(raw);
      if(obj && Array.isArray(obj.history)){
        state.history = obj.history.filter(function(m){
          return m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim();
        }).slice(-12);
      }
      if(obj && Array.isArray(obj.suggestions) && obj.suggestions.length){
        state.suggestions = obj.suggestions.slice(0,4);
      }
    } catch(e){}
  }
  function saveStore(){
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ history: state.history.slice(-12), suggestions: state.suggestions.slice(0,4) }));
    } catch(e){}
  }

  function scrollBottom(){
    requestAnimationFrame(function(){ body.scrollTop = body.scrollHeight; });
  }

  function applyEngineStatus(engine){
    if(!engine) return;
    state.engineFull = engine.label || engine.short || '';
    state.engineShort = engine.short || shortEngineLabel(state.engineFull);
    engineText.textContent = '实时台账应答';
    engineWrap.title = '已连接馆内知识库和实时台账，回答会附依据';
    engineWrap.classList.toggle('on', true);
  }
  function setEngine(label){
    if(!label) return;
    state.engineFull = label;
    state.engineShort = '实时台账应答';
    engineText.textContent = '实时台账应答';
    engineWrap.title = '回答依据：馆内知识库与实时台账';
    engineWrap.classList.add('on');
  }

  function renderQuick(){
    quick.innerHTML = '';
    (state.suggestions && state.suggestions.length ? state.suggestions : DEFAULT_SUGGESTIONS).slice(0,4).forEach(function(s){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'dzai-chip'; b.textContent = s;
      b.addEventListener('click', function(){ send(s); });
      quick.appendChild(b);
    });
  }

  function renderWelcome(){
    var w = document.createElement('div');
    w.className = 'dzai-welcome';
    var kbLine = '馆内指南与 25 张规则卡，检索片段逐条编号';
    if(state.kbData && state.kbData.stats){
      var st = state.kbData.stats;
      kbLine = st.documents + ' 份馆内指南、' + st.rules + ' 张规则卡，共 ' + st.chunks + ' 个检索片段';
    }
    w.innerHTML = '<b>你好，我是党案馆助手</b>' +
      '<p>我会先检索馆内知识库与实时台账，再给出带 [编号] 的回答；查不到依据会直接说明，不凭空编造。</p>' +
      '<ul><li>知识库：' + kbLine + '</li><li>实时台账：人数、采集缺项、通知、规则阻断、归档</li><li>规则口径：直接问时限，如“收到申请书多久内要谈话”</li><li>系统操作：上传、导出、改密码、生成党建活动</li></ul>';
    var foot = el('div', 'dzai-welcome-foot');
    var link = el('button', 'dzai-welcome-link', '打开馆内知识库 →');
    link.type = 'button';
    link.addEventListener('click', openKb);
    foot.appendChild(link);
    w.appendChild(foot);
    body.appendChild(w);
  }

  function renderEvidence(evidence){
    var det = document.createElement('details');
    det.className = 'dzai-ev';
    var sum = document.createElement('summary');
    sum.className = 'dzai-ev-sum';
    var ico = document.createElement('span');
    ico.className = 'dzai-ev-ico';
    ico.innerHTML = BOOK_ICON;
    sum.appendChild(ico);
    sum.appendChild(el('span', 'dzai-ev-s', '检索依据'));
    sum.appendChild(el('b', 'dzai-ev-n', String(evidence.length)));
    sum.appendChild(el('em', 'dzai-ev-hint', '可展开核对'));
    det.appendChild(sum);
    var list = el('div', 'dzai-ev-list');
    evidence.forEach(function(ev){
      var item = el('div', 'dzai-ev-item');
      var head = el('div', 'dzai-ev-head');
      head.appendChild(el('span', 'dzai-ev-id', '[' + ev.id + ']'));
      head.appendChild(el('b', 'dzai-ev-title', ev.title || ev.doc_title || '馆内资料'));
      head.appendChild(el('span', 'dzai-ev-kind ' + (ev.kind || 'guide'), ev.kind_label || '资料'));
      item.appendChild(head);
      if(ev.excerpt) item.appendChild(el('p', 'dzai-ev-ex', ev.excerpt));
      var foot = el('div', 'dzai-ev-foot');
      foot.appendChild(el('span', 'dzai-ev-src', ev.source || ''));
      var path = ev.path || 'help.html';
      var a = el('a', 'dzai-ev-link', '去' + pageLabel(path, ev.path_label) + '核对 →');
      a.href = path;
      foot.appendChild(a);
      item.appendChild(foot);
      list.appendChild(item);
    });
    det.appendChild(list);
    det.addEventListener('toggle', function(){
      if(!det.open) return;
      setTimeout(function(){
        var rect = det.getBoundingClientRect();
        var box = body.getBoundingClientRect();
        if(rect.bottom > box.bottom - 8){
          body.scrollTop += (rect.bottom - box.bottom + 14);
        }
      }, 30);
    });
    return det;
  }

  function renderMessage(m, scroll, stream){
    var row = document.createElement('div');
    row.className = 'dzai-msg ' + (m.role === 'user' ? 'user' : 'bot');
    if(m.role !== 'user'){
      var mini = document.createElement('span');
      mini.className = 'dzai-mini';
      mini.innerHTML = MARK;
      row.appendChild(mini);
    }
    var col = document.createElement('div');
    col.className = 'dzai-col';
    var bubble = document.createElement('div');
    bubble.className = 'dzai-bubble';
    bubble.textContent = (stream && m.role !== 'user') ? '' : m.text;
    col.appendChild(bubble);

    var hideEls = [];
    if(m.role !== 'user' && m.meta){
      var meta = document.createElement('div');
      meta.className = 'dzai-meta';
      var tag = el('span', 'dzai-meta-tag', m.meta.engine || '馆内检索应答');
      meta.appendChild(tag);
      (m.meta.sources || []).forEach(function(s){
        if(!s || !s.path) return;
        var a = el('a', 'dzai-src', s.label || s.path);
        a.href = s.path;
        meta.appendChild(a);
      });
      col.appendChild(meta);
      hideEls.push(meta);

      var evidence = Array.isArray(m.meta.evidence) ? m.meta.evidence : [];
      if(evidence.length){
        var evEl = renderEvidence(evidence);
        col.appendChild(evEl);
        hideEls.push(evEl);
      }
    }
    row.appendChild(col);
    body.appendChild(row);

    if(stream && m.role !== 'user'){
      bubble.classList.add('streaming');
      hideEls.forEach(function(x){ x.style.opacity = '0'; x.style.transition = 'opacity .35s ease'; });
      var full = String(m.text || ''), i = 0, timer = null;
      var step = function(){
        i = Math.min(full.length, i + 2);
        bubble.textContent = full.slice(0, i);
        if(scroll) scrollBottom();
        if(i >= full.length){
          clearInterval(timer);
          bubble.classList.remove('streaming');
          hideEls.forEach(function(x){ x.style.opacity = '1'; });
          saveStore();
        }
      };
      timer = setInterval(step, 18);
    }
    if(scroll) scrollBottom();
  }

  function renderAll(){
    body.innerHTML = '';
    if(!state.history.length){
      renderWelcome();
    } else {
      state.history.forEach(function(m){ renderMessage(m, false); });
    }
    renderQuick();
    scrollBottom();
  }

  function showTyping(){
    var row = document.createElement('div');
    row.className = 'dzai-msg bot';
    row.id = 'dzaiTyping';
    var mini = document.createElement('span');
    mini.className = 'dzai-mini';
    mini.innerHTML = MARK;
    row.appendChild(mini);
    var col = document.createElement('div');
    col.className = 'dzai-col';
    var bubble = document.createElement('div');
    bubble.className = 'dzai-bubble';
    bubble.innerHTML = '<span class="dzai-typing" role="status" aria-label="正在检索馆内知识库与实时台账"><i></i><i></i><i></i></span>';
    col.appendChild(bubble);
    row.appendChild(col);
    body.appendChild(row);
    scrollBottom();
    return row;
  }

  function autoGrow(){
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 88) + 'px';
  }

  function openPanel(){
    if(state.open) return;
    state.open = true;
    panel.classList.add('on');
    panel.setAttribute('aria-hidden', 'false');
    orb.classList.add('on');
    orb.setAttribute('aria-expanded', 'true');
    orb.setAttribute('aria-label', '收起智能助手');
    tip.textContent = '收起助手';
    setTimeout(function(){
      scrollBottom();
      if(state.kbOpen){
        try { kbInput.focus({ preventScroll: true }); } catch(e){}
        return;
      }
      try { input.focus({ preventScroll: true }); } catch(e){ try { input.focus(); } catch(err){} }
    }, 240);
  }

  function closePanel(){
    if(!state.open) return;
    state.open = false;
    state.kbOpen = false;
    kbEl.classList.remove('on');
    kbEl.setAttribute('aria-hidden', 'true');
    panel.classList.remove('on');
    panel.setAttribute('aria-hidden', 'true');
    orb.classList.remove('on');
    orb.setAttribute('aria-expanded', 'false');
    orb.setAttribute('aria-label', '打开智能助手');
    tip.textContent = '党务助手 · 问一句';
  }

  /* ---------- 馆内知识库面板 ---------- */
  function renderKbStats(data){
    var st = data.stats || {};
    kbStats.innerHTML = '';
    var items = [
      ['馆内指南', (st.documents || 0) + ' 份'],
      ['规则卡', (st.rules || 0) + ' 张'],
      ['检索片段', (st.chunks || 0) + ' 个'],
      ['检索方式', '中文混合检索']
    ];
    items.forEach(function(pair){
      var chip = el('span', 'dzai-kb-stat');
      chip.appendChild(el('i', '', pair[0]));
      chip.appendChild(el('b', '', pair[1]));
      kbStats.appendChild(chip);
    });
    kbCount.textContent = (st.chunks || 0) + ' 片段';
    kbSub.textContent = (st.documents || 0) + ' 份指南 · ' + (st.rules || 0) + ' 张规则卡 · 实时台账';
  }

  function renderKbCard(kind, item){
    var card = el('article', 'dzai-kb-card ' + kind);
    var head = el('div', 'dzai-kb-card-head');
    if(kind === 'hit'){
      head.appendChild(el('span', 'dzai-kb-kind ' + (item.kind || 'guide'), item.kind_label || '资料'));
      head.appendChild(el('b', 'dzai-kb-card-title', item.title || item.doc_title || '馆内资料'));
    } else {
      head.appendChild(el('span', 'dzai-kb-kind cat', item.category || '指南'));
      head.appendChild(el('b', 'dzai-kb-card-title', item.title || '馆内指南'));
    }
    card.appendChild(head);
    if(kind === 'hit' && item.doc_title && item.doc_title !== item.title){
      card.appendChild(el('div', 'dzai-kb-docname', item.doc_title + (item.section ? ' · ' + item.section : '')));
    }
    if(kind === 'hit' && item.excerpt) card.appendChild(el('p', 'dzai-kb-excerpt', item.excerpt));
    if(kind === 'doc' && item.summary) card.appendChild(el('p', 'dzai-kb-excerpt', item.summary));
    var foot = el('div', 'dzai-kb-card-foot');
    if(kind === 'hit'){
      foot.appendChild(el('span', 'dzai-kb-src', item.source || ''));
    } else {
      foot.appendChild(el('span', 'dzai-kb-src', (item.chunks || 0) + ' 个片段 · ' + (item.source || '')));
    }
    var path = item.path || 'help.html';
    var a = el('a', 'dzai-kb-link', '去' + pageLabel(path) + ' →');
    a.href = path;
    foot.appendChild(a);
    card.appendChild(foot);
    return card;
  }

  function renderKbData(){
    var data = state.kbData;
    if(!data) return;
    renderKbStats(data);
    kbList.innerHTML = '';
    var q = (data.query || '').trim();
    kbClear.hidden = !q;
    if(q){
      var results = Array.isArray(data.results) ? data.results : [];
      kbSecTitle.textContent = '检索结果 · ' + results.length + ' 条';
      if(!results.length){
        var empty = el('div', 'dzai-kb-empty');
        empty.appendChild(el('b', '', '没有检索到相关片段'));
        empty.appendChild(el('p', '', '可以换一个更具体的关键词，或返回对话直接问助手；助手还会同时检索实时台账。'));
        kbList.appendChild(empty);
        return;
      }
      results.forEach(function(r){ kbList.appendChild(renderKbCard('hit', r)); });
      return;
    }
    kbSecTitle.textContent = '知识库目录';
    (data.documents || []).forEach(function(d){ kbList.appendChild(renderKbCard('doc', d)); });
  }

  function loadKbStatus(){
    return fetch('/api/assistant/kb', { credentials: 'same-origin' })
      .then(function(res){
        return res.json().catch(function(){ return { ok: false, error: { message: '返回格式异常' } }; }).then(function(j){
          if(!res.ok || !j || !j.ok) throw new Error((j && j.error && j.error.message) || '状态读取失败');
          return j.data;
        });
      })
      .then(function(data){
        state.kbData = data;
        applyEngineStatus(data.engine);
        if(state.kbOpen) renderKbData();
        if(state.open && !state.history.length) renderAll();
        return data;
      })
      .catch(function(err){
        if(!state.engineFull){
          engineText.textContent = '未连接';
          engineWrap.title = '未能读取助手状态：' + ((err && err.message) || '请确认服务在运行');
        }
        throw err;
      });
  }

  function loadKb(q){
    var query = (q || '').trim();
    state.kbQuery = query;
    state.kbLoading = true;
    kbList.innerHTML = '<div class="dzai-kb-empty">正在检索馆内知识库…</div>';
    kbClear.hidden = !query;
    kbSecTitle.textContent = query ? '正在检索…' : '知识库目录';
    var url = '/api/assistant/kb' + (query ? '?q=' + encodeURIComponent(query) + '&limit=8' : '');
    fetch(url, { credentials: 'same-origin' })
      .then(function(res){
        return res.json().catch(function(){ return { ok: false, error: { message: '返回格式异常' } }; }).then(function(j){
          if(!res.ok || !j || !j.ok) throw new Error((j && j.error && j.error.message) || '知识库读取失败');
          return j.data;
        });
      })
      .then(function(data){
        state.kbData = data;
        state.kbLoading = false;
        applyEngineStatus(data.engine);
        renderKbData();
      })
      .catch(function(err){
        state.kbLoading = false;
        kbList.innerHTML = '';
        var box = el('div', 'dzai-kb-empty');
        box.appendChild(el('b', '', '知识库暂时没有响应'));
        box.appendChild(el('p', '', (err && err.message) || '请稍后再试。'));
        kbList.appendChild(box);
      });
  }

  function openKb(){
    if(!state.open) openPanel();
    state.kbOpen = true;
    kbEl.classList.add('on');
    kbEl.setAttribute('aria-hidden', 'false');
    kbInput.value = state.kbQuery || '';
    if(!state.kbData){
      loadKb(state.kbQuery || '');
    } else {
      renderKbData();
      if(!state.kbQuery) loadKbStatus().catch(function(){});
    }
    setTimeout(function(){
      try { kbInput.focus({ preventScroll: true }); } catch(e){}
    }, 280);
  }

  function closeKb(){
    if(!state.kbOpen) return;
    state.kbOpen = false;
    kbEl.classList.remove('on');
    kbEl.setAttribute('aria-hidden', 'true');
    setTimeout(function(){
      if(state.open){
        try { input.focus({ preventScroll: true }); } catch(e){}
      }
    }, 220);
  }

  /* ---------- 对话 ---------- */
  function send(text){
    if(state.loading) return;
    var q = (text !== undefined ? String(text) : input.value).trim();
    if(!q){ try { input.focus(); } catch(e){} return; }
    if(q.length > 300) q = q.slice(0, 300);

    var prior = state.history.slice(-8).map(function(m){
      return { role: m.role, content: String(m.text || '').slice(0, 1500) };
    });

    state.history.push({ role: 'user', text: q });
    renderMessage({ role: 'user', text: q }, true);
    input.value = ''; autoGrow();
    state.loading = true; sendBtn.disabled = true;

    var typing = showTyping();

    fetch('/api/assistant/chat', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: q, page: location.pathname, history: prior })
    }).then(function(res){
      return res.json().catch(function(){ return { ok: false, error: { message: '助手返回格式异常' } }; }).then(function(j){
        if(!res.ok && j && !j.ok) throw new Error((j.error && j.error.message) || '助手请求失败');
        return j;
      });
    }).then(function(j){
      if(!j || !j.ok || !j.data || !j.data.reply) throw new Error((j && j.error && j.error.message) || '助手暂时没有返回内容');
      var d = j.data;
      var msg = {
        role: 'assistant',
        text: d.reply,
        meta: {
          engine: d.engine_label || '馆内检索应答',
          sources: Array.isArray(d.sources) ? d.sources : [],
          intent: d.intent || '',
          evidence: Array.isArray(d.evidence) ? d.evidence.slice(0, 6) : []
        }
      };
      state.history.push(msg);
      if(Array.isArray(d.suggestions) && d.suggestions.length) state.suggestions = d.suggestions.slice(0,4);
      if(d.engine_label && d.mode && d.mode.indexOf('rag_') === 0) setEngine(d.engine_label);
      else if(d.engine_label && !state.engineFull) setEngine(d.engine_label);
      if(typing && typing.parentNode) typing.parentNode.removeChild(typing);
      renderMessage(msg, true, true);
      renderQuick();
      if(state.history.length > 12) state.history = state.history.slice(-12);
      saveStore();
    }).catch(function(err){
      if(typing && typing.parentNode) typing.parentNode.removeChild(typing);
      renderMessage({
        role: 'assistant',
        text: '暂时没连上助手服务：' + ((err && err.message) || '请稍后再试') + '。请确认党案馆本地服务仍在运行后重试。',
        meta: { engine: '连接异常', sources: [], evidence: [] }
      }, true);
    }).then(function(){
      state.loading = false;
      sendBtn.disabled = false;
      if(state.open && !state.kbOpen){ try { input.focus({ preventScroll: true }); } catch(e){} }
    });
  }

  orb.addEventListener('click', function(){ if(state.open) closePanel(); else openPanel(); });
  closeBtn.addEventListener('click', function(){ closePanel(); orb.focus(); });
  kbBtn.addEventListener('click', openKb);
  kbBack.addEventListener('click', closeKb);
  resetBtn.addEventListener('click', function(){
    if(state.loading) return;
    state.history = [];
    state.suggestions = DEFAULT_SUGGESTIONS.slice();
    saveStore();
    body.innerHTML = '';
    renderWelcome(); renderQuick();
    if(window.dzToast) window.dzToast('对话已清空');
    try { input.focus(); } catch(e){}
  });
  form.addEventListener('submit', function(e){ e.preventDefault(); send(); });
  input.addEventListener('keydown', function(e){
    if(e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); send(); }
  });
  input.addEventListener('input', autoGrow);

  kbForm.addEventListener('submit', function(e){
    e.preventDefault();
    var q = (kbInput.value || '').trim();
    if(!q){ loadKb(''); return; }
    if(q.length > 80) q = q.slice(0, 80);
    loadKb(q);
  });
  kbClear.addEventListener('click', function(){
    kbInput.value = '';
    loadKb('');
    try { kbInput.focus(); } catch(e){}
  });
  kbInput.addEventListener('input', function(){
    if(!kbInput.value.trim() && state.kbQuery){
      loadKb('');
    }
  });

  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape' && state.open){
      if(state.kbOpen){ closeKb(); kbBtn.focus(); return; }
      closePanel(); orb.focus();
    }
  });
  document.addEventListener('pointerdown', function(e){
    if(!state.open) return;
    if(root.contains(e.target)) return;
    closePanel();
  });

  loadStore();
  renderAll();
  loadKbStatus().catch(function(){});
})();