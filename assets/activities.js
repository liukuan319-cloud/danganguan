/* 党枢 · 活动与红色资源：活动创建/状态流转/报名签到代操作/活动记录写培养考察 + 闽西红色内容库 */
(function(){
  var S = { caps:{}, list:null, status:'', q:'', reds:null, redTag:'', redQ:'', detail:null, detailId:null, selectedProxy:null };
  function $(id){ return document.getElementById(id); }
  function esc(s){ return window.wsEsc(s); }
  function toast(m){ window.wsToast(m); }
  function today(){
    var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function statusBadge(st){
    var m = {'草稿':'gray','已发布':'red','报名截止':'amber','进行中':'blue','已结束':'green'};
    return '<span class="w-badge ' + (m[st]||'gray') + '">' + esc(st) + '</span>';
  }
  function typeBadge(t){ return '<span class="w-badge violet">' + esc(t) + '</span>'; }
  function canManage(){ return !!(S.caps.manage || S.caps.branch_manage); }

  async function boot(){
    bind();
    try{ var me = await wsApi('/api/auth/me'); S.caps = me.capabilities || {}; }catch(e){}
    $('actRole').outerHTML = '<span id="actRole">' + (canManage() ? '<span class="w-badge red">可维护活动</span>' : '<span class="w-badge gray">可报名签到</span>') + '</span>';
    if(!canManage()) $('newActBtn').style.display = 'none';
    await Promise.all([loadActivities(), loadReds()]);
  }
  function bind(){
    $('actTabs').addEventListener('click', function(e){
      var tab = e.target.closest('.w-tab'); if(!tab) return;
      document.querySelectorAll('.w-tab').forEach(function(x){ x.classList.toggle('on', x === tab); });
      var t = tab.getAttribute('data-tab');
      $('tabActs').hidden = t !== 'acts'; $('tabReds').hidden = t !== 'reds';
      if(t === 'reds') loadReds();
    });
    $('actStatusSeg').addEventListener('click', function(e){
      var b = e.target.closest('button'); if(!b) return;
      S.status = b.getAttribute('data-st') || '';
      document.querySelectorAll('#actStatusSeg button').forEach(function(x){ x.classList.toggle('on', x === b); });
      renderActs();
    });
    $('actSearch').addEventListener('input', wsDebounce(function(){ S.q = $('actSearch').value.trim(); renderActs(); }, 160));
    $('newActBtn').onclick = function(){ if(!canManage()){ toast('仅统筹管理员或支委可以新建活动'); return; } openCreateActivity(); };
    $('redGo').onclick = function(){ S.redQ = ($('redQ').value||'').trim(); loadReds(); };
    $('redQ').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); S.redQ = $('redQ').value.trim(); loadReds(); } });
    $('redClear').onclick = function(){ S.redQ = ''; S.redTag = ''; $('redQ').value = ''; loadReds(); };
  }

  // ---------- 活动列表 ----------
  async function loadActivities(){
    try{
      S.list = await wsApi('/api/activities');
      var t = S.list.totals || {};
      $('actStats').innerHTML = '<div class="w-stat"><b>' + wsNum(t.all) + '</b><small>全部活动</small></div><div class="w-stat red"><b>' + wsNum(t.published) + '</b><small>发布 / 进行中</small></div><div class="w-stat green"><b>' + wsNum(t.recorded) + '</b><small>已写活动记录</small></div>';
      renderActs();
    }catch(e){ $('actList').innerHTML = '<div class="w-card"><div class="w-empty">加载失败：' + esc(e.message) + '</div></div>'; }
  }
  function renderActs(){
    var items = (S.list.items || []).filter(function(a){
      if(S.status && a.status !== S.status) return false;
      if(S.q){ var h = [a.title, a.theme, a.location, a.organizer].join(' ').toLowerCase(); if(h.indexOf(S.q.toLowerCase()) === -1) return false; }
      return true;
    });
    if(!items.length){ $('actList').innerHTML = '<div class="w-card"><div class="w-empty">当前筛选条件下没有活动。' + (canManage() ? '点击右上角「新建党建活动」开始策划。' : '') + '</div></div>'; return; }
    $('actList').innerHTML = items.map(function(a){
      var reds = (a.red_resources||[]).map(function(r){ return '<span class="w-badge amber">' + esc(r.title) + '</span>'; }).join(' ');
      return '<div class="w-card" data-open-act="' + a.id + '" style="cursor:pointer"><div class="w-card-hd"><h3>' + esc(a.title) + '</h3>' +
        typeBadge(a.activity_type) + statusBadge(a.status) + (a.has_record ? '<span class="w-badge green">已记录</span>' : '') + (a.cultivation_written ? '<span class="w-badge blue">已写培养考察 ' + a.cultivation_count + ' 人</span>' : '') +
        '<div class="right"><span class="w-muted">' + esc(a.activity_date) + (a.start_time ? ' ' + esc(a.start_time) + (a.end_time ? '–' + esc(a.end_time) : '') : '') + '</span></div></div>' +
        (a.theme ? '<p class="w-small" style="margin:3px 0 5px">主题：' + esc(a.theme) + '</p>' : '') +
        '<div class="w-task-meta"><span>地点：' + esc(a.location || '待定') + '</span><span>范围：' + esc(a.scope || '—') + '</span><span>报名 ' + a.signup_count + ' 人</span><span>签到 ' + a.checkin_count + ' 人</span>' + (a.capacity ? '<span>上限 ' + a.capacity + ' 人</span>' : '') + '</div>' +
        (reds ? '<div style="margin-top:6px;display:flex;gap:5px;flex-wrap:wrap">' + reds + '</div>' : '') +
        '<div class="w-meta" style="margin-top:6px">组织：' + esc(a.organizer || '—') + ' · 创建：' + esc(a.created_by || '—') + '</div></div>';
    }).join('');
    $('actList').querySelectorAll('[data-open-act]').forEach(function(el){ el.onclick = function(){ openDetail(Number(el.getAttribute('data-open-act'))); }; });
  }

  // ---------- 新建活动 ----------
  async function openCreateActivity(){
    var reds = (S.reds && S.reds.items) || [];
    var types = (S.list && S.list.types) || ['活动','志愿','培训','党会'];
    var html = '<div class="w-form">' +
      '<div class="w-row"><div class="w-field"><label>活动名称 <em>*</em></label><input class="w-input" id="naTitle" maxlength="60" placeholder="例如：古田会议精神专题学习主题党日活动"></div>' +
      '<div class="w-field"><label>活动类型 <em>*</em></label><select class="w-select" id="naType">' + types.map(function(t){ return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="w-field"><label>活动主题</label><input class="w-input" id="naTheme" maxlength="120" placeholder="一句话概括活动主题"></div>' +
      '<div class="w-row"><div class="w-field"><label>活动日期 <em>*</em></label><input class="w-input" type="date" id="naDate" value="' + today() + '"></div>' +
      '<div class="w-field"><label>开始 / 结束时间</label><div style="display:flex;gap:6px"><input class="w-input" type="time" id="naStart"><input class="w-input" type="time" id="naEnd"></div></div></div>' +
      '<div class="w-row"><div class="w-field"><label>地点</label><input class="w-input" id="naLoc" maxlength="100" placeholder="例如：古田会议会址"></div>' +
      '<div class="w-field"><label>参加范围</label><input class="w-input" id="naScope" maxlength="80" value="学院全体党员" placeholder="例如：学生第一党支部全体党员"></div></div>' +
      '<div class="w-row"><div class="w-field"><label>组织单位</label><input class="w-input" id="naOrg" maxlength="80" placeholder="例如：化学与材料学院学生第一党支部"></div>' +
      '<div class="w-field"><label>预计人数 / 报名上限</label><div style="display:flex;gap:6px"><input class="w-input" type="number" id="naExpected" min="0" placeholder="预计人数"><input class="w-input" type="number" id="naCap" min="0" placeholder="上限 0=不限"></div></div></div>' +
      '<div class="w-field"><label>关联闽西红色资源（可多选，将随活动详情展示）</label><div class="w-chips" style="display:flex;gap:6px;flex-wrap:wrap">' + reds.map(function(r){ return '<button type="button" class="w-chip" data-na-red="' + r.id + '">' + esc(r.title) + '</button>'; }).join('') + '</div></div>' +
      '<div class="w-field"><label>活动方案 / 筹备说明（可选）</label><textarea class="w-textarea" id="naPrompt" maxlength="1000" placeholder="写明活动流程、领学内容、分工与注意事项"></textarea></div>' +
      '<div class="w-field"><label>创建后状态</label><select class="w-select" id="naStatus"><option value="草稿">保存为草稿</option><option value="已发布" selected>直接发布（可报名）</option></select></div></div>';
    wsOpenWizard('新建党建活动', '活动 · 志愿 · 培训 · 党会', html);
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="naCancel" style="margin-right:auto" type="button">取消</button><button class="w-btn primary" id="naSave" type="button">保存活动</button>';
    $('naCancel').onclick = function(){ wsCloseWizard(); };
    document.querySelectorAll('[data-na-red]').forEach(function(b){ b.onclick = function(){ b.classList.toggle('on'); }; });
    $('naSave').onclick = async function(){
      var title = ($('naTitle').value||'').trim(); if(title.length < 2){ toast('请填写活动名称（至少 2 个字）'); return; }
      if(!$('naDate').value){ toast('请选择活动日期'); return; }
      var ids = []; document.querySelectorAll('[data-na-red].on').forEach(function(b){ ids.push(Number(b.getAttribute('data-na-red'))); });
      var payload = { title:title, activity_type:$('naType').value, theme:($('naTheme').value||'').trim(), activity_date:$('naDate').value,
        start_time:($('naStart').value||'').trim(), end_time:($('naEnd').value||'').trim(), location:($('naLoc').value||'').trim(),
        scope:($('naScope').value||'').trim(), organizer:($('naOrg').value||'').trim(), expected_count:Number($('naExpected').value)||0,
        capacity:Number($('naCap').value)||0, prompt:($('naPrompt').value||'').trim(), red_resource_ids:ids, status:$('naStatus').value };
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>保存中…';
      try{ var a = await wsApi('/api/activities', {method:'POST', body:payload}); wsCloseWizard(); toast('活动已保存'); await loadActivities(); openDetail(a.id); }
      catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '保存活动'; }
    };
  }

  // ---------- 活动详情与报名签到 ----------
  async function openDetail(id){
    S.detailId = id; S.selectedProxy = null;
    wsOpenDrawer('活动详情', '正在读取…', '<div class="w-empty"><span class="w-spin"></span>加载中…</div>', '');
    try{
      S.detail = await wsApi('/api/activities/' + id);
      paintDetail();
    }catch(e){ toast(e.message); wsCloseDrawer(); }
  }
  async function reloadDetail(){
    if(!S.detailId) return;
    S.detail = await wsApi('/api/activities/' + S.detailId);
    paintDetail(); loadActivities();
  }
  function paintDetail(){
    var a = S.detail; if(!a) return;
    var mgr = canManage();
    var me = S.caps;
    var canSelfSignup = !!me.self_service || !!S.caps.__person;
    var body = wsOpenDrawer(a.title, a.activity_type + ' · ' + a.activity_date + (a.start_time ? ' ' + a.start_time + (a.end_time ? '–' + a.end_time : '') : ''), '', '');
    var html = '<div class="w-card flat" style="margin-top:0;padding:13px 14px"><div class="w-inline">' + statusBadge(a.status) + typeBadge(a.activity_type) + (a.has_record ? '<span class="w-badge green">已写活动记录</span>' : '') +
      (a.cultivation_written ? '<span class="w-badge blue">已写入培养考察 ' + a.cultivation_count + ' 人</span>' : '') + '<span class="w-muted" style="margin-left:auto">创建：' + esc(a.created_by || '—') + '</span></div>' +
      '<div class="w-kv"><div><small>报名人数</small><b>' + a.signup_count + '</b></div><div><small>签到人数</small><b>' + a.checkin_count + '</b></div><div><small>预计 / 上限</small><b>' + a.expected_count + ' / ' + (a.capacity || '不限') + '</b></div><div><small>活动地点</small><b style="font-size:12.5px">' + esc(a.location || '待定') + '</b></div></div>' +
      (a.theme ? '<p class="w-small" style="margin-top:8px"><b>主题：</b>' + esc(a.theme) + '</p>' : '') +
      '<p class="w-small" style="margin-top:4px"><b>范围 / 组织：</b>' + esc(a.scope || '—') + ' / ' + esc(a.organizer || '—') + '</p>' +
      (a.prompt ? '<div class="w-pre" style="margin-top:8px">' + esc(a.prompt) + '</div>' : '') +
      '<div class="w-branch-actions" style="margin-top:10px">' +
        (a.my_signup !== '已报名' && a.status === '已发布' ? '<button class="w-btn primary sm" data-aact="self-signup">本人报名</button>' : '') +
        (a.my_signup === '已报名' && !a.my_checkin && (a.status === '已发布' || a.status === '报名截止' || a.status === '进行中') ? '<button class="w-btn primary sm" data-aact="self-checkin">本人签到</button>' : '') +
        (a.my_signup === '已报名' ? '<span class="w-badge green">本人已报名' + (a.my_checkin ? ' · 已签到' : '') + '</span>' : '') +
        (mgr ? '<select class="w-select" id="actStatusSel" style="max-width:140px">' + ['草稿','已发布','报名截止','进行中','已结束'].map(function(s){ return '<option' + (a.status===s?' selected':'') + '>' + s + '</option>'; }).join('') + '</select><button class="w-btn sm" data-aact="set-status">更新状态</button>' : '') +
      '</div></div>';

    if((a.red_resources||[]).length){
      html += '<div class="w-card"><div class="w-card-hd"><h3>关联闽西红色资源</h3></div>' + a.red_resources.map(function(r){
        return '<div class="w-item" style="margin-top:8px"><div class="w-item-top"><b>' + esc(r.title) + '</b><span class="w-badge amber">' + esc(r.category || '') + '</span><span class="w-muted">' + esc(r.location || '') + ' · ' + esc(r.era || '') + '</span></div><p>' + esc(r.summary || '') + '</p>' + (r.significance ? '<p><b>意义：</b>' + esc(r.significance) + '</p>' : '') + (r.checkin_point ? '<div class="w-meta">研学签到点：' + esc(r.checkin_point) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }

    if(mgr){
      html += '<div class="w-card"><div class="w-card-hd"><h3>代报名 / 代签到</h3><span class="hint">管理员或支委可为名册人员代为操作</span></div>' +
        '<div class="w-inline"><input class="w-input" id="proxyQ" placeholder="搜索姓名、档案号或班级" style="max-width:260px"><div id="proxyResult" style="flex:1;min-width:200px"></div></div>' +
        '<div id="proxySel" class="w-muted" style="margin-top:5px">未选择人员</div>' +
        '<div class="w-branch-actions"><button class="w-btn primary sm" data-aact="proxy-signup">代报名</button><button class="w-btn sm" data-aact="proxy-checkin">代签到</button></div></div>';
    }

    html += '<div class="w-card"><div class="w-card-hd"><h3>报名与签到名单</h3><span class="hint">共 ' + (a.signups||[]).length + ' 条报名记录</span></div>';
    if(!(a.signups||[]).length) html += '<div class="w-empty">还没有人报名</div>';
    else {
      html += '<div class="w-table-wrap"><table class="w-table"><thead><tr><th>姓名 / 档案号</th><th>班级</th><th>支部</th><th>报名时间 / 方式</th><th>签到</th><th>操作</th></tr></thead><tbody>' + a.signups.map(function(s){
        return '<tr><td><b>' + esc(s.name) + '</b><div class="w-meta">' + esc(s.student_no) + '</div></td><td>' + esc(s.class_name || '—') + '</td><td>' + esc((s.branch_name||'').replace(/^化学与材料学院/, '')) + '</td><td>' + esc(wsShortDate(s.signup_at)) + '<div class="w-meta">' + esc(s.signup_by || '') + '</div></td><td>' +
          (s.checked_in ? '<span class="w-badge green">已签到</span><div class="w-meta">' + esc(wsShortDate(s.checked_in_at)) + '</div>' : '<span class="w-badge gray">未签到</span>') + '</td><td>' +
          (mgr && !s.checked_in && (a.status === '已发布' || a.status === '报名截止' || a.status === '进行中') ? '<button class="w-btn xs" data-checkin="' + esc(s.student_no) + '">代签到</button>' : '<span class="w-muted">—</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    html += '</div>';

    html += '<div class="w-card"><div class="w-card-hd"><h3>活动记录</h3><span class="hint">填写后可一次性为全部签到人员写入培养考察记录</span></div>';
    var rec = a.record;
    if(rec) html += '<div class="w-callout green">已记录：实到 ' + rec.attendance_count + ' 人 · 记录人 ' + esc(rec.recorded_by || '') + ' · ' + esc(wsShortDate(rec.record_date)) + (rec.cultivation_written ? ' · 已写入培养考察 ' + rec.cultivation_count + ' 人' : '') + '</div>';
    if(mgr){
      html += '<div class="w-form" style="margin-top:8px"><div class="w-field"><label>活动摘要 <em>*</em></label><textarea class="w-textarea" id="recSummary" maxlength="2000" placeholder="写清活动时间、地点、参加人员、主要流程与开展情况">' + esc(rec ? rec.summary : '') + '</textarea></div>' +
        '<div class="w-field"><label>活动亮点 / 成效</label><textarea class="w-textarea" id="recHighlights" maxlength="800" placeholder="可空">' + esc(rec ? rec.highlights : '') + '</textarea></div>' +
        '<div class="w-row"><div class="w-field"><label>实到人数</label><input class="w-input" type="number" id="recAttendance" min="0" value="' + (rec ? rec.attendance_count : a.checkin_count) + '"></div>' +
        '<div class="w-field" style="justify-content:flex-end"><label class="w-check"><input type="checkbox" id="recWrite"' + (rec && rec.cultivation_written ? ' disabled' : ' checked') + '> 同步为签到人员写入培养考察记录（结论：良好）</label></div></div>' +
        '<div class="w-branch-actions"><button class="w-btn primary" data-aact="save-record" type="button">' + (rec ? '更新活动记录' : '保存活动记录并写入培养考察') + '</button><span class="w-muted">保存后活动自动置为「已结束」</span></div></div>';
    } else if(rec){
      html += '<div class="w-pre" style="margin-top:8px">' + esc(rec.summary) + (rec.highlights ? '\n\n' + esc(rec.highlights) : '') + '</div>';
    } else html += '<div class="w-empty">暂未填写活动记录</div>';
    html += '</div>';
    body.innerHTML = html;
    bindDetail(a);
  }
  function bindDetail(a){
    var host = $('wspDrawerBody'); if(!host) return;
    host.querySelectorAll('[data-aact]').forEach(function(btn){
      btn.addEventListener('click', async function(){
        var act = btn.getAttribute('data-aact');
        try{
          if(act === 'self-signup'){ btn.disabled = true; await wsApi('/api/activities/' + a.id + '/signup', {method:'POST', body:{}}); toast('报名成功'); await reloadDetail(); }
          else if(act === 'self-checkin'){ btn.disabled = true; await wsApi('/api/activities/' + a.id + '/checkin', {method:'POST', body:{}}); toast('签到成功'); await reloadDetail(); }
          else if(act === 'set-status'){ var st = $('actStatusSel').value; await wsApi('/api/activities/' + a.id, {method:'PATCH', body:{status:st}}); toast('活动状态已更新为「' + st + '」'); await reloadDetail(); }
          else if(act === 'proxy-signup' || act === 'proxy-checkin'){
            if(!S.selectedProxy){ toast('请先搜索并选择一名人员'); return; }
            btn.disabled = true;
            var path = act === 'proxy-signup' ? 'signup' : 'checkin';
            var r = await wsApi('/api/activities/' + a.id + '/' + path, {method:'POST', body:{student_no:S.selectedProxy.student_no}});
            toast((S.selectedProxy.name || '') + '：' + (r.message || '操作成功')); await reloadDetail();
          }
          else if(act === 'save-record'){
            var summary = ($('recSummary').value||'').trim(); if(summary.length < 2){ toast('请填写活动摘要（至少 2 个字）'); return; }
            btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>保存中…';
            var r2 = await wsApi('/api/activities/' + a.id + '/record', {method:'POST', body:{summary:summary, highlights:($('recHighlights').value||'').trim(), attendance_count:Number($('recAttendance').value)||0, write_cultivation:$('recWrite').checked}});
            toast(r2.message || '活动记录已保存'); await reloadDetail();
          }
        }catch(e){ toast(e.message); if(btn && btn.tagName) btn.disabled = false; }
      });
    });
    // 名单里的代签到
    host.querySelectorAll('[data-checkin]').forEach(function(btn){
      btn.addEventListener('click', async function(){
        var no = btn.getAttribute('data-checkin'); btn.disabled = true;
        try{ var r = await wsApi('/api/activities/' + a.id + '/checkin', {method:'POST', body:{student_no:no}}); toast(r.message || '签到成功'); await reloadDetail(); }
        catch(e){ toast(e.message); btn.disabled = false; }
      });
    });
    // 代报名/代签到人员搜索
    var pq = $('proxyQ');
    if(pq){
      pq.addEventListener('input', wsDebounce(async function(){
        var q = (pq.value||'').trim(); if(!q){ $('proxyResult').innerHTML = ''; return; }
        try{
          var d = await wsApi('/api/persons/search?q=' + encodeURIComponent(q) + '&limit=8');
          var items = d.items || [];
          $('proxyResult').innerHTML = items.map(function(p){ return '<button type="button" class="w-btn xs" data-proxy="' + esc(p.student_no) + '" style="margin:2px 4px 2px 0">' + esc(p.name) + ' · ' + esc(p.student_no) + ' · ' + esc(p.class_name || '') + '</button>'; }).join('') || '<span class="w-muted">未找到</span>';
          $('proxyResult').querySelectorAll('[data-proxy]').forEach(function(b){
            b.onclick = function(){ S.selectedProxy = items.filter(function(x){ return x.student_no === b.getAttribute('data-proxy'); })[0]; $('proxySel').innerHTML = '<span class="w-badge green">已选：' + esc(S.selectedProxy.name) + '（' + esc(S.selectedProxy.student_no) + '）</span>'; };
          });
        }catch(e){ toast(e.message); }
      }, 220));
    }
  }

  // ---------- 闽西红色资源库 ----------
  async function loadReds(){
    try{
      var q = [];
      if(S.redQ) q.push('q=' + encodeURIComponent(S.redQ));
      if(S.redTag) q.push('tag=' + encodeURIComponent(S.redTag));
      S.reds = await wsApi('/api/red-resources' + (q.length ? '?' + q.join('&') : ''));
      var allTags = S.reds.tags || [];
      var topTags = allTags.slice(0, 12);
      var shownTags = S.redTagsOpen ? allTags : topTags.slice();
      if(!S.redTagsOpen && S.redTag && shownTags.indexOf(S.redTag) < 0) shownTags.push(S.redTag);
      $('redTags').innerHTML = shownTags.map(function(t){ return '<button type="button" class="w-chip' + (S.redTag===t?' on':'') + '" data-rtag="' + esc(t) + '">' + esc(t) + '</button>'; }).join('')
        + (allTags.length > 12 ? '<button type="button" class="w-chip more" data-rtoggle="1">' + (S.redTagsOpen ? '收起标签' : ('更多标签 +' + (allTags.length - 12))) + '</button>' : '');
      $('redTags').querySelectorAll('[data-rtag]').forEach(function(b){ b.onclick = function(){ S.redTag = S.redTag === b.getAttribute('data-rtag') ? '' : b.getAttribute('data-rtag'); loadReds(); }; });
      var tb = $('redTags').querySelector('[data-rtoggle]');
      if(tb) tb.onclick = function(){ S.redTagsOpen = !S.redTagsOpen; loadReds(); };
      var items = S.reds.items || [];
      if(!items.length){ $('redList').innerHTML = '<div class="w-card" style="grid-column:1/-1"><div class="w-empty">没有匹配的红色资源，可清空筛选后重试。</div></div>'; return; }
      $('redList').innerHTML = items.map(function(r){
        var loc = String(r.location || '');
        var city = '', rest = loc;
        if(loc.indexOf('龙岩市') === 0){ city = '龙岩市'; rest = loc.slice(3); }
        var place = '<span class="w-red-place"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>' +
          (city ? '<em>' + esc(city) + '</em><i>·</i>' : '') + esc(rest || loc) + '</span>';
        var tags = (r.tags || []).map(function(t){ return '<span class="w-red-tag">' + esc(t) + '</span>'; }).join('');
        return '<div class="w-card">' +
          '<div class="w-red-top"><div class="w-red-title"><h3>' + esc(r.title) + '</h3><span class="w-badge amber">' + esc(r.category) + '</span></div>' + place + '</div>' +
          '<p class="w-red-sum">' + esc(r.summary) + '</p>' +
          (r.significance ? '<div class="w-red-sig"><b>精神内涵</b>' + esc(r.significance) + '</div>' : '') +
          '<div class="w-red-foot"><div class="w-red-tags">' + (r.era ? '<span class="w-red-tag">' + esc(r.era) + '</span>' : '') + tags + '</div>' +
          (r.checkin_point ? '<span>研学签到点 · ' + esc(r.checkin_point) + '</span>' : '') + '</div></div>';
      }).join('');
    }catch(e){ $('redList').innerHTML = '<div class="w-card" style="grid-column:1/-1"><div class="w-empty">加载失败：' + esc(e.message) + '</div></div>'; }
  }

  boot();
})();