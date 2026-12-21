/* 党枢 · 数据出口：快照口径、党员e家模板与导出、增量维护、留痕回滚、导出留痕 */
(function(){
  var S = { caps:{}, year:new Date().getFullYear(), presets:[], snapshots:[], templates:[], fields:[], org:null,
    incOptions:[], incSelected:null, transfers:[], incType:'new_party_member', auditTab:'changes', changes:[], exports:[], ef:null };
  function $(id){ return document.getElementById(id); }
  function esc(s){ return window.wsEsc(s); }
  function toast(m){ window.wsToast(m); }
  function today(){
    var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function copyFallback(t){
    try{
      var ta = document.createElement('textarea');
      ta.value = t; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      toast(ok ? '已复制' : '复制失败');
    }catch(e){ toast('复制失败'); }
  }
  function copy(t){
    if(navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext){
      navigator.clipboard.writeText(t).then(function(){ toast('已复制'); }).catch(function(){ copyFallback(t); });
    } else { copyFallback(t); }
  }

  async function boot(){
    bind();
    $('snapYear').value = S.year; $('incDate').value = today();
    try{
      var me = await wsApi('/api/auth/me'); S.caps = me.capabilities || {};
    }catch(e){}
    var can = !!S.caps.manage;
    $('outRole').outerHTML = '<span id="outRole">' + (S.caps.export ? '<span class="w-badge green">可导出 · ' + (can ? '可维护' : '只读') + '</span>' : '<span class="w-badge gray">当前账号不可导出</span>') + '</span>';
    if(!S.caps.view_sensitive && $('efRevealWrap')) $('efRevealWrap').style.display = 'none';
    await Promise.all([loadPresets(), loadSnapshots(), loadTemplates(), loadOrg(), loadIncrOptions(), loadTransfers()]);
    try{ var hs = await wsApi('/api/health'); if(hs){ } }catch(e){}
  }

  function bind(){
    $('outTabs').addEventListener('click', function(e){
      var tab = e.target.closest('.w-tab'); if(!tab) return;
      document.querySelectorAll('.w-tab').forEach(function(x){ x.classList.toggle('on', x === tab); });
      var t = tab.getAttribute('data-tab');
      ['snap','efamily','incr'].forEach(function(k){ var el = $('tab' + (k==='snap'?'Snap':k==='efamily'?'Efamily':'Incr')); if(el) el.hidden = k !== t; });
      if(t === 'snap') loadSnapshots();
      if(t === 'incr') loadTransfers();
    });
    $('snapRefresh').onclick = function(){ S.year = Number($('snapYear').value) || new Date().getFullYear(); loadPresets(); };
    $('efImportBtn').onclick = function(){ if(!S.caps.manage){ toast('只有统筹管理员可以导入模板'); return; } openTemplateWizard(); };
    $('efExportBtn').onclick = function(){ exportEfamily(); };
    $('efTemplate').onchange = fillEfMeta;
    $('incType').onchange = function(){ S.incType = $('incType').value; paintIncrFields(); };
    $('incPersonQ').addEventListener('input', wsDebounce(searchPersons, 220));
    $('incSubmit').onclick = submitIncremental;
  }

  // ---------- 快照与口径 ----------
  async function loadPresets(){
    try{
      var d = await wsApi('/api/dataout/presets?year=' + S.year);
      S.presets = d.items || [];
      $('snapGenAt').textContent = '生成时间：' + String(d.generated_at || '').replace('T',' ').slice(0,19);
      $('presetList').innerHTML = S.presets.map(function(p){
        var chips = (p.summary || []).map(function(s){ return '<span class="w-badge red">' + esc(s.label) + ' ' + s.value + (s.unit || '') + '</span>'; }).join(' ');
        return '<div class="w-card"><div class="w-card-hd"><h3>' + esc(p.label) + ' · ' + esc(p.title) + '</h3><span class="hint">当前 ' + p.row_count + ' 行</span><div class="right">' +
          '<button class="w-btn soft sm" data-dl-preset="' + esc(p.key) + '">直接导出 Excel</button>' +
          '<button class="w-btn primary sm" data-snap-preset="' + esc(p.key) + '">生成快照</button></div></div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">' + (chips || '<span class="w-muted">按当前年度口径计算</span>') + '</div></div>';
      }).join('');
      $('presetList').querySelectorAll('[data-dl-preset]').forEach(function(b){
        b.onclick = function(){ wsFetchDownload('/api/dataout/presets/' + encodeURIComponent(b.getAttribute('data-dl-preset')) + '/export.xlsx?year=' + S.year, '统计口径.xlsx'); setTimeout(loadExports, 600); };
      });
      $('presetList').querySelectorAll('[data-snap-preset]').forEach(function(b){
        b.onclick = async function(){
          var key = b.getAttribute('data-snap-preset'); b.disabled = true; b.textContent = '生成中…';
          try{
            var s = await wsApi('/api/dataout/snapshots', {method:'POST', body:{preset:key, year:S.year}});
            toast('快照已生成，校验码 ' + s.sha256_short); await loadSnapshots();
          }catch(e){ toast(e.message); } finally{ b.disabled = false; b.textContent = '生成快照'; }
        };
      });
    }catch(e){ $('presetList').innerHTML = '<div class="w-card"><div class="w-empty">口径计算失败：' + esc(e.message) + '</div></div>'; }
  }
  async function loadSnapshots(){
    try{
      var d = await wsApi('/api/dataout/snapshots');
      S.snapshots = d.items || [];
      if(!S.snapshots.length){ $('snapList').innerHTML = '<div class="w-empty">还没有生成过快照；点击上方任一「生成快照」即可冻结当前口径。</div>'; return; }
      $('snapList').innerHTML = '<div class="w-table-wrap"><table class="w-table"><thead><tr><th>编号</th><th>快照标题</th><th>口径</th><th>数据行</th><th>内容校验码</th><th>生成人 / 时间</th><th>操作</th></tr></thead><tbody>' + S.snapshots.map(function(s){
        return '<tr><td><b>#' + s.id + '</b></td><td>' + esc(s.title) + '</td><td>' + esc(s.preset) + ' · ' + esc((s.params||{}).year || '') + '</td><td>' + (s.payload && s.payload.rows ? s.payload.rows.length : 0) + '</td>' +
          '<td><code title="' + esc(s.sha256) + '">' + esc(s.sha256_short) + '</code> <button class="w-btn xs" data-copy-sha="' + esc(s.sha256) + '">复制</button></td>' +
          '<td>' + esc(s.created_by) + '<div class="w-meta">' + esc(wsShortDate(s.created_at)) + '</div></td>' +
          '<td class="actions"><button class="w-btn xs" data-view-snap="' + s.id + '">查看摘要</button><button class="w-btn xs" data-dl-snap="' + s.id + '">导出 Excel</button></td></tr>';
      }).join('') + '</tbody></table></div>';
      $('snapList').querySelectorAll('[data-view-snap]').forEach(function(b){
        b.onclick = function(){
          var s = S.snapshots.filter(function(x){ return x.id === Number(b.getAttribute('data-view-snap')); })[0]; if(!s) return;
          var p = s.payload || {};
          var rows = (p.rows || []).slice(0, 30).map(function(r){ return '<tr>' + (p.columns || []).map(function(c){ return '<td>' + esc(r[c]) + '</td>'; }).join('') + '</tr>'; }).join('');
          var html = '<div class="w-callout">快照 #' + s.id + ' · ' + esc(p.title || s.title) + ' · 年度 ' + esc((s.params||{}).year || '') + '<br>口径：' + esc(p.note || '') + '<br>内容校验码：<code>' + esc(s.sha256) + '</code></div>' +
            (rows ? '<div class="w-table-wrap" style="margin-top:10px"><table class="w-table"><thead><tr>' + (p.columns||[]).map(function(c){ return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="w-empty">该快照没有明细行</div>');
          wsOpenDrawer('快照详情 #' + s.id, s.title, html, '');
        };
      });
      $('snapList').querySelectorAll('[data-copy-sha]').forEach(function(b){ b.onclick = function(){ copy(b.getAttribute('data-copy-sha')); }; });
      $('snapList').querySelectorAll('[data-dl-snap]').forEach(function(b){ b.onclick = function(){ wsFetchDownload('/api/dataout/snapshots/' + b.getAttribute('data-dl-snap') + '/export.xlsx', '快照.xlsx'); setTimeout(loadExports, 600); }; });
    }catch(e){ $('snapList').innerHTML = '<div class="w-empty">加载失败：' + esc(e.message) + '</div>'; }
  }

  // ---------- 党员e家 ----------
  async function loadTemplates(){
    try{
      var d = await wsApi('/api/dataout/efamily/templates');
      S.templates = d.templates || []; S.fields = d.fields || [];
      $('efTemplate').innerHTML = S.templates.map(function(t){ return '<option value="' + t.id + '">' + esc(t.name) + (t.is_default ? '（默认）' : '') + ' · ' + t.headers.length + ' 列</option>'; }).join('');
      fillEfMeta();
      $('efTemplates').innerHTML = S.templates.map(function(t){
        var mapped = Object.keys(t.mapping || {}).filter(function(k){ return t.mapping[k]; }).length;
        var hs = t.headers.map(function(h){ return '<span class="w-badge ' + (t.mapping[h] ? 'green' : 'gray') + '" title="' + esc(t.mapping[h] || '未映射') + '">' + esc(h) + (t.mapping[h] ? ' → ' + fieldLabel(t.mapping[h]) : ' · 未映射') + '</span>'; }).join(' ');
        return '<div class="w-card"><div class="w-card-hd"><h3>' + esc(t.name) + '</h3>' + (t.is_default ? '<span class="w-badge red">默认模板</span>' : '') + '<span class="w-hint-style hint">已映射 ' + mapped + ' / ' + t.headers.length + ' 列</span><div class="right">' +
          '<button class="w-btn sm" data-ef-map="' + t.id + '" data-cap="manage">配置字段映射' + (S.caps.manage ? '' : '（只读）') + '</button></div></div>' +
          (t.note ? '<p class="w-small" style="margin:4px 0 8px;color:#7B736C">' + esc(t.note) + '</p>' : '') +
          '<div style="display:flex;gap:5px;flex-wrap:wrap">' + hs + '</div></div>';
      }).join('') || '<div class="w-card"><div class="w-empty">暂无模板</div></div>';
      $('efTemplates').querySelectorAll('[data-ef-map]').forEach(function(b){
        b.onclick = function(){ openMapping(Number(b.getAttribute('data-ef-map'))); };
        if(!S.caps.manage){ b.style.display = 'none'; }
      });
    }catch(e){ $('efTemplates').innerHTML = '<div class="w-card"><div class="w-empty">模板加载失败：' + esc(e.message) + '</div></div>'; }
  }
  function fieldLabel(key){ var f = S.fields.filter(function(x){ return x.key === key; })[0]; return f ? f.label : key; }
  function fillEfMeta(){
    var t = S.templates.filter(function(x){ return String(x.id) === $('efTemplate').value; })[0];
    $('efMeta').textContent = t ? ('当前模板：' + t.name + ' · ' + t.note + ' · 共 ' + t.headers.length + ' 列') : '';
  }
  async function loadOrg(){
    try{
      S.org = await wsApi('/api/org/tree');
      var branches = []; (S.org.tree||[]).forEach(function(c){ (c.branches||[]).forEach(function(b){ branches.push(b); }); });
      $('efBranch').innerHTML = '<option value="">全部支部</option>' + branches.map(function(b){ return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('');
      var stages = ['入党申请人','入党积极分子','发展对象','预备党员','正式党员'];
      $('efStage').innerHTML = '<option value="">全部阶段</option>' + stages.map(function(s){ return '<option>' + s + '</option>'; }).join('');
    }catch(e){}
  }
  function exportEfamily(){
    var tid = $('efTemplate').value; if(!tid){ toast('没有可用模板'); return; }
    var q = ['template_id=' + encodeURIComponent(tid)];
    if($('efBranch').value) q.push('branch_id=' + encodeURIComponent($('efBranch').value));
    if($('efStage').value) q.push('stage=' + encodeURIComponent($('efStage').value));
    if($('efReveal').checked) q.push('reveal_sensitive=1');
    wsFetchDownload('/api/dataout/efamily/export.xlsx?' + q.join('&'), '党员e家导出.xlsx');
    toast('正在导出并自动回读核对，完成后将写入导出留痕');
    setTimeout(function(){ loadExports(); }, 900);
  }
  function openTemplateWizard(){
    var html = '<div class="w-callout">上传党员e家系统导出的空白模板 Excel（读取首行表头），或直接粘贴表头名称；系统自动按同名/包含匹配标准字段，导入后可继续手工调整映射。</div>' +
      '<div class="w-form" style="margin-top:10px"><div class="w-row"><div class="w-field"><label>模板名称 <em>*</em></label><input class="w-input" id="etName" maxlength="50" placeholder="例如：党员e家信息采集正式模板"></div>' +
      '<div class="w-field"><label>备注</label><input class="w-input" id="etNote" maxlength="120" placeholder="可空"></div></div>' +
      '<div class="w-field"><label>上传模板 Excel（.xlsx）</label><input type="file" id="etFile" accept=".xlsx"></div>' +
      '<div class="w-field"><label>或粘贴表头（每行一列，或逗号分隔）</label><textarea class="w-textarea" id="etHeaders" placeholder="姓名&#10;性别&#10;身份证号"></textarea></div></div>';
    wsOpenWizard('导入党员e家模板', '读取首行表头并自动匹配标准字段', html);
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="etCancel" style="margin-right:auto" type="button">取消</button><button class="w-btn primary" id="etSave" type="button">导入并匹配</button>';
    $('etCancel').onclick = function(){ wsCloseWizard(); };
    $('etSave').onclick = async function(){
      var name = ($('etName').value||'').trim(); if(name.length < 2){ toast('请填写模板名称'); return; }
      var payload = { name:name, note:($('etNote').value||'').trim(), is_default:true };
      var file = $('etFile').files && $('etFile').files[0];
      var txt = ($('etHeaders').value||'').trim();
      if(file){ payload.content_base64 = await fileToBase64(file); }
      else if(txt){ payload.headers = txt.split(/[\n,，、;；]+/).map(function(x){ return x.trim(); }).filter(Boolean); }
      else { toast('请上传模板 Excel 或粘贴表头'); return; }
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>导入中…';
      try{
        var t = await wsApi('/api/dataout/efamily/templates', {method:'POST', body:payload});
        wsCloseWizard(); toast('模板已导入，自动匹配 ' + Object.keys(t.mapping || {}).filter(function(k){ return t.mapping[k]; }).length + ' 列'); await loadTemplates();
      }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '导入并匹配'; }
    };
  }
  function fileToBase64(file){
    return new Promise(function(resolve, reject){
      var r = new FileReader(); r.onload = function(){ resolve(String(r.result || '').split(',')[1] || ''); }; r.onerror = reject; r.readAsDataURL(file);
    });
  }
  function openMapping(tid){
    var t = S.templates.filter(function(x){ return x.id === tid; })[0]; if(!t) return;
    var html = '<div class="w-callout">为模板每一列选择对应的标准字段；留空表示导出时该列不填。字段名（敏感）仅在有权限并勾选带敏感字段导出时才会输出明文。</div>' +
      '<div class="w-form" style="margin-top:10px"><div class="w-row"><div class="w-field"><label>模板名称</label><input class="w-input" id="emName" value="' + esc(t.name) + '" maxlength="50"></div>' +
      '<div class="w-field"><label>备注</label><input class="w-input" id="emNote" value="' + esc(t.note) + '" maxlength="120"></div></div>' +
      '<div style="margin-top:8px">' + t.headers.map(function(h){
        var cur = (t.mapping || {})[h] || '';
        return '<div class="w-inline" style="margin-top:7px;padding:7px 9px;border:1px solid #EEE7E0;border-radius:11px;background:#FCFBF9"><b style="min-width:120px;font-size:12.5px">' + esc(h) + '</b>' +
          '<select class="w-select" data-emap="' + esc(h) + '" style="max-width:260px;margin-left:auto"><option value="">不导出（留空）</option>' + S.fields.map(function(f){ return '<option value="' + esc(f.key) + '"' + (cur===f.key?' selected':'') + '>' + esc(f.label) + '</option>'; }).join('') + '</select></div>';
      }).join('') + '</div>' +
      '<label class="w-check" style="margin-top:10px"><input type="checkbox" id="emDefault"' + (t.is_default?' checked':'') + '> 设为默认模板</label></div>';
    wsOpenWizard('配置模板字段映射', t.name + ' · ' + t.headers.length + ' 列', html);
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="emCancel" style="margin-right:auto" type="button">取消</button><button class="w-btn primary" id="emSave" type="button">保存映射</button>';
    $('emCancel').onclick = function(){ wsCloseWizard(); };
    $('emSave').onclick = async function(){
      var mapping = {};
      document.querySelectorAll('#wspWizBody [data-emap]').forEach(function(sel){ mapping[sel.getAttribute('data-emap')] = sel.value; });
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>保存中…';
      try{
        await wsApi('/api/dataout/efamily/templates/' + tid, {method:'PUT', body:{name:($('emName').value||'').trim(), note:($('emNote').value||'').trim(), mapping:mapping, is_default:$('emDefault').checked}});
        wsCloseWizard(); toast('映射已保存'); await loadTemplates();
      }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '保存映射'; }
    };
  }

  // ---------- 增量维护 ----------
  async function loadIncrOptions(){
    try{
      var d = await wsApi('/api/dataout/incremental/options');
      S.incOptions = (d.options || []);
      $('incType').innerHTML = S.incOptions.map(function(o){ return '<option value="' + o.key + '">' + esc(o.label) + '</option>'; }).join('');
      S.incType = $('incType').value;
      paintIncrFields();
    }catch(e){}
  }
  function paintIncrFields(){
    var opt = S.incOptions.filter(function(x){ return x.key === S.incType; })[0];
    $('incHint').textContent = opt ? opt.hint : '';
    $('incPosWrap').hidden = S.incType !== 'position_change';
    $('incDestWrap').hidden = !(S.incType === 'transfer_out' || S.incType === 'transfer_in');
    $('incOverwrite').closest('.w-field').style.display = (S.incType === 'new_party_member' || S.incType === 'regularize') ? '' : 'none';
  }
  async function searchPersons(){
    var q = ($('incPersonQ').value||'').trim(); if(q.length < 1){ $('incPersonList').innerHTML = ''; return; }
    try{
      var d = await wsApi('/api/persons/search?q=' + encodeURIComponent(q) + '&limit=8');
      var items = d.items || [];
      $('incPersonList').innerHTML = items.length ? items.map(function(p){
        return '<button type="button" class="w-btn xs" data-pick-person="' + esc(p.student_no) + '" style="margin:2px 4px 2px 0">' + esc(p.name) + ' · ' + esc(p.student_no) + ' · ' + esc((p.class_name||'')) + ' · ' + esc(p.stage||'') + '</button>';
      }).join('') : '<span class="w-muted">未找到匹配人员</span>';
      $('incPersonList').querySelectorAll('[data-pick-person]').forEach(function(b){
        b.onclick = function(){
          var p = items.filter(function(x){ return x.student_no === b.getAttribute('data-pick-person'); })[0];
          S.incSelected = p;
          $('incSelected').innerHTML = '<span class="w-badge green">已选：' + esc(p.name) + '（' + esc(p.student_no) + '）</span> <span class="w-muted">' + esc(p.branch_name || '') + ' · ' + esc(p.class_name || '') + ' · 当前阶段 ' + esc(p.stage || '—') + ' · 职务 ' + esc(p.position || '—') + '</span>';
        };
      });
    }catch(e){ $('incPersonList').innerHTML = '<span class="w-muted">搜索失败：' + esc(e.message) + '</span>'; }
  }
  async function submitIncremental(){
    if(!S.caps.manage){ toast('只有统筹管理员可以执行增量维护'); return; }
    if(!S.incSelected){ toast('请先搜索并选择要维护的人员'); return; }
    if(!$('incDate').value){ toast('请选择生效日期'); return; }
    var payload = { type:S.incType, student_no:S.incSelected.student_no, effective_date:$('incDate').value, note:($('incNote').value||'').trim() };
    if(S.incType === 'position_change') payload.position = ($('incPosition').value||'').trim();
    if(S.incType === 'transfer_out' || S.incType === 'transfer_in') payload.destination = ($('incDest').value||'').trim();
    if(S.incType === 'new_party_member' || S.incType === 'regularize') payload.overwrite_date = $('incOverwrite').checked;
    var btn = $('incSubmit'); btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>写入中…';
    try{
      var r = await wsApi('/api/dataout/incremental', {method:'POST', body:payload});
      $('incResult').innerHTML = '<div class="w-callout green" style="margin-top:10px"><b>已处理：</b>' + esc(r.message) + (r.audit_id ? ' · 已记入数据历史，可到「设置 → 数据历史」查看或恢复' : '') + '</div>';
      toast(r.message || '已写入'); S.incSelected = null; $('incSelected').innerHTML = ''; $('incPersonQ').value = ''; $('incPersonList').innerHTML = ''; $('incNote').value = '';
      await Promise.all([loadTransfers(), loadChanges(), loadExports()]);
    }catch(e){ toast(e.message); }
    finally{ btn.disabled = false; btn.textContent = '确认并写入台账（留痕）'; }
  }
  async function loadTransfers(){
    try{
      var d = await wsApi('/api/dataout/transfers?limit=80');
      S.transfers = d.items || [];
      if(!S.transfers.length){ $('transferList').innerHTML = '<div class="w-empty">暂无转出或转入登记记录</div>'; return; }
      $('transferList').innerHTML = '<div class="w-table-wrap"><table class="w-table"><thead><tr><th>姓名 / 档案号</th><th>方向</th><th>生效日期</th><th>去向 / 来源</th><th>备注</th><th>登记人 / 时间</th></tr></thead><tbody>' + S.transfers.map(function(t){
        return '<tr><td><b>' + esc(t.name || '') + '</b><div class="w-meta">' + esc(t.student_no || '') + '</div></td><td>' + (t.direction === '转出' ? '<span class="w-badge amber">转出</span>' : '<span class="w-badge green">转入</span>') + '</td><td>' + esc(t.effective_date || '') + '</td><td>' + esc(t.destination || '') + '</td><td>' + esc(t.note || '—') + '</td><td>' + esc(t.operator || '') + '<div class="w-meta">' + esc(wsShortDate(t.created_at)) + '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
    }catch(e){ $('transferList').innerHTML = '<div class="w-empty">加载失败：' + esc(e.message) + '</div>'; }
  }

  // ---------- 数据回溯与导出留痕 ----------
  function rtValue(v){ return (v === null || v === undefined || v === '') ? '空' : String(v); }
  function rtDateHtml(ts){
    ts = String(ts || '');
    var d = ts.slice(0, 10), t = ts.slice(11, 16);
    return '<div class="rt-date"><b>' + esc(d.slice(5) || '—') + '</b>' + esc(d.slice(0, 4)) + (t ? '<br>' + esc(t) : '') + '</div>';
  }
  function rtStatusBadge(c){
    var cls = c.status === '可恢复' ? 'red' : (c.status === '已恢复' ? 'green' : 'gray');
    return '<span class="w-badge ' + cls + '">' + esc(c.status || '—') + '</span>';
  }
  function rtDiffHtml(c){
    if(c.status === '初始基线') return '<span>' + esc(c.baseline_summary || '系统导入初始台账') + '</span>';
    var diff = c.diff || [];
    if(!diff.length) return '<span class="w-muted">无字段差异</span>';
    return diff.slice(0, 2).map(function(x){
      return '<span><b>' + esc(x.label) + '</b> <span class="rt-old">' + esc(rtValue(x.before)) + '</span><span class="rt-arrow"> → </span><span class="rt-new">' + esc(rtValue(x.after)) + '</span></span>';
    }).join('') + (diff.length > 2 ? '<span class="w-muted">等 ' + diff.length + ' 项</span>' : '');
  }
  function renderRtStats(s){
    s = s || {};
    var baseVal = (s.baseline_persons !== null && s.baseline_persons !== undefined) ? String(s.baseline_persons) : (s.baseline_at ? wsShortDate(s.baseline_at).slice(0, 10) : '—');
    var baseLabel = (s.baseline_persons !== null && s.baseline_persons !== undefined) ? '基线人数' : '基线时间';
    $('rtStats').innerHTML =
      '<div class="rt-stat"><b>' + (s.total_changes || 0) + '</b><small>累计变更</small></div>' +
      '<div class="rt-stat red"><b>' + (s.recoverable || 0) + '</b><small>可恢复</small></div>' +
      '<div class="rt-stat green"><b>' + (s.restored || 0) + '</b><small>已恢复</small></div>' +
      '<div class="rt-stat"><b>' + esc(baseVal) + '</b><small>' + baseLabel + '</small></div>';
    $('rtNote').textContent = '共 ' + (s.matched || 0) + ' 条记录' + (s.last_change_at ? (' · 最近变更 ' + wsShortDate(s.last_change_at)) : '');
  }
  function openChangeDrawer(c){
    var body = '';
    var headMeta = [];
    if(c.person_name) headMeta.push('姓名：' + esc(c.person_name));
    if(c.record_id && String(c.record_id).indexOf('ledger-') !== 0) headMeta.push('档案号：' + esc(c.record_id));
    if(c.branch_name) headMeta.push('支部：' + esc(c.branch_name));
    if(c.class_name) headMeta.push('班级：' + esc(c.class_name));
    body += '<div class="rt-detail-title">记录信息</div>' +
      '<div class="w-small" style="line-height:2;color:#5D5751">' + (headMeta.length ? headMeta.join('<br>') : '系统台账记录') + '</div>' +
      '<div class="w-small" style="line-height:2;color:#7B746E;margin-top:4px">来源：' + esc(c.source_label || '—') + ' · 操作人：' + esc(c.operator || '—') + '<br>时间：' + esc(wsShortDate(c.created_at)) + ' · 状态：' + rtStatusBadge(c) + '</div>';
    if(c.status === '初始基线'){
      body += '<div class="rt-detail-title">基线说明</div><div class="w-empty" style="text-align:left">' + esc(c.baseline_summary || '系统导入初始台账') + '。基线记录只用于留档，不支持恢复。</div>';
    } else {
      var diff = c.diff || [];
      body += '<div class="rt-detail-title">修改前后对照（' + diff.length + ' 项）</div>';
      if(diff.length){
        body += '<div class="rt-diff">' + diff.map(function(x){
          return '<div class="rt-diff-row"><span class="k">' + esc(x.label) + '</span><span class="b">' + esc(rtValue(x.before)) + '</span><span class="ar">→</span><span class="a">' + esc(rtValue(x.after)) + '</span></div>';
        }).join('') + '</div>';
      } else {
        body += '<div class="w-empty">这条记录没有可展示的字段差异。</div>';
      }
      if(c.status === '已恢复'){
        body += '<div class="rt-detail-title">当前状态</div><div class="w-small" style="color:#1C8764;line-height:1.8">这条变更涉及的字段已恢复到修改前值，无需重复恢复。</div>';
      } else if(c.status === '仅留痕'){
        body += '<div class="rt-detail-title">当前状态</div><div class="w-small" style="color:#8A837D;line-height:1.8">这条记录不属于人员档案的单条字段更新，仅作留档，不支持恢复。</div>';
      }
    }
    var foot = '<button class="w-btn sm" type="button" id="rtCloseBtn">关闭</button>';
    if(c.rollbackable && S.caps.manage){
      foot += '<button class="w-btn primary sm" type="button" id="rtRestoreBtn" data-rollback="' + c.id + '" style="margin-left:auto">恢复到变更前</button>';
    }
    wsOpenDrawer(c.person_name ? (c.person_name + ' · 数据回溯') : '数据回溯 #' + c.id, (c.source_label || '') + ' · ' + wsShortDate(c.created_at), body, foot);
    var cb = $('rtCloseBtn'); if(cb) cb.onclick = wsCloseDrawer;
    var rb = $('rtRestoreBtn');
    if(rb) rb.onclick = async function(){
      var id = c.id;
      if(!confirm('确认把这条记录涉及的 ' + (c.diff || []).length + ' 项字段恢复到修改前吗？恢复操作也会新增一条留痕。')) return;
      rb.disabled = true; rb.textContent = '正在恢复…';
      try{
        var r = await wsApi('/api/dataout/changes/' + id + '/rollback', {method:'POST', body:{}});
        toast(r.message || '已恢复'); wsCloseDrawer();
        await Promise.all([loadChanges(), loadExports()]);
      }catch(e){
        toast(e.message || '恢复失败'); rb.disabled = false; rb.textContent = '恢复到变更前';
      }
    };
  }
  async function loadChanges(){
    if(!S.caps.manage){ $('changeList').innerHTML = '<div class="w-empty">只有统筹管理员可以查看数据回溯记录</div>'; return; }
    var q = ($('chgQ').value||'').trim();
    try{
      var d = await wsApi('/api/dataout/changes?table=person&limit=80' + (q ? '&q=' + encodeURIComponent(q) : ''));
      S.changes = d.items || [];
      renderRtStats(d.summary || {});
      if(!S.changes.length){
        $('changeList').innerHTML = '<div class="w-empty">' + (q ? '没有找到匹配的数据回溯记录，换个姓名、档案号或支部试试。' : '暂无数据回溯记录') + '</div>';
        return;
      }
      var changes = S.changes.filter(function(c){ return c.status !== '初始基线'; });
      var note = '';
      if(!q && !changes.length){
        note = '<div class="w-empty" style="text-align:left;line-height:1.9;margin-bottom:10px">' +
          '<b style="color:#3A3531;font-size:13px">当前台账处于初始基线，还没有可追溯的修改</b><br>' +
          '现有 ' + ((d.summary && d.summary.baseline_persons) || '全部') + ' 人数据来自系统导入的初始台账，尚未经过信息采集写回或增量维护，所以暂时没有可以恢复的变更。<br>' +
          '当你确认收齐信息采集并写回，或在「增量维护」登记转正、职务变动等，修改前后的值会自动记录在这里，可随时点开查看并恢复。</div>';
      }
      var listHtml = '<div class="rt-list">' + S.changes.map(function(c){
        var title = c.person_name || (c.status === '初始基线' ? '全院党员台账（初始导入）' : c.record_id);
        var subBits = '';
        if(c.record_id && String(c.record_id).indexOf('ledger-') !== 0) subBits += '<span class="w-muted">' + esc(c.record_id) + '</span>';
        if(c.branch_name) subBits += '<span class="w-muted">' + esc(c.branch_name) + '</span>';
        return '<div class="rt-item" data-cid="' + c.id + '">' + rtDateHtml(c.created_at) +
          '<div class="rt-main"><div class="rt-title"><span>' + esc(title) + '</span>' + (c.status === '初始基线' ? '' : '<span class="w-badge gray">' + esc(c.source_label || '业务维护') + '</span>') + rtStatusBadge(c) + '</div>' +
          '<div class="rt-sub">' + subBits + rtDiffHtml(c) + '</div></div>' +
          '<div class="rt-side"><span class="rt-op">' + esc(c.operator || '') + '</span><span class="rt-op">查看详情 ›</span></div></div>';
      }).join('') + '</div>';
      $('changeList').innerHTML = note + listHtml;
      $('changeList').querySelectorAll('.rt-item').forEach(function(el){
        el.onclick = function(){
          var cid = Number(el.getAttribute('data-cid'));
          var c = S.changes.filter(function(x){ return x.id === cid; })[0];
          if(c) openChangeDrawer(c);
        };
      });
    }catch(e){ $('changeList').innerHTML = '<div class="w-empty">加载失败：' + esc(e.message) + '</div>'; }
  }
  async function loadExports(){
    var box = $('exportList');
    if(!box) return; /* 导出留痕统一收进「设置 → 数据历史」，本页不再重复展示 */
    try{
      var d = await wsApi('/api/dataout/exports?limit=80');
      S.exports = d.items || [];
      if(!S.exports.length){ box.innerHTML = '<div class="w-empty">暂无导出记录；每次导出 Excel 都会自动留痕</div>'; return; }
      box.innerHTML = '<div class="w-table-wrap"><table class="w-table"><thead><tr><th>时间</th><th>类型</th><th>文件名</th><th>行数</th><th>字段数</th><th>校验码</th><th>导出人</th></tr></thead><tbody>' + S.exports.map(function(e){
        return '<tr><td>' + esc(wsShortDate(e.created_at)) + '</td><td>' + esc(e.kind) + '</td><td>' + esc(e.filename) + '</td><td>' + e.row_count + '</td><td>' + (e.fields||[]).length + '</td><td><code title="' + esc(e.sha256) + '">' + esc(e.sha256_short) + '</code></td><td>' + esc(e.operator || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }catch(e){ box.innerHTML = '<div class="w-empty">加载失败：' + esc(e.message) + '</div>'; }
  }

  boot();
})();