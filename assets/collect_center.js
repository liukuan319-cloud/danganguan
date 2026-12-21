/* 党枢 · 信息采集中心：任务四步新建、发布链接与二维码、催办、导入导出、收齐校验、代填与审核 */
(function(){
  var S = {
    list:null, packages:[], catalog:[], org:null,
    status:'', q:'', tab:'tasks',
    taskId:null, detail:null, taskFilters:{branch_id:'', status:'', q:''},
    remind:null, importResult:null,
    wiz:null
  };
  function $(id){ return document.getElementById(id); }
  function esc(s){ return window.wsEsc(s); }
  function toast(m){ window.wsToast(m); }
  function todayPlus(days){
    var d = new Date(Date.now() + (days||14)*86400000);
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function copyText(text, okMsg){
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ toast(okMsg || '已复制到剪贴板'); }).catch(function(){ fallbackCopy(text, okMsg); });
    } else { fallbackCopy(text, okMsg); }
  }
  function fallbackCopy(text, okMsg){
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    try{ document.execCommand('copy'); toast(okMsg || '已复制到剪贴板'); }catch(e){ toast('复制失败，请手动选择文本复制'); }
    ta.remove();
  }

  // ---------- 数据加载 ----------
  async function loadList(){
    S.list = await wsApi('/api/collect-tasks');
    S.packages = S.list.field_packages || [];
    renderHeader(); renderStats(); renderTasks(); renderPackages();
  }
  async function loadPackages(){
    try{
      var d = await wsApi('/api/collect-packages');
      S.catalog = d.field_catalog || [];
      if(d.items && d.items.length){ S.packages = d.items; }
      renderPackages();
    }catch(e){}
  }
  async function loadOrg(){
    try{ S.org = await wsApi('/api/org/tree'); }catch(e){ S.org = {tree:[]}; }
  }

  function renderHeader(){
    var v = S.list.viewer || {}; var caps = v.caps || {};
    var tag = '';
    if(caps.manage){ tag = '<span class="w-badge red">统筹管理员</span>'; }
    else if(caps.branch_manage){ tag = '<span class="w-badge violet">支委 · 本支部视图</span>'; }
    else if(caps.export){ tag = '<span class="w-badge blue">统计组 · 只读</span>'; }
    else { tag = '<span class="w-badge gray">只读</span>'; }
    $('viewerTag').outerHTML = '<span id="viewerTag">' + tag + '</span>';
    var btn = $('newTaskBtn'); if(btn) btn.style.display = caps.manage ? '' : 'none';
    var pbtn = $('newPkgBtn'); if(pbtn) pbtn.style.display = caps.manage ? '' : 'none';
  }

  function renderStats(){
    var t = S.list.totals || {};
    var items = S.list.items || [];
    var missing = 0, submitted = 0;
    items.forEach(function(x){ if(x.status === 'published'){ missing += (x.counts.missing || 0); submitted += (x.counts['已提交'] || 0) + (x.counts['已收齐'] || 0); } });
    $('stats').innerHTML = '' +
      stat('全部任务', t.all || 0, '') +
      stat('进行中', t.active || 0, 'red') +
      stat('已逾期', t.overdue || 0, 'amber') +
      stat('待收齐/待审', (missing + (t.review_after_collect || 0) * 0 + 0), 'green');
  }
  function stat(label, n, cls){ return '<div class="w-stat ' + cls + '"><b>' + wsNum(n) + '</b><small>' + esc(label) + '</small></div>'; }

  function filteredItems(){
    var items = (S.list && S.list.items) || [];
    return items.filter(function(x){
      if(S.status === 'overdue'){ if(!x.is_overdue) return false; }
      else if(S.status && x.status !== S.status) return false;
      if(S.q){
        var hay = [x.title, x.description, x.scope_label, (x.branches||[]).map(function(b){return b.branch;}).join(' ')].join(' ').toLowerCase();
        if(hay.indexOf(S.q.toLowerCase()) === -1) return false;
      }
      return true;
    });
  }

  function renderTasks(){
    var items = filteredItems();
    if(!items.length){
      $('taskList').innerHTML = '<div class="w-card"><div class="w-empty">当前筛选条件下没有采集任务。' + (S.list.viewer.caps.manage ? '点击右上角「新建采集任务」四步创建。' : '请等待学院发布新任务。') + '</div></div>';
      return;
    }
    var html = '';
    items.forEach(function(x){
      var c = x.counts || {};
      var total = c.total || 0; var collected = c['已收齐'] || 0; var submitted = c['已提交'] || 0;
      var done = collected + submitted;
      var pct = total ? Math.round(done / total * 100) : 0;
      var badges = wsBadge(x.status === 'published' ? 'active' : x.status);
      if(x.is_overdue) badges += wsBadge('overdue');
      if(x.review_after_collect) badges += '<span class="w-badge violet">收齐后再审核</span>';
      var branchHtml = (x.branch_summary || []).map(function(b){
        return '<span class="w-badge gray" style="margin-right:4px;margin-top:4px">' + esc(b.branch.replace(/^化学与材料学院/, '')) + ' · ' + esc(b.state) + '</span>';
      }).join('');
      html += '<div class="w-task" data-open-task="' + x.id + '">' +
        '<div class="w-task-top"><b>' + esc(x.title) + '</b>' + badges + '<div class="right"><span class="w-muted">截止 ' + esc(x.due_date) + '</span></div></div>' +
        '<div class="w-task-meta"><span>范围：' + esc(x.scope_label) + (x.stage ? ' · ' + esc(x.stage) : '') + '</span><span>人员：' + wsNum(total) + ' 人</span><span>已交：' + wsNum(done) + ' 人</span><span>未交：' + wsNum(c.missing || 0) + ' 人</span><span>已收齐：' + wsNum(collected) + ' 人</span></div>' +
        '<div class="w-progress"><i style="width:' + pct + '%"></i></div>' +
        '<div class="w-task-meta"><span>字段包：' + esc(pkgName(x.package_id)) + ' · ' + (x.field_count || 0) + ' 项</span><span>创建：' + esc(x.created_by || '—') + '</span></div>' +
        (branchHtml ? '<div style="margin-top:4px">' + branchHtml + '</div>' : '') +
      '</div>';
    });
    $('taskList').innerHTML = html;
  }
  function pkgName(id){
    var p = (S.packages || []).filter(function(x){ return x.id === id; })[0];
    return p ? p.name : '字段包';
  }

  // ---------- 字段包 ----------
  function typeLabel(t){
    var m = {text:'单行文本',textarea:'多行文本',date:'日期',number:'整数',select:'单选',multiselect:'多选',attachment:'附件',phone:'手机号'};
    return m[t] || t;
  }
  function renderPackages(){
    var host = $('pkgList'); if(!host) return;
    var ps = S.packages || [];
    if(!ps.length){ host.innerHTML = '<div class="w-empty">还没有字段包</div>'; return; }
    host.innerHTML = ps.map(function(p){
      var fs = (p.fields || []).map(function(f){
        return '<span class="w-badge ' + (f.required ? 'red' : 'gray') + '" title="' + esc((f.help||'')) + '">' + esc(f.label) + (f.required?' *':'') + ' · ' + typeLabel(f.type) + '</span>';
      }).join(' ');
      return '<div class="w-item" style="margin-top:9px"><div class="w-item-top"><b>' + esc(p.name) + '</b>' +
        (p.builtin ? '<span class="w-badge amber">内置</span>' : '<span class="w-badge blue">自定义</span>') +
        '<span class="w-badge gray">' + p.field_count + ' 个字段</span><div class="right"><span class="w-muted">' + esc(p.updated_at || '').slice(0,16) + '</span></div></div>' +
        '<p>' + esc(p.description || '无描述') + '</p><div class="w-mt-s" style="display:flex;gap:5px;flex-wrap:wrap">' + fs + '</div></div>';
    }).join('');
  }

  // ---------- 新建任务四步向导 ----------
  function openNewTaskWizard(){
    S.wiz = { step:1, data:{
      title:'', description:'', scope_type:'college', branch_ids:[], class_names:[], stage:'',
      package_id:(S.packages[0] && S.packages[0].id) || null, field_config:{}, due_date:todayPlus(14),
      notice_text:'', allow_resubmit:true, review_after_collect:false
    }};
    wsOpenWizard('新建采集任务', '四步完成：范围 → 字段 → 设置 → 确认发布', '<div id="wizBody"></div>');
    renderWizard();
  }

  function branchOptions(){ return (S.org && S.org.tree && S.org.tree[0] && S.org.tree[0].branches) || []; }
  function allClasses(){
    var out = [];
    branchOptions().forEach(function(b){ (b.classes||[]).forEach(function(c){ out.push({name:c.name, branch:b.name, branch_id:b.id, count:c.count}); }); });
    return out;
  }

  function syncWizard(){
    var w = S.wiz; if(!w) return;
    var p = w.data;
    if(w.step === 1){
      var t = $('wzTitle'), d = $('wzDesc'), st = $('wzScopeType');
      if(t) p.title = t.value.trim();
      if(d) p.description = d.value.trim();
      if(st) p.scope_type = st.value;
      if(p.scope_type === 'college'){ p.branch_ids = []; p.class_names = []; p.stage = ''; }
      if(p.scope_type === 'stage'){ var ss=$('wzStage'); if(ss) p.stage = ss.value; }
      if(p.scope_type === 'class'){ p.branch_ids = []; }
      if(p.scope_type !== 'class'){ p.class_names = []; }
    } else if(w.step === 2){
      var sel = $('wzPkg'); if(sel) p.package_id = Number(sel.value) || null;
      var cfg = {};
      document.querySelectorAll('[data-wz-field]').forEach(function(cb){
        var key = cb.getAttribute('data-wz-field');
        if(cb.checked){
          var req = document.querySelector('[data-wz-req="' + key + '"]');
          cfg[key] = !!(req && req.checked);
        }
      });
      p.field_config = cfg;
    } else if(w.step === 3){
      var due = $('wzDue'), note = $('wzNote'), ar = $('wzResubmit'), ra = $('wzReview');
      if(due) p.due_date = due.value;
      if(note) p.notice_text = note.value.trim();
      if(ar) p.allow_resubmit = ar.checked;
      if(ra) p.review_after_collect = ra.checked;
    }
  }

  function wizStepsBar(){
    var names = ['范围与名称','字段与必填','截止与设置','确认发布'];
    return '<div class="w-steps">' + names.map(function(n,i){
      var no = i+1; var cls = S.wiz.step === no ? 'on' : (S.wiz.step > no ? 'done' : '');
      return '<div class="w-step ' + cls + '"><i>' + (S.wiz.step > no ? '✓' : no) + '</i>' + n + '</div>';
    }).join('') + '</div>';
  }

  function scopeSummary(p){
    var map = {college:'学院全部支部', branches:'指定支部', branch:'单支部', class:'班级范围', stage:'阶段范围'};
    var parts = [map[p.scope_type] || p.scope_type];
    if(p.branch_ids && p.branch_ids.length){
      var bmap = {}; branchOptions().forEach(function(b){ bmap[b.id] = b.name.replace(/^化学与材料学院/, ''); });
      parts.push(p.branch_ids.map(function(id){ return bmap[id] || ('支部#'+id); }).join('、'));
    }
    if(p.class_names && p.class_names.length) parts.push('班级：' + p.class_names.join('、'));
    if(p.stage) parts.push('阶段：' + p.stage);
    return parts.join(' · ');
  }

  function renderWizard(){
    var w = S.wiz; var p = w.data;
    var body = $('wspWizBody'), foot = $('wspWizFoot');
    var html = wizStepsBar();
    if(w.step === 1){
      var branches = branchOptions();
      var cls = allClasses();
      html += '<div class="w-form" style="margin-top:14px">' +
        '<div class="w-row"><div class="w-field"><label>任务名称 <em>*</em></label><input class="w-input" id="wzTitle" maxlength="60" placeholder="例如：2026年第四季度党员信息核对" value="' + esc(p.title) + '"></div>' +
        '<div class="w-field"><label>采集范围类型 <em>*</em></label><select class="w-select" id="wzScopeType">' +
          [['college','学院全部支部'],['branches','指定支部（多选）'],['branch','指定单支部'],['class','班级范围'],['stage','阶段范围']].map(function(x){ return '<option value="' + x[0] + '"' + (p.scope_type===x[0]?' selected':'') + '>' + x[1] + '</option>'; }).join('') +
        '</select></div></div>' +
        '<div class="w-field"><label>任务说明</label><textarea class="w-textarea" id="wzDesc" placeholder="说明本次核对目的、填写口径或注意事项（将显示在填报页顶部）">' + esc(p.description) + '</textarea></div>' +
        '<div class="w-field" id="wzScopeBox"></div>' +
      '</div>';
    } else if(w.step === 2){
      html += '<div class="w-form" style="margin-top:14px">' +
        '<div class="w-field"><label>选择字段包 <em>*</em></label><select class="w-select" id="wzPkg">' +
          (S.packages||[]).map(function(pk){ return '<option value="' + pk.id + '"' + (p.package_id===pk.id?' selected':'') + '>' + esc(pk.name) + '（' + pk.field_count + ' 项）</option>'; }).join('') +
        '</select><small>字段清单由字段包决定；可在「字段包与字段库」新建自定义字段包。</small></div>' +
        '<div class="w-field"><label>勾选本次需要采集的字段，并设置是否必填</label><div id="wzFields" style="margin-top:4px"></div></div>' +
      '</div>';
    } else if(w.step === 3){
      html += '<div class="w-form" style="margin-top:14px">' +
        '<div class="w-row"><div class="w-field"><label>截止日期 <em>*</em></label><input class="w-input" type="date" id="wzDue" value="' + esc(p.due_date) + '"></div>' +
        '<div class="w-field"><label>支部填表说明（显示在公开填报页）</label><input class="w-input" id="wzNote" maxlength="300" placeholder="例如：只核对有变化的栏目，无变化请直接提交" value="' + esc(p.notice_text) + '"></div></div>' +
        '<div class="w-field"><label class="w-check"><input type="checkbox" id="wzResubmit"' + (p.allow_resubmit?' checked':'') + '> 允许本人提交后在支部上交前修改重交</label>' +
        '<label class="w-check" style="margin-top:6px"><input type="checkbox" id="wzReview"' + (p.review_after_collect?' checked':'') + '> 收齐后再由学院审核一次（不勾选：收齐校验通过即自动通过）</label>' +
        '<small>不勾选审核时，学院确认收齐后规则校验通过立即写回台账；规则阻断项仍会自动退回本人补正。</small></div>' +
        '<div class="w-callout">收齐前支部需要先核对并「上交学院」；学院可逐个收齐或「一键收齐已上交支部」。每次写回均记录操作人、前后值与版本，可在数据出口查看和回滚。</div>' +
      '</div>';
    } else {
      var pkg = (S.packages||[]).filter(function(x){ return x.id === p.package_id; })[0];
      var picked = pkg ? (pkg.fields || []).filter(function(f){ return Object.prototype.hasOwnProperty.call(p.field_config, f.key); }) : [];
      html += '<div style="margin-top:14px">' +
        '<div class="w-kv"><div><small>任务名称</small><b>' + esc(p.title || '未填写') + '</b></div>' +
        '<div><small>采集范围</small><b>' + esc(scopeSummary(p)) + '</b></div>' +
        '<div><small>字段包 / 字段数</small><b>' + esc(pkg ? pkg.name : '未选择') + ' · ' + picked.length + ' 项</b></div>' +
        '<div><small>截止日期</small><b>' + esc(p.due_date || '未填写') + '</b></div>' +
        '<div><small>允许修改重交</small><b>' + (p.allow_resubmit ? '是' : '否') + '</b></div>' +
        '<div><small>收齐后再审核</small><b>' + (p.review_after_collect ? '是' : '否') + '</b></div></div>' +
        '<div class="w-mt"><div class="w-label" style="margin-bottom:5px">已选字段（带 * 为必填）</div><div style="display:flex;gap:5px;flex-wrap:wrap">' +
          picked.map(function(f){ return '<span class="w-badge ' + (p.field_config[f.key] ? 'red' : 'gray') + '">' + esc(f.label) + (p.field_config[f.key] ? ' *' : '') + '</span>'; }).join('') +
        '</div></div>' +
        '<div class="w-callout green" style="margin-top:12px">发布后系统按组织树自动派发到各支部，为每个支部生成专属填报链接与二维码（只保存令牌哈希，可随时撤销重生成）；非本支部人员不能提交。</div>' +
      '</div>';
    }
    body.innerHTML = html;

    // 范围控件与字段控件动态渲染
    if(w.step === 1){
      renderScopeBox();
      var stSel = $('wzScopeType'); if(stSel){ stSel.addEventListener('change', function(){ syncWizard(); S.wiz.data.scope_type = stSel.value; if(stSel.value === 'college'){ S.wiz.data.branch_ids=[]; S.wiz.data.class_names=[]; S.wiz.data.stage=''; } renderScopeBox(); }); }
    }
    if(w.step === 2){
      var pkgSel = $('wzPkg');
      if(pkgSel){ pkgSel.addEventListener('change', function(){ syncWizard(); S.wiz.data.package_id = Number(pkgSel.value); S.wiz.data.field_config = {}; renderWizard(); }); }
      renderWzFields();
    }
    // 底部按钮
    var fh = '';
    if(w.step > 1) fh += '<button class="w-btn" type="button" id="wzPrev">上一步</button>';
    if(w.step < 4) fh += '<button class="w-btn primary" type="button" id="wzNext">下一步</button>';
    else fh += '<button class="w-btn" type="button" id="wzSaveDraft">保存草稿</button><button class="w-btn primary" type="button" id="wzSavePublish">保存并发布</button>';
    foot.innerHTML = '<button class="w-btn ghost" type="button" id="wzCancel" style="margin-right:auto">取消</button>' + fh;
    $('wzCancel').onclick = function(){ wsCloseWizard(); };
    if($('wzPrev')) $('wzPrev').onclick = function(){ syncWizard(); S.wiz.step--; renderWizard(); };
    if($('wzNext')) $('wzNext').onclick = function(){ if(validateWizardStep()){ syncWizard(); S.wiz.step++; renderWizard(); } };
    if($('wzSaveDraft')) $('wzSaveDraft').onclick = function(){ finishWizard(false, this); };
    if($('wzSavePublish')) $('wzSavePublish').onclick = function(){ finishWizard(true, this); };
  }

  function renderScopeBox(){
    var p = S.wiz.data; var box = $('wzScopeBox'); if(!box) return;
    var branches = branchOptions(); var classes = allClasses();
    var html = '';
    if(p.scope_type === 'college'){ html = '<div class="w-callout">范围 = 学院全部支部当前在册人员；发布时会按组织树自动派发到各支部。</div>'; }
    else if(p.scope_type === 'branches' || p.scope_type === 'branch'){
      html = '<label style="margin-bottom:5px">选择支部 <em>*</em>' + (p.scope_type==='branch'?'（只能选 1 个）':'（可多选）') + '</label><div class="w-chips-wrap" style="display:flex;gap:7px;flex-wrap:wrap">' +
        branches.map(function(b){
          var on = p.branch_ids.indexOf(b.id) > -1;
          return '<button type="button" class="w-chip' + (on?' on':'') + '" data-wz-branch="' + b.id + '">' + esc(b.name) + ' <small>' + b.count + ' 人</small></button>';
        }).join('') + '</div>';
    } else if(p.scope_type === 'class'){
      html = '<label style="margin-bottom:5px">选择班级 <em>*</em>（可多选）</label><input class="w-input" id="wzClassSearch" placeholder="输入班级名称或数字筛选，例如 材料、1、2…" style="margin-bottom:6px"><div class="w-chips-wrap" id="wzClassWrap" style="display:flex;gap:6px;flex-wrap:wrap">' +
        classes.map(function(c){ var on = p.class_names.indexOf(c.name) > -1; return '<button type="button" class="w-chip' + (on?' on':'') + '" data-wz-class="' + esc(c.name) + '" data-search="' + esc(c.name + ' ' + c.branch) + '">' + esc(c.name) + ' <small>' + c.branch.replace(/^化学与材料学院/, '') + ' · ' + c.count + ' 人</small></button>'; }).join('') + '</div>';
    } else if(p.scope_type === 'stage'){
      var stages = S.list.stages || ['入党申请','入党积极分子','发展对象','预备党员','正式党员'];
      html = '<label style="margin-bottom:5px">选择阶段 <em>*</em></label><select class="w-select" id="wzStage"><option value="">请选择阶段</option>' +
        stages.map(function(s){ return '<option value="' + esc(s) + '"' + (p.stage===s?' selected':'') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
        '<div style="margin-top:9px"><label style="margin-bottom:5px">限定支部（可选；不选为学院全部支部）</label><div style="display:flex;gap:7px;flex-wrap:wrap">' +
        branches.map(function(b){ var on = p.branch_ids.indexOf(b.id) > -1; return '<button type="button" class="w-chip' + (on?' on':'') + '" data-wz-branch="' + b.id + '">' + esc(b.name) + '</button>'; }).join('') + '</div></div>';
    }
    box.innerHTML = html;
    box.querySelectorAll('[data-wz-branch]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = Number(btn.getAttribute('data-wz-branch')); var arr = S.wiz.data.branch_ids;
        if(S.wiz.data.scope_type === 'branch'){ S.wiz.data.branch_ids = (arr[0] === id) ? [] : [id]; }
        else { var i = arr.indexOf(id); if(i > -1) arr.splice(i,1); else arr.push(id); }
        renderScopeBox();
      });
    });
    box.querySelectorAll('[data-wz-class]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var name = btn.getAttribute('data-wz-class'); var arr = S.wiz.data.class_names;
        var i = arr.indexOf(name); if(i > -1) arr.splice(i,1); else arr.push(name);
        btn.classList.toggle('on', arr.indexOf(name) > -1);
      });
    });
    var stageSel = $('wzStage'); if(stageSel){ stageSel.addEventListener('change', function(){ S.wiz.data.stage = stageSel.value; }); }
    var cSearch = $('wzClassSearch');
    if(cSearch){ cSearch.addEventListener('input', function(){
      var q = cSearch.value.trim().toLowerCase();
      box.querySelectorAll('[data-wz-class]').forEach(function(btn){ btn.style.display = (!q || btn.getAttribute('data-search').toLowerCase().indexOf(q) > -1) ? '' : 'none'; });
    }); }
  }

  function renderWzFields(){
    var host = $('wzFields'); if(!host) return;
    var p = S.wiz.data; var pkg = (S.packages||[]).filter(function(x){ return x.id === p.package_id; })[0];
    if(!pkg){ host.innerHTML = '<div class="w-empty">没有可用字段包</div>'; return; }
    if(Object.keys(p.field_config).length === 0){
      pkg.fields.forEach(function(f){ p.field_config[f.key] = !!f.required; });
    }
    var groups = [];
    pkg.fields.forEach(function(f){ var g = f.group || '其他'; if(groups.indexOf(g) === -1) groups.push(g); });
    host.innerHTML = groups.map(function(g){
      var fs = pkg.fields.filter(function(f){ return (f.group || '其他') === g; });
      return '<div class="w-label" style="margin:9px 0 4px">' + esc(g) + '</div><div class="w-list">' + fs.map(function(f){
        var inc = Object.prototype.hasOwnProperty.call(p.field_config, f.key);
        var req = !!p.field_config[f.key];
        return '<div class="w-item" style="padding:8px 10px"><div class="w-inline">' +
          '<label class="w-check"><input type="checkbox" data-wz-field="' + esc(f.key) + '"' + (inc?' checked':'') + '><b style="font-size:12px">' + esc(f.label) + '</b></label>' +
          '<span class="w-badge gray">' + typeLabel(f.type) + '</span>' + (f.sensitive ? '<span class="w-badge amber">敏感脱敏</span>' : '') +
          '<label class="w-check" style="margin-left:auto"><input type="checkbox" data-wz-req="' + esc(f.key) + '"' + (req?' checked':'') + '>必填</label>' +
          '</div>' + (f.help ? '<div class="w-meta">' + esc(f.help) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('');
    host.querySelectorAll('[data-wz-field]').forEach(function(cb){
      cb.addEventListener('change', function(){
        var key = cb.getAttribute('data-wz-field');
        if(cb.checked){
          var r = host.querySelector('[data-wz-req="' + key + '"]');
          S.wiz.data.field_config[key] = !!(r && r.checked);
          if(r){ r.disabled = false; }
        } else {
          delete S.wiz.data.field_config[key];
          var r2 = host.querySelector('[data-wz-req="' + key + '"]'); if(r2){ r2.checked = false; r2.disabled = true; }
        }
      });
    });
    host.querySelectorAll('[data-wz-req]').forEach(function(cb){
      cb.addEventListener('change', function(){
        var key = cb.getAttribute('data-wz-req');
        var inc = host.querySelector('[data-wz-field="' + key + '"]');
        if(inc && inc.checked){ S.wiz.data.field_config[key] = cb.checked; }
      });
    });
  }

  function validateWizardStep(){
    var p = S.wiz.data; syncWizard();
    if(S.wiz.step === 1){
      if(!p.title || p.title.length < 2){ toast('任务名称至少 2 个字'); return false; }
      if((p.scope_type === 'branches' || p.scope_type === 'branch') && !p.branch_ids.length){ toast('请选择至少一个支部'); return false; }
      if(p.scope_type === 'branch' && p.branch_ids.length !== 1){ toast('单支部范围只能选择 1 个支部'); return false; }
      if(p.scope_type === 'class' && !p.class_names.length){ toast('请搜索并选择至少一个班级'); return false; }
      if(p.scope_type === 'stage' && !p.stage){ toast('请选择阶段'); return false; }
      return true;
    }
    if(S.wiz.step === 2){
      if(!p.package_id){ toast('请选择字段包'); return false; }
      if(Object.keys(p.field_config).length === 0){ toast('至少勾选 1 个采集字段'); return false; }
      return true;
    }
    if(S.wiz.step === 3){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(p.due_date || '')){ toast('请选择截止日期'); return false; }
      return true;
    }
    return true;
  }

  async function finishWizard(publish, btn){
    if(!validateWizardStep()) return;
    var p = S.wiz.data; var pkg = (S.packages||[]).filter(function(x){ return x.id === p.package_id; })[0];
    var cfg = (pkg ? pkg.fields : []).filter(function(f){ return Object.prototype.hasOwnProperty.call(p.field_config, f.key); })
      .map(function(f){ return {key:f.key, required: !!p.field_config[f.key]}; });
    var payload = { title:p.title, description:p.description, scope_type:p.scope_type, branch_ids:p.branch_ids, class_names:p.class_names,
      stage:p.stage, package_id:p.package_id, field_config:cfg, due_date:p.due_date, notice_text:p.notice_text,
      allow_resubmit:p.allow_resubmit, review_after_collect:p.review_after_collect };
    btn.disabled = true; var old = btn.textContent; btn.innerHTML = '<span class="w-spin"></span>' + (publish ? '发布中…' : '保存中…');
    try{
      var created = await wsApi('/api/collect-tasks', {method:'POST', body:payload});
      if(publish){
        await wsApi('/api/collect-tasks/' + created.id + '/publish', {method:'POST', body:{base_url:location.origin}});
        toast('任务已发布，支部专属链接与二维码已生成');
      } else { toast('草稿已保存'); }
      wsCloseWizard(); await loadList(); openTask(created.id);
    }catch(e){ toast(e.message || '创建失败'); btn.disabled = false; btn.textContent = old; }
  }

  // ---------- 任务详情 ----------
  async function loadDetail(){
    var q = [];
    if(S.taskFilters.branch_id) q.push('branch_id=' + encodeURIComponent(S.taskFilters.branch_id));
    if(S.taskFilters.status) q.push('status=' + encodeURIComponent(S.taskFilters.status));
    if(S.taskFilters.q) q.push('q=' + encodeURIComponent(S.taskFilters.q));
    q.push('limit=200'); q.push('offset=0');
    S.detail = await wsApi('/api/collect-tasks/' + S.taskId + '?' + q.join('&'));
    paintDetail();
  }
  async function openTask(id){
    S.taskId = id; S.taskFilters = {branch_id:'', status:'', q:''}; S.remind = null; S.importResult = null;
    wsOpenDrawer('采集任务详情', '正在读取任务…', '<div class="w-empty"><span class="w-spin"></span>加载中…</div>', '');
    try{ await loadDetail(); }catch(e){ toast(e.message); wsCloseDrawer(); }
  }

  function branchBadge(state){
    if(state === '已收齐') return '<span class="w-badge green">已收齐</span>';
    if(state === '已上交学院') return '<span class="w-badge violet">已上交学院</span>';
    if(state === '全员已交（待上交）') return '<span class="w-badge blue">全员已交（待上交）</span>';
    if(state === '待启动') return '<span class="w-badge gray">待启动</span>';
    return '<span class="w-badge amber">收集中</span>';
  }
  function targetBadge(st){
    var cls = st === '已收齐' ? 'green' : st === '已提交' ? 'blue' : st === '已退回' || st === '退回' ? 'red' : st === '草稿' ? 'amber' : 'gray';
    return '<span class="w-badge ' + cls + '">' + esc(st) + '</span>';
  }

  function paintDetail(){
    var d = S.detail; if(!d) return;
    var caps = S.list.viewer.caps || {};
    var statusB = wsBadge(d.status === 'published' ? 'active' : d.status) + (d.is_overdue ? wsBadge('overdue') : '');
    var sub = d.scope_label + (d.stage ? ' · ' + d.stage : '') + ' · 截止 ' + d.due_date + ' · ' + (d.field_count || 0) + ' 项字段';
    var host = wsOpenDrawer(d.title, sub, '', '');
    var html = '';
    // 头部
    html += '<div class="w-card flat" style="margin-top:0;padding:13px 14px">' +
      '<div class="w-inline">' + statusB + (d.review_after_collect ? '<span class="w-badge violet">收齐后再审核</span>' : '') +
        '<span class="w-badge gray">' + esc(d.scope_label) + '</span><span class="w-muted" style="margin-left:auto">创建：' + esc(d.created_by || '—') + ' · ' + esc(wsShortDate(d.created_at)) + '</span></div>' +
      (d.description ? '<p class="w-small" style="margin-top:8px;color:#67605A">' + esc(d.description) + '</p>' : '') +
      '<div class="w-kv">' +
        kv('总人数', d.counts.total) + kv('待填 / 草稿', (d.counts['待填']||0) + (d.counts['草稿']||0)) +
        kv('已提交（待收齐）', d.counts['已提交']) + kv('已退回', d.counts['已退回']) +
        kv('已收齐', d.counts['已收齐']) + kvT('截止日期', d.due_date + (d.days_left !== null && d.days_left !== undefined ? '（' + (d.days_left >= 0 ? '剩 ' + d.days_left + ' 天' : '已逾期 ' + Math.abs(d.days_left) + ' 天') + '）' : '')) +
      '</div>' +
      '<div class="w-branch-actions" style="margin-top:11px">' +
        (d.status === 'draft' && caps.manage ? '<button class="w-btn primary sm" data-act="publish">发布任务并生成链接</button>' : '') +
        (d.status === 'published' && (caps.manage || caps.branch_manage) ? '<button class="w-btn primary sm" data-act="remind">催办未交</button>' : '') +
        (d.status === 'published' && caps.manage ? '<button class="w-btn soft sm" data-act="collect-all">一键收齐已上交支部</button>' : '') +
        ((caps.manage || caps.export || caps.branch_manage) ? '<button class="w-btn sm" data-act="dl-results">导出采集结果</button><button class="w-btn sm" data-act="dl-unsub">导出未交名单</button><button class="w-btn sm" data-act="dl-att">附件打包</button>' : '') +
        ((caps.manage || caps.branch_manage) ? '<button class="w-btn sm" data-act="dl-template">下载名单模板</button><button class="w-btn sm" data-act="import">导入 Excel 答卷</button>' : '') +
        (d.status === 'published' && caps.manage ? '<button class="w-btn danger sm" data-act="close-task">关闭任务</button>' : '') +
      '</div>' +
      '<input type="file" id="importFile" accept=".xlsx" class="hidden">' +
    '</div>';

    if(S.remind){
      html += '<div class="w-card" style="padding:12px 14px"><div class="w-card-hd"><h3>催办文案与支部链接</h3><span class="hint">未交 ' + S.remind.total_missing + ' 人</span></div>';
      S.remind.items.forEach(function(it){
        html += '<div class="w-branch"><div class="w-branch-top"><b>' + esc(it.branch) + '</b><span class="w-badge ' + (it.missing_count ? 'amber' : 'green') + '">' + (it.missing_count ? '未交 ' + it.missing_count + ' 人' : '已全部提交') + '</span><div class="right"><button class="w-btn xs" data-copy="' + esc(it.message) + '">复制催办文案</button><button class="w-btn xs" data-copy="' + esc(it.link) + '">复制链接</button></div></div><div class="w-pre">' + esc(it.message) + '</div></div>';
      });
      html += '</div>';
    }
    if(S.importResult){
      var ir = S.importResult;
      html += '<div class="w-callout ' + (ir.failed ? 'amber' : 'green') + '"><b>Excel 导入结果：</b>共 ' + ir.total + ' 行，成功 ' + ir.success + ' 行，失败 ' + ir.failed + ' 行。' +
        (ir.errors && ir.errors.length ? '<div class="w-mt-s">' + ir.errors.slice(0,20).map(function(x){ return '<div>第 ' + x.row + ' 行 ' + esc(x.name || '') + '（' + esc(x.student_no || '') + '）：' + esc(x.message) + '</div>'; }).join('') + '</div>' : '') + '</div>';
    }

    // 支部卡片
    html += '<div class="w-card"><div class="w-card-hd"><h3>支部进度与专属填报链接</h3><span class="hint">每个支部独立令牌，可撤销重生成；填报页无需注册</span></div>';
    if(!d.branches.length){ html += '<div class="w-empty">暂无涉及支部</div>'; }
    d.branches.forEach(function(b){
      var c = b.counts || {};
      html += '<div class="w-branch"><div class="w-branch-top"><b>' + esc(b.branch) + '</b>' + branchBadge(b.state) +
        '<span class="w-muted">' + (c.total||0) + ' 人 · 已交 ' + ((c['已提交']||0)+(c['已收齐']||0)) + ' · 已收齐 ' + (c['已收齐']||0) + ' · 退回 ' + (c['已退回']||0) + '</span></div>';
      if(d.status === 'published' && b.link){
        html += '<div class="w-linkbox"><b>专属链接：</b>' + esc(b.link) + ' <button class="w-btn xs" style="margin-left:4px" data-copy="' + esc(b.link) + '">复制</button>' +
          '<div class="w-meta">令牌尾号 ' + esc(b.token_hint || '') + ' · 第 ' + b.token_version + ' 版</div></div>';
        if(b.qr){ html += '<div class="w-qr"><img src="' + b.qr + '" alt="支部填报二维码" data-qr-src="' + b.qr + '" data-qr-name="支部填报二维码_' + esc(b.branch) + '.svg"><div class="w-small" style="flex:1;min-width:180px"><div class="w-strong">支部专属二维码</div><div class="w-muted">可下载后发到支部群，党员微信扫码打开填报页；链接只限本支部名单人员核验通过。</div><div class="w-branch-actions">' +
          '<button class="w-btn xs" data-act="copy-notice" data-branch="' + b.branch_id + '">复制通知文案</button>' +
          '<button class="w-btn xs" data-qr-download="' + b.branch_id + '">下载二维码</button>' +
          (caps.manage ? '<button class="w-btn xs danger" data-act="rotate" data-branch="' + b.branch_id + '">撤销并重生成链接</button>' : '') +
          '</div></div></div>';
        }
      }
      html += '<div class="w-branch-actions">';
      if(d.status === 'published'){
        if(caps.manage && b.submitted_to_college && !b.collected_at) html += '<button class="w-btn soft sm" data-act="branch-collect" data-branch="' + b.branch_id + '">确认收齐本支部（规则校验并写回）</button>';
        if(caps.manage && !b.submitted_to_college && !b.collected_at) html += '<span class="w-muted">等待支部核对并「上交学院」；学院可先催办未交人员</span>';
        if((caps.manage || (caps.branch_manage && S.list.viewer.branch_id === b.branch_id)) && !b.collected_at){
          if(b.submitted_to_college) html += '<button class="w-btn sm" data-act="branch-withdraw" data-branch="' + b.branch_id + '">撤回上交</button>';
          else html += '<button class="w-btn primary sm" data-act="branch-submit" data-branch="' + b.branch_id + '">核对无误，上交学院</button>';
        }
        if(b.collected_at) html += '<span class="w-muted">收齐人：' + esc(b.collected_by || '—') + ' · ' + esc(wsShortDate(b.collected_at)) + '</span>';
      }
      html += '</div></div>';
    });
    html += '</div>';

    // 人员答卷筛选
    html += '<div class="w-card"><div class="w-card-hd"><h3>人员答卷与收齐明细</h3><span class="hint">共 ' + d.target_total + ' 人' + (d.target_total > d.limit ? '，当前显示前 ' + d.limit + ' 人，可用筛选缩小范围' : '') + '</span></div>' +
      '<div class="w-inline" style="margin-bottom:6px">' +
        (d.branches.length > 1 && caps.manage ? '<select class="w-select" id="tfBranch" style="max-width:210px"><option value="">全部支部</option>' + d.branches.map(function(b){ return '<option value="' + b.branch_id + '"' + (String(S.taskFilters.branch_id)===String(b.branch_id)?' selected':'') + '>' + esc(b.branch) + '</option>'; }).join('') + '</select>' : '') +
        '<select class="w-select" id="tfStatus" style="max-width:140px"><option value="">全部状态</option>' + ['待填','草稿','已提交','已退回','已收齐'].map(function(x){ return '<option' + (S.taskFilters.status===x?' selected':'') + '>' + x + '</option>'; }).join('') + '</select>' +
        '<input class="w-input" id="tfQ" style="max-width:200px" placeholder="搜姓名或学号…" value="' + esc(S.taskFilters.q) + '">' +
        '<button class="w-btn sm" id="tfGo" type="button">筛选</button>' +
      '</div>';
    if(!d.targets || !d.targets.length){ html += '<div class="w-empty">当前筛选条件下没有人员记录</div>'; }
    else {
      html += '<div class="w-table-wrap"><table class="w-table"><thead><tr><th>姓名 / 学号</th><th>班级</th><th>支部</th><th>状态</th><th>审核</th><th>规则提醒</th><th>操作</th></tr></thead><tbody>';
      d.targets.forEach(function(t){
        var canEdit = d.status === 'published' && t.status !== '已收齐' && (caps.manage || (caps.branch_manage && S.list.viewer.branch_id === t.branch_id));
        var ops = '';
        if(canEdit) ops += '<button class="w-btn xs" data-act="proxy" data-no="' + esc(t.student_no) + '">代填 / 核对</button>';
        if(caps.manage && (t.status === '已提交' || t.status === '已收齐' || t.status === '已退回')) ops += '<button class="w-btn xs danger" data-act="return-target" data-no="' + esc(t.student_no) + '">退回补正</button>';
        if(caps.manage && d.review_after_collect && t.status === '已收齐' && t.review_status === '未审') ops += '<button class="w-btn xs" data-act="review-ok" data-no="' + esc(t.student_no) + '">审核通过</button><button class="w-btn xs danger" data-act="review-return" data-no="' + esc(t.student_no) + '">审核退回</button>';
        if(caps.manage && d.review_after_collect && t.status === '已收齐' && t.review_status !== '未审') ops += '<span class="w-muted">已审核</span>';
        html += '<tr><td><b>' + esc(t.name) + '</b><div class="w-meta">' + esc(t.student_no) + ' · ' + esc(t.stage) + '</div></td><td>' + esc(t.class_name || '—') + '</td><td>' + esc((t.branch||'').replace(/^化学与材料学院/, '')) + '</td><td>' + targetBadge(t.status) + (t.return_reason ? '<div class="w-meta" style="color:#B52E26;max-width:180px">' + esc(t.return_reason) + '</div>' : '') + '</td><td>' + (t.review_status === '通过' ? '<span class="w-badge green">通过</span>' : t.review_status === '退回' ? '<span class="w-badge red">退回</span>' : '<span class="w-badge gray">未审</span>') + '</td><td>' + ((t.warnings||[]).length ? '<span class="w-badge amber">' + t.warnings.length + ' 条</span>' : '<span class="w-muted">无</span>') + '</td><td class="actions">' + (ops || '<span class="w-muted">—</span>') + '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div>';

    // 操作动态
    html += '<div class="w-card"><div class="w-card-hd"><h3>操作记录</h3><span class="hint">发布、催办、上交、收齐、退回、审核全程留痕</span></div>';
    if(!(d.events||[]).length) html += '<div class="w-empty">暂无操作记录</div>';
    else {
      html += '<div class="w-list">' + d.events.map(function(ev){
        return '<div class="w-item" style="padding:8px 10px"><div class="w-item-top"><b>' + esc(ev.action) + '</b><span class="w-muted">' + esc(wsShortDate(ev.created_at)) + ' · ' + esc(ev.operator || '') + '</span></div><p>' + esc(ev.detail || '') + '</p></div>';
      }).join('') + '</div>';
    }
    html += '</div>';
    host.innerHTML = html;
    bindDetailEvents();
  }
  function kv(k, v){ return '<div><small>' + esc(k) + '</small><b>' + wsNum(v) + '</b></div>'; }
  function kvT(k, v){ return '<div><small>' + esc(k) + '</small><b>' + esc(v) + '</b></div>'; }

  function bindDetailEvents(){
    var host = $('wspDrawerBody'); if(!host) return;
    var caps = S.list.viewer.caps || {};
    host.querySelectorAll('[data-act]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var act = btn.getAttribute('data-act');
        if(act === 'publish') doPublish();
        else if(act === 'remind') doRemind(btn);
        else if(act === 'collect-all') doCollectAll(btn);
        else if(act === 'close-task') doCloseTask();
        else if(act === 'dl-results') wsFetchDownload('/api/collect-tasks/' + S.taskId + '/results.xlsx', '采集结果.xlsx');
        else if(act === 'dl-unsub') wsFetchDownload('/api/collect-tasks/' + S.taskId + '/unsubmitted.xlsx', '未交名单.xlsx');
        else if(act === 'dl-att') wsFetchDownload('/api/collect-tasks/' + S.taskId + '/attachments.zip', '采集附件.zip');
        else if(act === 'dl-template') wsFetchDownload('/api/collect-tasks/' + S.taskId + '/template.xlsx', '名单模板.xlsx');
        else if(act === 'import'){ var f = $('importFile'); if(f) f.click(); }
        else if(act === 'rotate') doRotate(Number(btn.getAttribute('data-branch')), btn);
        else if(act === 'branch-submit') doBranchAction(Number(btn.getAttribute('data-branch')), 'submit', btn);
        else if(act === 'branch-withdraw') doBranchAction(Number(btn.getAttribute('data-branch')), 'withdraw', btn);
        else if(act === 'branch-collect') doBranchAction(Number(btn.getAttribute('data-branch')), 'collect', btn);
        else if(act === 'proxy') openProxyTarget(btn.getAttribute('data-no'));
        else if(act === 'return-target') doReturnTarget(btn.getAttribute('data-no'));
        else if(act === 'review-ok') doReview(btn.getAttribute('data-no'), 'approve');
        else if(act === 'review-return') doReview(btn.getAttribute('data-no'), 'return');
      });
    });
    host.querySelectorAll('[data-copy]').forEach(function(btn){
      btn.addEventListener('click', function(e){ e.stopPropagation(); copyText(btn.getAttribute('data-copy'), '已复制'); });
    });
    host.querySelectorAll('[data-act="copy-notice"]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var bid = Number(btn.getAttribute('data-branch'));
        var b = (S.detail.branches||[]).filter(function(x){ return x.branch_id === bid; })[0];
        if(!b) return;
        var text = '【信息采集通知】' + (S.detail.title) + '\n' + b.branch + '：请于 ' + S.detail.due_date + ' 前完成本次信息核对。\n填报入口（支部专属）：' + (b.link || '') + '\n请使用本人学号 + 姓名核验后填写；链接仅限本支部人员使用，请勿转发给其他支部。';
        copyText(text, '通知文案已复制');
      });
    });
    host.querySelectorAll('[data-qr-src]').forEach(function(img){});
    host.querySelectorAll('[data-qr-download]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var bid = Number(btn.getAttribute('data-qr-download'));
        var b = (S.detail.branches||[]).filter(function(x){ return x.branch_id === bid; })[0];
        if(!b || !b.qr) return;
        var a = document.createElement('a'); a.href = b.qr; a.download = '支部填报二维码_' + b.branch + '.svg'; document.body.appendChild(a); a.click(); a.remove(); toast('二维码已下载');
      });
    });
    var go = $('tfGo'); if(go){ go.addEventListener('click', function(){ applyTaskFilters(); }); }
    ['tfStatus','tfBranch'].forEach(function(id){ var el=$(id); if(el){ el.addEventListener('change', function(){ applyTaskFilters(); }); } });
    var tfQ = $('tfQ'); if(tfQ){ tfQ.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); applyTaskFilters(); } }); }
    var imp = $('importFile'); if(imp){
      imp.addEventListener('change', function(){
        var file = imp.files && imp.files[0]; if(!file) return;
        var reader = new FileReader();
        reader.onload = async function(){
          var b64 = String(reader.result || '').split(',')[1] || '';
          try{
            var data = await wsApi('/api/collect-tasks/' + S.taskId + '/import', {method:'POST', body:{filename:file.name, content_base64:b64}});
            S.importResult = data; toast('导入完成：成功 ' + data.success + ' 行，失败 ' + data.failed + ' 行'); await loadList(); await loadDetail();
          }catch(e){ toast(e.message || '导入失败'); }
        };
        reader.readAsDataURL(file); imp.value = '';
      });
    }
  }

  function applyTaskFilters(){
    var b = $('tfBranch'), st = $('tfStatus'), q = $('tfQ');
    S.taskFilters = { branch_id: b ? b.value : '', status: st ? st.value : '', q: q ? q.value.trim() : '' };
    loadDetail().catch(function(e){ toast(e.message); });
  }

  async function refreshAll(){ await loadList(); if(S.taskId){ await loadDetail(); } }

  async function doPublish(){
    try{
      var d = await wsApi('/api/collect-tasks/' + S.taskId + '/publish', {method:'POST', body:{base_url:location.origin}});
      toast('已发布：' + d.counts.total + ' 人，' + d.branches.length + ' 个支部'); await refreshAll();
    }catch(e){ toast(e.message); }
  }
  async function doRemind(btn){
    btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>生成中…';
    try{
      S.remind = await wsApi('/api/collect-tasks/' + S.taskId + '/remind', {method:'POST', body:{base_url:location.origin}});
      toast('催办文案已生成，可复制到支部群'); paintDetail();
    }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '催办未交'; }
  }
  async function doCollectAll(btn){
    if(!confirm('对所有已上交的支部执行规则校验并确认收齐吗？阻断项会自动退回本人补正，通过项会写回台账。')) return;
    btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>收齐中…';
    try{ var d = await wsApi('/api/collect-tasks/' + S.taskId + '/collect-all', {method:'POST'}); toast(d.message); await refreshAll(); }
    catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '一键收齐已上交支部'; }
  }
  async function doCloseTask(){
    if(!confirm('关闭后支部填报链接与提交入口停用，确定关闭任务吗？')) return;
    try{ await wsApi('/api/collect-tasks/' + S.taskId + '/close', {method:'POST'}); toast('任务已关闭'); await refreshAll(); }catch(e){ toast(e.message); }
  }
  async function doRotate(branchId, btn){
    if(!confirm('重新生成后，旧链接和旧二维码立即失效，需要重新发给该支部。确定继续吗？')) return;
    btn.disabled = true;
    try{ await wsApi('/api/collect-tasks/' + S.taskId + '/branches/' + branchId + '/rotate-token', {method:'POST', body:{base_url:location.origin}}); toast('已重生成专属链接，旧链接已失效'); await loadDetail(); }
    catch(e){ toast(e.message); btn.disabled = false; }
  }
  async function doBranchAction(branchId, action, btn){
    var tips = { submit:'确认本支部答卷全部提交、核对无误并上交学院吗？', withdraw:'撤回上交后支部可继续核对或补正，确定撤回吗？', collect:'确认收齐本支部吗？将逐人执行规则校验，阻断项退回补正，通过项写回台账。' };
    if(!confirm(tips[action] || '确定执行吗？')) return;
    btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>处理中…';
    try{
      var d = await wsApi('/api/collect-tasks/' + S.taskId + '/branches/' + branchId + '/' + action, {method:'POST'});
      toast(d.message || '操作完成'); await refreshAll();
    }catch(e){
      toast(e.message); btn.disabled = false; btn.textContent = action === 'submit' ? '核对无误，上交学院' : action === 'withdraw' ? '撤回上交' : '确认收齐本支部';
    }
  }
  async function doReturnTarget(no){
    var reason = prompt('退回补正原因（必填，如：班级信息有误，请核对后重交）');
    if(reason === null) return;
    reason = reason.trim(); if(reason.length < 2){ toast('退回原因至少 2 个字'); return; }
    try{ var d = await wsApi('/api/collect-tasks/' + S.taskId + '/targets/' + encodeURIComponent(no) + '/return', {method:'POST', body:{reason:reason}}); toast(d.message || '已退回补正'); await refreshAll(); }
    catch(e){ toast(e.message); }
  }
  async function doReview(no, action){
    var comment = prompt(action === 'approve' ? '审核意见（通过可留空）' : '审核退回原因（必填）', '');
    if(comment === null) return;
    comment = comment.trim(); if(action === 'return' && comment.length < 2){ toast('退回必须填写原因'); return; }
    try{ var d = await wsApi('/api/collect-tasks/' + S.taskId + '/targets/' + encodeURIComponent(no) + 'review.html', {method:'POST', body:{action:action, comment:comment}}); toast(action === 'approve' ? '审核通过' : '审核已退回并回滚写回'); await refreshAll(); }
    catch(e){ toast(e.message); }
  }

  // ---------- 代填 / 核对答卷 ----------
  function openProxyTarget(no){
    var d = S.detail; var t = (d.targets||[]).filter(function(x){ return x.student_no === no; })[0];
    if(!t) return;
    var fields = d.fields || [];
    var html = '<div class="w-callout">正在代填/核对：<b>' + esc(t.name) + '</b>（' + esc(t.student_no) + '）· ' + esc(t.branch) + ' · 当前状态 ' + esc(t.status) + '</div>';
    if(t.return_reason) html += '<div class="w-callout red" style="margin-top:8px">退回原因：' + esc(t.return_reason) + '</div>';
    html += '<div class="w-form" style="margin-top:12px">';
    fields.forEach(function(f){
      var v = (t.answers || {})[f.key];
      if(v === null || v === undefined) v = '';
      if(typeof v === 'string' && v.indexOf('*') > -1) v = '';
      var req = f.required ? '<em>*</em>' : '';
      html += '<div class="w-field" data-pf="' + esc(f.key) + '" data-pt="' + esc(f.type) + '">';
      if(f.type === 'attachment'){
        var atts = (t.attachments||[]).filter(function(a){ return a.field_key === f.key; });
        html += '<label>' + esc(f.label) + req + '</label>' + (atts.length ? atts.map(function(a){ return '<div class="w-attach"><span class="name">' + esc(a.original_name) + '</span><a href="/api/collect-tasks/' + S.taskId + '/attachments/' + a.id + '" target="_blank" class="w-btn xs">下载</a></div>'; }).join('') : '<div class="w-muted">本人尚未上传附件（附件由本人通过专属链接上传）</div>') + '</div>';
      } else if(f.type === 'select'){
        html += '<label>' + esc(f.label) + req + '</label><select class="w-select" data-pv="' + esc(f.key) + '"><option value="">请选择</option>' + (f.options||[]).map(function(o){ return '<option' + (String(v)===String(o)?' selected':'') + '>' + esc(o) + '</option>'; }).join('') + '</select></div>';
      } else if(f.type === 'multiselect'){
        var arr = Array.isArray(v) ? v : [];
        html += '<label>' + esc(f.label) + req + '</label><div class="w-chips">' + (f.options||[]).map(function(o){ return '<label class="w-check" style="margin-right:8px"><input type="checkbox" data-pm="' + esc(f.key) + '" value="' + esc(o) + '"' + (arr.indexOf(o)>-1?' checked':'') + '>' + esc(o) + '</label>'; }).join('') + '</div></div>';
      } else if(f.type === 'textarea'){
        html += '<label>' + esc(f.label) + req + '</label><textarea class="w-textarea" data-pv="' + esc(f.key) + '">' + esc(v) + '</textarea></div>';
      } else {
        var typ = f.type === 'date' ? 'date' : (f.type === 'number' ? 'number' : (f.type === 'phone' ? 'tel' : 'text'));
        html += '<label>' + esc(f.label) + req + (f.max_len ? '<small style="font-weight:500;color:#A49D96;margin-left:auto">≤' + f.max_len + '字</small>' : '') + '</label><input class="w-input" data-pv="' + esc(f.key) + '" type="' + typ + '" value="' + esc(v) + '"' + (typ==='number'?' step="1"':'') + '></div>';
      }
    });
    html += '</div>';
    wsOpenWizard('代填 / 核对答卷', esc(t.name) + ' · ' + esc(t.student_no) + ' · ' + esc(t.branch), html);
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="pCancel" type="button" style="margin-right:auto">取消</button><button class="w-btn" id="pDraft" type="button">保存草稿</button><button class="w-btn primary" id="pSubmit" type="button">校验并提交</button>';
    $('pCancel').onclick = function(){ wsCloseWizard(); };
    function gather(){
      var out = {};
      document.querySelectorAll('#wspWizBody [data-pf]').forEach(function(box){
        var key = box.getAttribute('data-pf'), typ = box.getAttribute('data-pt');
        if(typ === 'attachment') return;
        if(typ === 'multiselect'){
          var vals = []; box.querySelectorAll('[data-pm]:checked').forEach(function(c){ vals.push(c.value); }); out[key] = vals;
        } else {
          var el = box.querySelector('[data-pv]'); out[key] = el ? el.value.trim() : '';
        }
      });
      return out;
    }
    async function save(submit, btn){
      btn.disabled = true; var old = btn.textContent; btn.innerHTML = '<span class="w-spin"></span>处理中…';
      try{
        await wsApi('/api/collect-tasks/' + S.taskId + '/targets/' + encodeURIComponent(no) + '/save', {method:'POST', body:{answers:gather(), submit:submit}});
        wsCloseWizard(); toast(submit ? '已校验并提交' : '代填草稿已保存'); await refreshAll();
      }catch(e){
        var errs = e.detail && e.detail.errors ? e.detail.errors : [];
        toast(e.message + (errs.length ? '：' + errs.slice(0,2).map(function(x){ return (x.label||'') + ' ' + (x.message||''); }).join('；') : ''));
        btn.disabled = false; btn.textContent = old;
      }
    }
    $('pDraft').onclick = function(){ save(false, this); };
    $('pSubmit').onclick = function(){ save(true, this); };
  }

  // ---------- 新建自定义字段包 ----------
  function openNewPkg(){
    var rows = [{label:'', type:'text', options:'', required:false}];
    function bodyHtml(){
      return '<div class="w-callout">自定义字段包用于采集名册字段之外的小范围信息；按字段最小化要求，字段名称或提示中不得包含身份证、住址、家庭地址、成绩。</div>' +
        '<div class="w-row" style="margin-top:10px"><div class="w-field"><label>字段包名称 <em>*</em></label><input class="w-input" id="npName" maxlength="40" placeholder="例如：2026年春季培训统计包"></div>' +
        '<div class="w-field"><label>说明</label><input class="w-input" id="npDesc" maxlength="200" placeholder="用途说明（可空）"></div></div>' +
        '<div class="w-card-hd" style="margin-top:14px"><h3>字段列表</h3><div class="right"><button class="w-btn soft xs" type="button" id="npAdd">＋ 添加字段</button></div></div>' +
        '<div id="npRows"></div>';
    }
    wsOpenWizard('新建自定义字段包', '字段由管理员定义；选项字段用逗号分隔选项', bodyHtml());
    function paint(){
      $('npRows').innerHTML = rows.map(function(r, i){
        return '<div class="w-item" data-row="' + i + '" style="margin-top:7px"><div class="w-row">' +
          '<div class="w-field" style="flex:2"><label>字段名称 <em>*</em></label><input class="w-input" data-np="label" value="' + esc(r.label) + '" maxlength="30" placeholder="例如：培训学时"></div>' +
          '<div class="w-field" style="flex:1"><label>类型</label><select class="w-select" data-np="type">' + ['text','textarea','date','number','select','multiselect','phone','attachment'].map(function(t){ return '<option value="' + t + '"' + (r.type===t?' selected':'') + '>' + typeLabel(t) + '</option>'; }).join('') + '</select></div>' +
          '<div class="w-field" style="flex:2"><label>选项（单选/多选必填）</label><input class="w-input" data-np="options" value="' + esc(r.options) + '" placeholder="选项一,选项二"></div>' +
          '<div class="w-field" style="flex:0 0 auto;justify-content:flex-end"><label class="w-check" style="height:36px"><input type="checkbox" data-np="required"' + (r.required?' checked':'') + '>必填</label></div>' +
          '<div class="w-field" style="flex:0 0 auto;justify-content:flex-end"><button class="w-btn danger xs" type="button" data-np-del="' + i + '" style="margin-bottom:4px">删除</button></div>' +
          '</div></div>';
      }).join('');
      $('npRows').querySelectorAll('[data-row]').forEach(function(rowEl){
        var i = Number(rowEl.getAttribute('data-row'));
        rowEl.querySelectorAll('[data-np]').forEach(function(el){
          var k = el.getAttribute('data-np');
          el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function(){ rows[i][k] = el.type === 'checkbox' ? el.checked : el.value; });
        });
        rowEl.querySelector('[data-np-del]').addEventListener('click', function(){ if(rows.length <= 1){ toast('至少保留 1 个字段'); return; } rows.splice(i,1); paint(); });
      });
    }
    paint();
    $('npAdd').onclick = function(){ rows.push({label:'', type:'text', options:'', required:false}); paint(); };
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="npCancel" type="button" style="margin-right:auto">取消</button><button class="w-btn primary" id="npSave" type="button">保存字段包</button>';
    $('npCancel').onclick = function(){ wsCloseWizard(); };
    $('npSave').onclick = async function(){
      var name = ($('npName').value || '').trim(); if(name.length < 2){ toast('字段包名称至少 2 个字'); return; }
      var fields = rows.map(function(r){ return {label:(r.label||'').trim(), type:r.type, options:r.options, required:!!r.required}; }).filter(function(f){ return f.label; });
      if(!fields.length){ toast('至少填写 1 个字段名称'); return; }
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>保存中…';
      try{
        await wsApi('/api/collect-packages', {method:'POST', body:{name:name, description:($('npDesc').value||'').trim(), fields:fields}});
        wsCloseWizard(); toast('字段包已保存'); await loadList(); await loadPackages();
      }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '保存字段包'; }
    };
  }

  // ---------- 事件绑定与启动 ----------
  function bind(){
    $('topTabs').addEventListener('click', function(e){
      var tab = e.target.closest('.w-tab'); if(!tab) return;
      S.tab = tab.getAttribute('data-tab');
      document.querySelectorAll('.w-tab').forEach(function(x){ x.classList.toggle('on', x === tab); });
      $('tabTasks').hidden = S.tab !== 'tasks'; $('tabPackages').hidden = S.tab !== 'packages';
      if(S.tab === 'packages') loadPackages();
    });
    $('statusSeg').addEventListener('click', function(e){
      var b = e.target.closest('button'); if(!b) return;
      S.status = b.getAttribute('data-st') || '';
      document.querySelectorAll('#statusSeg button').forEach(function(x){ x.classList.toggle('on', x === b); });
      renderTasks();
    });
    $('taskSearch').addEventListener('input', wsDebounce(function(){ S.q = $('taskSearch').value.trim(); renderTasks(); }, 180));
    $('taskList').addEventListener('click', function(e){
      var card = e.target.closest('[data-open-task]'); if(!card) return;
      openTask(Number(card.getAttribute('data-open-task')));
    });
    $('newTaskBtn').addEventListener('click', function(){ if(!(S.list && S.list.viewer.caps.manage)){ toast('只有统筹管理员可以新建采集任务'); return; } openNewTaskWizard(); });
    $('newPkgBtn').addEventListener('click', openNewPkg);
  }

  async function boot(){
    bind();
    try{
      await Promise.all([loadList(), loadPackages(), loadOrg()]);
      renderHeader(); renderTasks(); renderPackages();
    }catch(e){ $('taskList').innerHTML = '<div class="w-card"><div class="w-empty">加载失败：' + esc(e.message) + '</div></div>'; }
  }
  boot();
})();