/* 党枢 · 账号与组织：账号列表、新建/编辑/停用、重置密码、角色矩阵、组织树 */
(function(){
  var S = { overview:null, role:'', q:'', org:null, caps:{}, matrixOpen:false };
  function $(id){ return document.getElementById(id); }
  function esc(s){ return window.wsEsc(s); }
  function toast(m){ window.wsToast(m); }
  function roleBadge(code, label){
    var m = {coordinator:'red', branch_committee:'violet', teacher:'blue', statistician:'amber', student:'gray'};
    return '<span class="w-badge ' + (m[code]||'gray') + '">' + esc(label || code) + '</span>';
  }
  async function loadOverview(){
    S.overview = await wsApi('/api/accounts/overview');
    try{ var u = await wsApi('/api/auth/me'); S.caps = u.capabilities || {}; }catch(e){}
    renderHeader(); renderAccounts(); renderMatrix();
  }
  async function loadOrg(){
    S.org = await wsApi('/api/org/tree');
    renderOrg();
  }
  function renderHeader(){
    var can = S.caps.manage;
    var tag = $('roleTag'); if(tag) tag.outerHTML = '<span id="roleTag">' + (can ? '<span class="w-badge red">统筹管理员 · 可维护</span>' : '<span class="w-badge gray">只读视图</span>') + '</span>';
    if($('newAccBtn')) $('newAccBtn').style.display = can ? '' : 'none';
    if($('addOrgBtn')) $('addOrgBtn').style.display = can ? '' : 'none';
  }
  function renderAccounts(){
    var list = (S.overview.accounts || []).filter(function(a){
      if(S.role && a.role_code !== S.role) return false;
      if(S.q){ var h = [a.account, a.name, a.dept, a.branch_name, a.person_no, a.role_label].join(' ').toLowerCase(); if(h.indexOf(S.q.toLowerCase()) === -1) return false; }
      return true;
    });
    if(!list.length){ $('accList').innerHTML = '<div class="w-card"><div class="w-empty">当前筛选条件下没有账号。</div></div>'; return; }
    var h = '<div class="w-card"><div class="w-table-wrap"><table class="w-table"><thead><tr><th>账号 / 姓名</th><th>角色</th><th>部门 / 支部</th><th>关联人员</th><th>权限</th><th>状态</th><th>操作</th></tr></thead><tbody>';
    list.forEach(function(a){
      h += '<tr><td><b>' + esc(a.account) + '</b><div class="w-meta">' + esc(a.name) + '</div></td><td>' + roleBadge(a.role_code, a.role_label) + '</td><td>' + esc(a.dept || '—') + (a.branch_name ? '<div class="w-meta">' + esc(a.branch_name) + '</div>' : '') + '</td><td>' + (a.person_no ? '<span class="w-badge gray">' + esc(a.person_no) + '</span>' : '<span class="w-muted">—</span>') + '</td><td>' + (a.can_view_sensitive ? '<span class="w-badge amber">敏感可见</span> ' : '') + (a.can_export ? '<span class="w-badge blue">可导出</span>' : '') + ((!a.can_view_sensitive && !a.can_export) ? '<span class="w-muted">本人 / 本支部</span>' : '') + '</td><td>' + (a.active ? '<span class="w-badge green">启用</span>' : '<span class="w-badge gray">停用</span>') + '</td><td class="actions">' +
        '<button class="w-btn xs" data-edit="' + esc(a.account) + '">编辑</button>' +
        '<button class="w-btn xs" data-reset="' + esc(a.account) + '" data-name="' + esc(a.name) + '">重置密码</button>' +
        (S.caps.manage ? '<button class="w-btn xs' + (a.active?' danger':'') + '" data-toggle="' + esc(a.account) + '" data-active="' + (a.active?'1':'0') + '">' + (a.active?'停用':'启用') + '</button>' : '') +
        '</td></tr>';
    });
    h += '</tbody></table></div></div>';
    $('accList').innerHTML = h;
    $('accList').querySelectorAll('[data-edit]').forEach(function(b){ b.onclick = function(){ openEdit(b.getAttribute('data-edit')); }; });
    $('accList').querySelectorAll('[data-reset]').forEach(function(b){ b.onclick = function(){ doReset(b.getAttribute('data-reset'), b.getAttribute('data-name')); }; });
    $('accList').querySelectorAll('[data-toggle]').forEach(function(b){ b.onclick = function(){ doToggle(b.getAttribute('data-toggle'), b.getAttribute('data-active') === '1', b); }; });
  }

  function renderMatrix(){
    var m = S.overview.matrix || [];
    if(!m.length){ $('matrixList').innerHTML = '<div class="w-card"><div class="w-empty">暂无矩阵数据</div></div>'; return; }
    $('matrixList').innerHTML = m.map(function(r){
      return '<div class="w-card"><div class="w-item-top"><b>' + roleBadge(r.role_code, r.role) + '</b><span class="w-muted">' + esc(r.funcs || '') + '</span></div>' +
        '<div class="w-kv"><div><small>身份</small><b style="font-size:12.5px;font-weight:600">' + esc(r.identity) + '</b></div>' +
        '<div><small>默认范围</small><b style="font-size:12.5px;font-weight:600">' + esc(r.scope) + '</b></div>' +
        '<div><small>可写权限</small><b style="font-size:12.5px;font-weight:600">' + esc(r.write) + '</b></div>' +
        '<div><small>字段权限</small><b style="font-size:12.5px;font-weight:600">' + esc(r.field) + '</b></div></div></div>';
    }).join('');
  }

  // ---------- 新建账号 ----------
  function branchOpts(sel){
    return '<option value="">不绑定支部（学院层级）</option>' + (S.overview.branches||[]).map(function(b){ return '<option value="' + b.id + '"' + (String(sel)===String(b.id)?' selected':'') + '>' + esc(b.name) + '</option>'; }).join('');
  }
  function roleOpts(sel){
    return (S.overview.roles||[]).map(function(r){ return '<option value="' + r.code + '"' + (sel===r.code?' selected':'') + '>' + esc(r.label) + '</option>'; }).join('');
  }
  function openCreate(){
    var html = '<div class="w-callout">账号不填时由系统按角色自动编号；初始密码仅创建成功后显示一次，请立即抄送本人。</div>' +
      '<div class="w-form" style="margin-top:10px">' +
      '<div class="w-row"><div class="w-field"><label>账号（可留空自动编号）</label><input class="w-input" id="acAccount" maxlength="24" placeholder="例如：ZW2026001"></div>' +
      '<div class="w-field"><label>使用人姓名 <em>*</em></label><input class="w-input" id="acName" maxlength="20" placeholder="真实姓名"></div></div>' +
      '<div class="w-row"><div class="w-field"><label>角色 <em>*</em></label><select class="w-select" id="acRole">' + roleOpts('branch_committee') + '</select></div>' +
      '<div class="w-field" id="acBranchWrap"><label>所属支部（支委必选）</label><select class="w-select" id="acBranch">' + branchOpts('') + '</select></div></div>' +
      '<div class="w-row"><div class="w-field"><label>关联名册人员档案号（可选）</label><input class="w-input" id="acPerson" placeholder="如 20260610744；用于本人极简确认"></div>' +
      '<div class="w-field"><label>部门 / 职务</label><input class="w-input" id="acDept" maxlength="40" placeholder="例如：党务部 · 干事"></div></div>' +
      '<div class="w-field"><label>备注</label><input class="w-input" id="acNote" maxlength="80" placeholder="可空"></div>' +
      '<div class="w-field"><label class="w-check"><input type="checkbox" id="acSens"> 允许查看敏感字段明文（手机号等）</label>' +
      '<label class="w-check" style="margin-top:5px"><input type="checkbox" id="acExp"> 允许导出数据</label></div></div>';
    wsOpenWizard('新建账号', '一人一号 · 五类角色', html);
    $('acRole').addEventListener('change', function(){
      var v = $('acRole').value;
      $('acBranchWrap').style.opacity = v === 'branch_committee' ? '1' : '.7';
      if(v === 'coordinator'){ $('acSens').checked = true; $('acExp').checked = true; }
    });
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="acCancel" style="margin-right:auto" type="button">取消</button><button class="w-btn primary" id="acSave" type="button">创建账号并生成初始密码</button>';
    $('acCancel').onclick = function(){ wsCloseWizard(); };
    $('acSave').onclick = async function(){
      var payload = { account:($('acAccount').value||'').trim(), name:($('acName').value||'').trim(), role_code:$('acRole').value,
        branch_id:$('acBranch').value ? Number($('acBranch').value) : null, person_no:($('acPerson').value||'').trim(),
        dept:($('acDept').value||'').trim(), note:($('acNote').value||'').trim(),
        can_view_sensitive:$('acSens').checked, can_export:$('acExp').checked };
      if(!payload.name){ toast('请填写使用人姓名'); return; }
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>创建中…';
      try{
        var a = await wsApi('/api/accounts', {method:'POST', body:payload});
        wsCloseWizard();
        await loadOverview(); await loadOrg();
        showSecret('账号已创建', '请把以下账号与初始密码抄送本人，关闭后不再显示。', a.account, a.initial_password);
      }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '创建账号并生成初始密码'; }
    };
  }
  function showSecret(title, tip, account, password){
    var html = '<div class="w-callout amber">' + esc(tip) + '</div>' +
      '<div class="w-kv" style="margin-top:10px"><div><small>账号</small><b>' + esc(account) + '</b></div><div><small>初始密码</small><b>' + esc(password) + '</b></div></div>' +
      '<div class="w-branch-actions"><button class="w-btn primary sm" id="secCopy" type="button">复制账号和密码</button></div>';
    wsOpenWizard(title, '仅本次显示', html);
    $('wspWizFoot').innerHTML = '<button class="w-btn primary" id="secClose" type="button">我已抄送，关闭</button>';
    $('secCopy').onclick = function(){ copy(account + ' / ' + password, '账号与密码已复制'); };
    $('secClose').onclick = function(){ wsCloseWizard(); };
  }
  function copy(t, msg){
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(function(){ toast(msg||'已复制'); }).catch(function(){ toast('复制失败'); }); } else { toast('请在浏览器中手动复制'); }
  }

  // ---------- 编辑账号 ----------
  function openEdit(account){
    var a = (S.overview.accounts||[]).filter(function(x){ return x.account === account; })[0]; if(!a) return;
    var html = '<div class="w-kv"><div><small>账号</small><b>' + esc(a.account) + '</b></div><div><small>角色</small><b>' + esc(a.role_label) + '</b></div></div>' +
      '<div class="w-form" style="margin-top:10px"><div class="w-row"><div class="w-field"><label>姓名</label><input class="w-input" id="aeName" value="' + esc(a.name) + '" maxlength="20"></div>' +
      '<div class="w-field"><label>部门 / 职务</label><input class="w-input" id="aeDept" value="' + esc(a.dept) + '" maxlength="40"></div></div>' +
      '<div class="w-row"><div class="w-field"><label>绑定支部</label><select class="w-select" id="aeBranch">' + branchOpts(a.branch_id) + '</select></div>' +
      '<div class="w-field"><label>关联人员档案号</label><input class="w-input" id="aePerson" value="' + esc(a.person_no) + '" placeholder="可空"></div></div>' +
      '<div class="w-field"><label>备注</label><input class="w-input" id="aeNote" value="' + esc(a.note) + '" maxlength="80"></div>' +
      '<div class="w-field"><label class="w-check"><input type="checkbox" id="aeSens"' + (a.can_view_sensitive?' checked':'') + '> 允许查看敏感字段明文</label>' +
      '<label class="w-check" style="margin-top:5px"><input type="checkbox" id="aeExp"' + (a.can_export?' checked':'') + '> 允许导出数据</label></div></div>';
    wsOpenWizard('编辑账号 · ' + a.account, a.name + ' · ' + a.role_label, html);
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="aeCancel" style="margin-right:auto" type="button">取消</button><button class="w-btn primary" id="aeSave" type="button">保存修改</button>';
    $('aeCancel').onclick = function(){ wsCloseWizard(); };
    $('aeSave').onclick = async function(){
      var payload = { name:($('aeName').value||'').trim(), dept:($('aeDept').value||'').trim(), note:($('aeNote').value||'').trim(),
        branch_id:$('aeBranch').value ? Number($('aeBranch').value) : null, person_no:($('aePerson').value||'').trim(),
        can_view_sensitive:$('aeSens').checked, can_export:$('aeExp').checked };
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>保存中…';
      try{ await wsApi('/api/accounts/' + encodeURIComponent(a.account), {method:'PATCH', body:payload}); wsCloseWizard(); toast('账号信息已保存'); await loadOverview(); }
      catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '保存修改'; }
    };
  }
  async function doReset(account, name){
    if(!confirm('重置 ' + name + '（' + account + '）的密码吗？其已登录会话会全部失效，新密码只显示一次。')) return;
    try{
      var r = await wsApi('/api/accounts/' + encodeURIComponent(account) + '/reset-password', {method:'POST', body:{}});
      showSecret('密码已重置', '新密码仅本次显示，请立即抄送本人；原登录会话已失效。', r.account, r.password);
    }catch(e){ toast(e.message); }
  }
  async function doToggle(account, active, btn){
    if(active && !confirm('停用账号 ' + account + ' 后该用户将无法登录，确定停用吗？')) return;
    btn.disabled = true;
    try{ await wsApi('/api/accounts/' + encodeURIComponent(account), {method:'PATCH', body:{active:!active}}); toast(active ? '账号已停用' : '账号已启用'); await loadOverview(); }
    catch(e){ toast(e.message); btn.disabled = false; }
  }

  // ---------- 组织树 ----------
  function renderOrg(){
    var o = S.org; if(!o) return;
    $('orgHint').textContent = '共 ' + o.total_branches + ' 个支部 · ' + o.total_classes + ' 个班级 · ' + o.total_persons + ' 名在册人员';
    var h = '';
    (o.tree||[]).forEach(function(college){
      h += '<div class="w-item" style="margin-top:10px"><div class="w-item-top"><b>' + esc(college.name) + '</b><span class="w-badge red">学院</span><span class="w-badge gray">' + esc(college.code || '') + '</span></div>';
      college.branches.forEach(function(b){
        h += '<div class="w-branch" style="margin-top:8px"><div class="w-branch-top"><b>' + esc(b.name) + '</b><span class="w-badge violet">支部</span><span class="w-badge gray">' + b.count + ' 人</span><span class="w-muted">' + esc(b.code || '') + '</span>' +
          '<div class="right"><button class="w-btn xs" data-org-edit="' + b.id + '" data-name="' + esc(b.name) + '">重命名</button></div></div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px">' + (b.classes||[]).map(function(c){
            return '<span class="w-badge gray" style="cursor:pointer" data-org-edit="' + c.id + '" data-name="' + esc(c.name) + '" title="点击重命名">' + esc(c.name) + ' · ' + c.count + ' 人</span>';
          }).join('') + '</div></div>';
      });
      h += '</div>';
    });
    $('orgTree').innerHTML = h || '<div class="w-empty">暂无组织节点</div>';
    $('orgTree').querySelectorAll('[data-org-edit]').forEach(function(b){ b.onclick = function(){ openOrgEdit(Number(b.getAttribute('data-org-edit')), b.getAttribute('data-name')); }; });
  }
  function openOrgAdd(){
    var colleges = []; (S.org.tree||[]).forEach(function(c){ colleges.push(c); });
    var branches = []; (S.org.tree||[]).forEach(function(c){ c.branches.forEach(function(b){ branches.push(b); }); });
    var html = '<div class="w-form"><div class="w-row"><div class="w-field"><label>节点类型 <em>*</em></label><select class="w-select" id="aoType"><option value="class">班级（挂到支部）</option><option value="branch">支部（挂到学院）</option></select></div>' +
      '<div class="w-field"><label>上级节点 <em>*</em></label><select class="w-select" id="aoParent"></select></div></div>' +
      '<div class="w-row"><div class="w-field"><label>名称 <em>*</em></label><input class="w-input" id="aoName" maxlength="40" placeholder="例如：化学与材料学院学生第四党支部 / 材料2604班"></div>' +
      '<div class="w-field"><label>编码（可选）</label><input class="w-input" id="aoCode" maxlength="20" placeholder="可空自动生成"></div></div></div>';
    wsOpenWizard('新增组织节点', '组织树维护', html);
    function fillParents(){
      var typ = $('aoType').value;
      if(typ === 'class'){ $('aoParent').innerHTML = branches.map(function(b){ return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join(''); }
      else { $('aoParent').innerHTML = colleges.map(function(c){ return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join(''); }
    }
    fillParents(); $('aoType').addEventListener('change', fillParents);
    $('wspWizFoot').innerHTML = '<button class="w-btn ghost" id="aoCancel" style="margin-right:auto" type="button">取消</button><button class="w-btn primary" id="aoSave" type="button">保存节点</button>';
    $('aoCancel').onclick = function(){ wsCloseWizard(); };
    $('aoSave').onclick = async function(){
      var name = ($('aoName').value||'').trim(); if(!name){ toast('请填写节点名称'); return; }
      var btn = this; btn.disabled = true; btn.innerHTML = '<span class="w-spin"></span>保存中…';
      try{
        await wsApi('/api/org/nodes', {method:'POST', body:{type:$('aoType').value, parent_id:Number($('aoParent').value), name:name, code:($('aoCode').value||'').trim()}});
        wsCloseWizard(); toast('组织节点已新增'); await loadOrg(); await loadOverview();
      }catch(e){ toast(e.message); btn.disabled = false; btn.textContent = '保存节点'; }
    };
  }
  function openOrgEdit(id, name){
    if(!S.caps.manage){ toast('只有统筹管理员可以修改组织节点'); return; }
    var newName = prompt('修改节点名称（1—40 字）', name); if(newName === null) return;
    newName = newName.trim(); if(!newName || newName === name) return;
    wsApi('/api/org/nodes/' + id, {method:'PATCH', body:{name:newName}}).then(async function(){ toast('节点名称已更新'); await loadOrg(); }).catch(function(e){ toast(e.message); });
  }
  async function doOrgSearch(){
    var q = ($('orgSearch').value||'').trim(); if(!q){ $('orgResult').innerHTML = ''; return; }
    try{
      var d = await wsApi('/api/org/search?q=' + encodeURIComponent(q));
      var items = d.items || d || [];
      $('orgResult').innerHTML = items.length ? '<div class="w-callout" style="margin-bottom:10px"><b>搜索结果（' + items.length + '）：</b><div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px">' + items.map(function(x){ return '<span class="w-badge ' + (x.type==='branch'?'violet':'gray') + '">' + esc(x.name) + (x.parent_name ? ' · ' + esc(x.parent_name.replace(/^化学与材料学院/, '')) : '') + (x.count !== undefined ? ' · ' + x.count + ' 人' : '') + '</span>'; }).join('') + '</div></div>' : '<div class="w-callout amber" style="margin-bottom:10px">未找到匹配的支部或班级</div>';
    }catch(e){ toast(e.message); }
  }

  function bind(){
    $('accTabs').addEventListener('click', function(e){
      var tab = e.target.closest('.w-tab'); if(!tab) return;
      document.querySelectorAll('.w-tab').forEach(function(x){ x.classList.toggle('on', x === tab); });
      var t = tab.getAttribute('data-tab');
      $('tabAccounts').hidden = t !== 'accounts'; $('tabOrg').hidden = t !== 'org'; $('tabMatrix').hidden = t !== 'matrix';
    });
    $('accSeg').addEventListener('click', function(e){
      var b = e.target.closest('button'); if(!b) return;
      S.role = b.getAttribute('data-r') || '';
      document.querySelectorAll('#accSeg button').forEach(function(x){ x.classList.toggle('on', x === b); });
      renderAccounts();
    });
    $('accSearch').addEventListener('input', wsDebounce(function(){ S.q = $('accSearch').value.trim(); renderAccounts(); }, 160));
    $('newAccBtn').onclick = function(){ if(!S.caps.manage){ toast('只有统筹管理员可以新建账号'); return; } openCreate(); };
    $('addOrgBtn').onclick = function(){ if(!S.caps.manage){ toast('只有统筹管理员可以新增组织节点'); return; } openOrgAdd(); };
    $('orgSearchBtn').onclick = doOrgSearch;
    $('orgSearch').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); doOrgSearch(); } });
  }
  async function boot(){
    bind();
    try{ await loadOverview(); await loadOrg(); }catch(e){ $('accList').innerHTML = '<div class="w-card"><div class="w-empty">加载失败：' + esc(e.message) + '</div></div>'; }
  }
  boot();
})();