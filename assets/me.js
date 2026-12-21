/* 党枢 · 我的档案：极简确认与两栏变化项 */
(function(){
  var S = { profile:null, caps:{} };
  function $(id){ return document.getElementById(id); }
  function esc(s){ return window.wsEsc(s); }
  function toast(m){ window.wsToast(m); }
  function taskBadge(st){
    var m = {'待填':'gray','草稿':'amber','已提交':'blue','已退回':'red','已收齐':'green'};
    return '<span class="w-badge ' + (m[st]||'gray') + '">' + esc(st) + '</span>';
  }
  async function load(){
    try{
      S.profile = await wsApi('/api/me/profile');
      S.caps = S.profile.capabilities || {};
      render();
    }catch(e){ $('meBody').innerHTML = '<div class="w-card"><div class="w-empty">加载失败：' + esc(e.message) + '</div></div>'; }
  }
  function render(){
    var p = S.profile;
    $('meRole').outerHTML = '<span id="meRole"><span class="w-badge red">' + esc(p.role_label || '') + '</span></span>';
    var ro = (p.readonly_fields || []).map(function(f){ return '<div class="w-kv-cell"><small>' + esc(f.label) + '</small><b>' + esc(f.value || '—') + '</b></div>'; }).join('');
    var ed = (p.editable_fields || []).map(function(f){
      return '<div class="w-field" style="margin-top:12px"><label>' + esc(f.label) + ' <span class="w-badge amber" style="margin-left:4px">我维护的栏目</span></label>' +
        '<input class="w-input" data-me-field="' + esc(f.key) + '" value="' + esc(f.value || '') + '" maxlength="' + (f.max_len || 50) + '" placeholder="填写' + esc(f.label) + '">' +
        (f.help ? '<small>' + esc(f.help) + '</small>' : '') + '</div>';
    }).join('');
    var tasks = (p.my_tasks || []);
    var h = '<div class="w-card"><div class="w-card-hd"><h3>' + esc(p.name) + ' · 档案核对</h3><span class="w-badge gray">' + esc(p.role_label) + '</span>' +
      '<div class="right"><span class="w-muted">' + (p.last_confirmed_at ? '上次确认：' + esc(wsShortDate(p.last_confirmed_at)) : '尚未确认过') + '</span></div></div>' +
      '<div class="w-callout">只需确认下列字段：带「我维护的栏目」的两项可直接修改，其余固定信息来自组织台账，如有误请联系所在支部负责人或学院党务部更正。</div>' +
      '<div class="w-kv" style="margin-top:10px">' + ro + '</div>' +
      (p.kind === 'member_profile' ? '<div class="w-callout amber" style="margin-top:8px">当前账号尚未关联名册人员档案，显示并维护「部门 / 职务」两栏；如需关联党员名册请联系统筹管理员。</div>' : '') +
      '<div class="w-card flat" style="margin-top:10px;padding:12px 13px"><b style="font-size:13px">我维护的两栏</b>' + ed + '</div>' +
      '<div class="w-branch-actions" style="margin-top:12px"><button class="w-btn primary" id="meConfirm" type="button">一键确认无误</button><span class="w-muted">若修改了栏目，按钮会变为「保存变更并确认」；提交后写入留痕</span></div>' +
      '<div id="meResult"></div></div>';

    h += '<div class="w-card"><div class="w-card-hd"><h3>我的待填采集任务</h3><span class="hint">' + (tasks.length ? '共 ' + tasks.length + ' 项' : '暂无') + '</span></div>';
    if(!tasks.length) h += '<div class="w-empty">目前没有需要本人填写的采集任务。支部发布新任务后，会通过支部群发送专属填报链接与二维码。</div>';
    else h += '<div class="w-list">' + tasks.map(function(t){
      return '<div class="w-item" style="padding:9px 10px"><div class="w-item-top"><b>' + esc(t.title) + '</b>' + taskBadge(t.status) + '<span class="w-muted">截止 ' + esc(t.due_date || '—') + '</span></div><div class="w-meta">请使用支部负责人发来的专属链接或二维码打开填报页；已提交或已收齐后不可修改。</div></div>';
    }).join('') + '</div></div>';

    h += '<div class="w-card"><div class="w-card-hd"><h3>说明</h3></div><div class="w-list">' +
      '<div class="w-item" style="padding:8px 10px"><p>1. 你的账号只能看到本人固定信息与两项可维护栏目；不能查看其他党员的手机号等敏感信息。</p></div>' +
      '<div class="w-item" style="padding:8px 10px"><p>2. 固定信息（姓名、支部、培养阶段、各阶段日期）以组织认定为准，本人不能自行改动。</p></div>' +
      '<div class="w-item" style="padding:8px 10px"><p>3. 每次确认都会记录时间、账号与变更前后值；若档案已被他人更新导致版本变化，请刷新页面重新核对。</p></div>' +
      '</div></div>';
    $('meBody').innerHTML = h;
    var btn = $('meConfirm');
    var changed = function(){
      var changes = {};
      document.querySelectorAll('[data-me-field]').forEach(function(inp){
        var key = inp.getAttribute('data-me-field');
        var orig = (p.editable_fields || []).filter(function(f){ return f.key === key; })[0];
        changes[key] = inp.value.trim();
      });
      return changes;
    };
    document.querySelectorAll('[data-me-field]').forEach(function(inp){
      inp.addEventListener('input', function(){
        var cur = changed(); var dirty = false;
        (p.editable_fields || []).forEach(function(f){ if((cur[f.key] || '') !== (f.value || '')) dirty = true; });
        btn.textContent = dirty ? '保存变更并确认' : '一键确认无误';
      });
    });
    btn.onclick = async function(){
      var changes = changed();
      var payload = { changes:changes };
      if(p.kind === 'person' && p.profile && p.profile.version !== undefined) payload.version = p.profile.version;
      btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>提交中…';
      try{
        var r = await wsApi('/api/me/confirm', {method:'POST', body:payload});
        $('meResult').innerHTML = '<div class="w-callout green" style="margin-top:10px"><b>' + esc(r.message || '已确认') + '</b>' + (r.changed ? '（' + r.changed + ' 项）' : '') + ' 请以刷新后的档案为准。</div>';
        toast(r.message || '已确认');
        await load();
      }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '一键确认无误'; }
    };
  }
  load();
})();