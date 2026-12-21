/* 党案馆 · 生成党建活动工作流
   生成党建活动：用一句话说清活动，系统自动理解并生成整套公文，
   成稿核对后逐份预览，可复制或下载 Word。 */
(function(){
  'use strict';
  var $ = function(s){ return document.querySelector(s); };
  var $$ = function(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var state = {data:null, activeKey:null, busy:false, status:null, feedbackDone:false};

  function sleep(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
  function toast(msg){
    var t = $('#toast'); if(!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function(){ t.classList.remove('show'); }, 2200);
  }
  function esc(s){
    return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function inline(s){
    var out = esc(s);
    out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/【待补】/g, '<mark class="ph">【待补】</mark>');
    return out;
  }

  /* Markdown 渲染：支持 ## / ### 标题、- 列表、有序列表、表格、加粗、待补高亮 */
  function renderMarkdown(md){
    var lines = String(md||'').replace(/\r\n/g,'\n').split('\n');
    var html = [], i = 0;
    function isTableRow(l){ return /^\s*\|.*\|\s*$/.test(l); }
    function isSep(l){ return /^\s*\|?[\s:|-]+\|?\s*$/.test(l) && l.indexOf('-') > -1; }
    function cells(l){
      var t = l.trim();
      if(t.charAt(0)==='|') t = t.slice(1);
      if(t.charAt(t.length-1)==='|') t = t.slice(0,-1);
      return t.split('|').map(function(c){ return c.trim(); });
    }
    while(i < lines.length){
      var line = lines[i];
      if(!line.trim()){ i++; continue; }
      if(/^###\s+/.test(line)){ html.push('<h4>'+inline(line.replace(/^###\s+/,''))+'</h4>'); i++; continue; }
      if(/^##\s+/.test(line)){ html.push('<h3>'+inline(line.replace(/^##\s+/,''))+'</h3>'); i++; continue; }
      if(/^\s*---+\s*$/.test(line)){ html.push('<hr>'); i++; continue; }
      if(isTableRow(line) && i+1 < lines.length && isSep(lines[i+1])){
        var head = cells(line); i += 2; var rows = [];
        while(i < lines.length && isTableRow(lines[i])){ rows.push(cells(lines[i])); i++; }
        var h = '<table><thead><tr>' + head.map(function(c){ return '<th>'+inline(c)+'</th>'; }).join('') + '</tr></thead><tbody>';
        rows.forEach(function(r){
          h += '<tr>' + head.map(function(_,idx){ return '<td>'+inline(r[idx]||'')+'</td>'; }).join('') + '</tr>';
        });
        html.push(h + '</tbody></table>'); continue;
      }
      if(/^\s*[-*]\s+/.test(line)){
        var items = [];
        while(i < lines.length && /^\s*[-*]\s+/.test(lines[i])){ items.push(lines[i].replace(/^\s*[-*]\s+/,'')); i++; }
        html.push('<ul>' + items.map(function(it){ return '<li>'+inline(it)+'</li>'; }).join('') + '</ul>'); continue;
      }
      if(/^\s*\d+[.、]\s+/.test(line)){
        var oitems = [];
        while(i < lines.length && /^\s*\d+[.、]\s+/.test(lines[i])){ oitems.push(lines[i].replace(/^\s*\d+[.、]\s+/,'')); i++; }
        html.push('<ol>' + oitems.map(function(it){ return '<li>'+inline(it)+'</li>'; }).join('') + '</ol>'); continue;
      }
      var para = [line.trim()]; i++;
      while(i < lines.length && lines[i].trim() && !/^(##|###|\s*[-*]\s+|\s*\d+[.、]\s+|\s*\|)/.test(lines[i]) && !isTableRow(lines[i])){
        para.push(lines[i].trim()); i++;
      }
      var txt = para.join(' ');
      var isLead = /^\*\*.+\*\*$/.test(txt) && para.length === 1;
      html.push('<p'+(isLead?' class="lead"':'')+'>'+inline(txt)+'</p>');
    }
    return html.join('');
  }

  var DOC_ICONS = {
    activity_plan:'<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg>',
    lecture_script:'<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h8M8 17h5"/><path d="m15.5 15.5.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6z"/></svg>',
    notice:'<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
    signin_sheet:'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    meeting_record:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h10M7 13h6"/></svg>',
    minutes:'<svg viewBox="0 0 24 24"><path d="M5 4h14v16H5z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    news:'<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg>'
  };

  function setPill(text, cls){
    var p = $('#enginePill'); if(!p) return;
    p.className = 'engine-pill ' + (cls||'');
    $('#enginePillText').textContent = text;
  }

  /* ============ 输入辅助 ============ */
  function fieldVal(id){
    var el = $('#' + id); return el ? String(el.value || '').trim() : '';
  }
  function markDirty(){
    if(state.data && state.data.slots){
      var d = state.data;
      var ms = document.getElementById('matAlertSub');
      if(ms) ms.textContent = '活动描述已修改，重新生成即可按新的安排起草整套文稿。';
    }
  }

  /* ============ 状态读取 ============ */
  function loadMe(){
    fetch('/api/auth/me').then(function(r){ return r.json(); }).then(function(j){
      if(!j || !j.ok || !j.data) return;
      var u = j.data;
      var av = document.querySelector('.side .uav'), un = document.querySelector('.side .uname');
      if(av) av.textContent = String(u.name || '党').slice(0,1);
      if(un){ un.innerHTML = '<b>' + esc(u.name || '—') + '</b><small>党务部 · ' + esc(u.role_label || '') + '</small>'; }
      var mav = document.querySelector('.mav span'); if(mav) mav.textContent = String(u.name || '党').slice(0,1);
    }).catch(function(){});
  }

  function loadStatus(){
    fetch('/api/ai/status').then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
      if(!j || !j.ok || !j.data) throw new Error('status');
      var d = j.data; state.status = d; var c = d.config || {};
      var isLlm = c.engine === 'llm';
      setPill(isLlm ? '智能生成 · 已就绪' : '智能生成 · 本地起草', isLlm ? 'llm' : 'local');
      $('#statusTag').textContent = isLlm ? '已就绪' : '本地起草';
      $('#engName').textContent = isLlm ? 'AI 智能生成' : '本地智能起草';
      $('#engSub').textContent = isLlm
        ? '一句话即可生成整套党建活动文稿，系统自动理解并补齐活动要素。'
        : '按活动类型、主题与名册口径起草，页面用法与接入模型时一致。';
      $('#engIcon').className = 'eng-ic ' + (isLlm ? 'llm' : '');
      var genN = (typeof d.generations === 'number') ? d.generations : 0;
      var mt = document.getElementById('matAlertTitle'), ms = document.getElementById('matAlertSub');
      if(mt) mt.textContent = '生成党建活动';
      if(ms) ms.textContent = genN > 0
        ? ('已生成 ' + genN + ' 份党建活动文稿，最近记录可随时回看。')
        : '一句话说清活动，一次生成整套党建活动文稿。';
    }).catch(function(){
      setPill('服务连接异常', '');
      $('#statusTag').textContent = '离线';
      $('#engName').textContent = '未连接到本机服务';
      $('#engSub').textContent = '请确认后端已启动后刷新页面';
    });
  }

  /* ============ 加载与错误态 ============ */
  function setLoading(step){
    step = Math.max(0, Math.min(3, step));
    $$('#loadSteps .lstep').forEach(function(el, idx){
      el.classList.remove('now','done');
      if(idx < step) el.classList.add('done');
      else if(idx === step) el.classList.add('now');
    });
    var titles = ['正在理解活动内容', '正在匹配活动类型与名册口径', '正在起草整套党建活动文稿', '正在核对文稿与口径'];
    var subs = ['自动识别活动类型、主题、时间地点、人数、形式和时长', '活动类出党课讲稿套件，会议类出纪要套件；人数口径来自真实名册', '一次生成党课讲稿、活动方案、通知、签到表、活动记录和新闻稿', '核对文稿齐套、口径一致、规范用语与待补项'];
    $('#loadTitle').textContent = titles[step];
    $('#loadSub').textContent = subs[step];
    $('#loadBar').style.width = [22, 48, 76, 92][step] + '%';
  }
  function showLoading(){
    $('#emptyState').classList.add('hidden');
    $('#workState').classList.add('hidden');
    $('#errState').classList.add('hidden');
    $('#loadingState').classList.remove('hidden');
    setLoading(0);
  }
  function showError(msg){
    $('#loadingState').classList.add('hidden');
    $('#emptyState').classList.add('hidden');
    $('#workState').classList.add('hidden');
    $('#errState').classList.remove('hidden');
    $('#errMsg').textContent = msg || '请检查本机服务是否正常运行，或稍后重试。';
  }

  /* ============ 结果渲染 ============ */
  function renderSlots(d){
    var s = d.slots || {}, c = d.context || {};
    var grid = $('#slotsGrid');
    function slot(label, val, full, sub){
      var cls = 'slot' + (full ? ' full' : '');
      var ph = (!val || val === '—') ? ' ph' : '';
      return '<div class="'+cls+'"><small>'+esc(label)+'</small><b class="'+ph+'">'+esc(val || '待补')+'</b>'+(sub ? '<span class="sub">'+esc(sub)+'</span>' : '')+'</div>';
    }
    var countVal = s.expected_count ? (s.expected_count + ' 人') : '待补';
    var countSub = '';
    if(s.expected_count && c.roster_total){
      countSub = (s.expected_count === c.roster_total) ? '与名册在册一致' : ('名册在册 ' + c.roster_total + ' 人');
    }
    var dateVal = s.date_cn || (s.date ? s.date : '待补');
    var dateSub = '';
    var dm = /^(\d{4})年(\d{1,2}月\d{1,2}日)(?:（(星期.)）)?/.exec(dateVal);
    if(dm){ dateVal = dm[2]; dateSub = (dm[3] ? dm[3] + ' · ' : '') + dm[1] + '年'; }
    var timeVal = s.time || '待补';
    var durVal = s.duration_min ? (s.duration_min + ' 分钟') : '待补';
    grid.innerHTML =
      slot('活动类型', s.activity_type || '待补', false) +
      slot('活动日期', dateVal, false, dateSub) +
      slot('开始时间', timeVal, false) +
      slot('活动地点', s.location || '待补', false) +
      slot('活动主题', s.theme || '待补', true) +
      slot('应到人数', countVal, false, countSub) +
      slot('活动形式', s.format || '待补', false) +
      slot('预计时长', durVal, false) +
      slot('表达风格', s.style || '待补', false) +
      slot('参加范围', s.scope || '待补', true);
    $('#slotsEmpty').classList.add('hidden');
    grid.classList.remove('hidden');
    $('#rosterTag').textContent = '名册 ' + (c.roster_total || 0) + ' 人';
  }

  function focusBrief(){
    var p = $('#brief');
    if(!p) return;
    try{ p.scrollIntoView({behavior:'smooth', block:'center'}); }catch(e){ p.scrollIntoView(); }
    setTimeout(function(){ try{ p.focus(); }catch(e){} }, 240);
  }

  function renderChecks(d){
    var ck = d.checks || {};
    $('#checksEmpty').classList.add('hidden');
    $('#checksSum').classList.remove('hidden');
    $('#checksList').classList.remove('hidden');
    $('#cPass').textContent = ck.passed || 0;
    $('#cWarn').textContent = ck.warned || 0;
    $('#cFail').textContent = ck.failed || 0;
    $('#cInfo').textContent = ck.info || 0;
    $('#checkTag').textContent = ck.failed ? ('有 ' + ck.failed + ' 项必改') : (ck.warned ? (ck.warned + ' 项待核对') : '全部通过');
    var icon = '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>';
    var html = (ck.items || []).filter(function(it){ return !(it.check_id === 'prompt_points' || (it.title || '').indexOf('提示词') >= 0); }).map(function(it){
      return '<div class="chk '+esc(it.status)+'"><span class="dot">'+icon+'</span><div class="ct"><b>'+esc(it.title)+'</b><p>'+esc(it.detail)+'</p></div></div>';
    }).join('');
    $('#checksList').innerHTML = html;
    var adv = $('#checkAdvice');
    var cls = 'check-advice', msg = '';
    if(ck.failed){
      cls += ' fail';
      msg = '有 ' + ck.failed + ' 项需要修改：在活动描述里补充或修正信息后重新生成。';
    } else if(ck.warned){
      cls += ' warn';
      msg = '有 ' + ck.warned + ' 项待核对：对照清单检查，带【待补】或口径不一致的内容补正后重新生成，确认无误即可导出。';
    } else {
      cls += ' ok';
      msg = '核对清单全部通过，可复制或下载 Word 使用。';
    }
    adv.className = cls;
    adv.innerHTML = '<span>' + msg + '</span>' + (ck.failed || ck.warned ? '<button type="button" id="adviceRevise">修改活动描述重新生成</button>' : '');
    adv.classList.remove('hidden');
    var rb = $('#adviceRevise'); if(rb) rb.addEventListener('click', focusBrief);
    $('#feedbackBox').classList.remove('hidden');
    state.feedbackDone = false;
    $('#fbAdopt').disabled = false; $('#fbRevise').disabled = false;
    $('#fbAdopt').classList.remove('on'); $('#fbRevise').classList.remove('on');
  }

  function renderDoc(key){
    if(!state.data) return;
    var docs = state.data.documents || [];
    var doc = docs.filter(function(x){ return x.key === key; })[0] || docs[0];
    if(!doc) return;
    state.activeKey = doc.key;
    $$('#docTabs .dtab').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-key') === doc.key); });
    $('#docTitle').textContent = doc.title || doc.name;
    $('#docChars').textContent = '约 ' + (doc.chars || (doc.content||'').length) + ' 字';
    var eg = $('#metaEngine');
    var isLlm = state.data.engine === 'llm';
    eg.textContent = isLlm ? 'AI 智能起草' : '本地智能起草';
    eg.className = 'meta-engine' + (isLlm ? ' llm' : '');
    var bodyEl = $('#docBody');
    bodyEl.innerHTML = '<h2 class="doc-title">' + esc(doc.title || doc.name || '党建活动文稿') + '</h2>' + renderMarkdown(doc.content || '');
    var ps = bodyEl.querySelectorAll('p');
    if(ps.length >= 2){
      var lastP = ps[ps.length - 1], prevP = ps[ps.length - 2];
      var lt = (lastP.textContent || '').trim(), pt = (prevP.textContent || '').trim();
      if(/^\d{4}年\d{1,2}月\d{1,2}日$/.test(lt) && /(党支部|党总支|党委|委员会)$/.test(pt)){
        function docWidth(t){
          var w = 0;
          for(var i = 0; i < t.length; i++){ w += t.charCodeAt(i) < 128 ? 0.5 : 1; }
          return w;
        }
        var ow = docWidth(pt), dw = docWidth(lt);
        var orgRight = 2, dateRight = Math.max(2, ow - dw);
        if(ow - dw < 2){ orgRight = 4 + dw - ow; dateRight = 2; }
        prevP.classList.add('sig'); lastP.classList.add('sig', 'sig-date');
        prevP.style.paddingRight = orgRight + 'em';
        lastP.style.paddingRight = dateRight + 'em';
      }
    }
    bodyEl.scrollTop = 0;
  }

  function renderResult(d, opts){
    opts = opts || {};
    state.data = d;
    $('#loadingState').classList.add('hidden');
    $('#emptyState').classList.add('hidden');
    $('#errState').classList.add('hidden');
    $('#workState').classList.remove('hidden');
    var docs = d.documents || [];
    $('#docTabs').innerHTML = docs.map(function(doc){
      return '<button type="button" class="dtab" data-key="'+esc(doc.key)+'">'+(DOC_ICONS[doc.key]||'')+esc(doc.name)+'<span class="n">'+(doc.chars||0)+'</span></button>';
    }).join('');
    $$('#docTabs .dtab').forEach(function(b){
      b.addEventListener('click', function(){ renderDoc(b.getAttribute('data-key')); });
    });
    renderSlots(d);
    renderChecks(d);
    if(docs.length){ renderDoc(docs[0].key); }
    var ms = document.getElementById('matAlertSub');
    if(ms) ms.textContent = '已生成 ' + docs.length + ' 份文稿，可在右侧查看核对清单。';
    if(opts.fromHistory){
      if($('#brief')) $('#brief').value = d.brief || '';
      state.data = d;
    }
  }

  /* ============ 生成 ============ */
  function generate(){
    if(state.busy) return;
    var brief = fieldVal('brief');
    if(brief.length < 4){
      toast('先用一句话写清活动安排');
      $('#brief').focus();
      return;
    }
    var payload = {brief: brief};
    state.busy = true;
    var btn = $('#genBtn'); btn.disabled = true; $('.genbtn span').textContent = '正在生成…';
    showLoading();
    var step = 0;
    var timer = setInterval(function(){
      step = Math.min(2, step + 1);
      setLoading(step);
    }, 460);
    var req = fetch('/api/ai/generate', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    }).then(function(r){
      return r.json().catch(function(){ return null; }).then(function(j){
        if(!r.ok || !j || !j.ok){
          throw new Error((j && j.error && j.error.message) || '生成服务暂时不可用，请稍后重试。');
        }
        return j.data;
      });
    });
    Promise.all([req, sleep(1350)]).then(function(arr){
      clearInterval(timer);
      setLoading(3);
      return sleep(200).then(function(){ return arr[0]; });
    }).then(function(data){
      state.busy = false; btn.disabled = false; $('.genbtn span').textContent = '生成整套党建活动材料';
      renderResult(data);
      loadHistory();
    }).catch(function(err){
      clearInterval(timer);
      state.busy = false; btn.disabled = false; $('.genbtn span').textContent = '生成整套党建活动材料';
      showError(err && err.message ? err.message : '');
    });
  }

  /* ============ 历史记录 ============ */
  function fmtTime(s){
    s = String(s || '');
    var m = /(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s);
    return m ? (m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5]) : s.slice(0, 16);
  }
  function loadHistory(){
    var box = $('#histList'); if(!box) return;
    fetch('/api/ai/history?limit=6').then(function(r){ return r.ok ? r.json() : null; }).then(function(j){
      if(!j || !j.ok || !j.data) return;
      var items = j.data.items || [];
      var tag = $('#histTag'); if(tag) tag.textContent = (j.data.total || items.length) + ' 条';
      if(!items.length){ box.innerHTML = '<div class="hist-empty">还没有生成记录</div>'; return; }
      box.innerHTML = items.map(function(it){
        var label = it.theme || it.title || '党建活动';
        return '<button type="button" class="hist-item" data-id="'+esc(it.id)+'"><b>'+esc(label)+'</b><small>'+esc(fmtTime(it.created_at))+'</small></button>';
      }).join('');
      $$('#histList .hist-item').forEach(function(b){
        b.addEventListener('click', function(){
          var id = b.getAttribute('data-id');
          fetch('/api/ai/history/' + encodeURIComponent(id)).then(function(r){ return r.json(); }).then(function(j){
            if(!j || !j.ok || !j.data){ toast('没有找到这条记录'); return; }
            renderResult(j.data, {fromHistory:true});
            try{ $('#resultCard').scrollIntoView({behavior:'smooth', block:'start'}); }catch(e){}
            toast('已载入这条党建活动记录');
          }).catch(function(){ toast('读取记录失败，请稍后重试'); });
        });
      });
    }).catch(function(){});
  }

  /* ============ 复制 / 下载 Word / 反馈 ============ */
  function currentDoc(){
    if(!state.data) return null;
    var docs = state.data.documents || [];
    return docs.filter(function(x){ return x.key === state.activeKey; })[0] || docs[0] || null;
  }
  function copyText(text){
    function legacy(){
      return new Promise(function(resolve, reject){
        var ta = document.createElement('textarea'); ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position='fixed'; ta.style.left='-9999px'; ta.style.top='0'; document.body.appendChild(ta);
        ta.focus(); ta.select();
        var ok = false;
        try{ ok = document.execCommand('copy'); }catch(e){ ok = false; }
        document.body.removeChild(ta);
        if(ok) resolve(); else reject(new Error('copy failed'));
      });
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      return navigator.clipboard.writeText(text).catch(function(){ return legacy(); });
    }
    return legacy();
  }
  function downloadFile(name, text){
    var blob = new Blob([text], {type:'text/markdown;charset=utf-8'});
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 300);
  }
  function safeName(s){ return String(s||'党建活动').replace(/[\\/:*?"<>|]/g,'_').slice(0,60); }

  /* 公文版式 Word 统一由服务端生成（内嵌标题小标宋字体，确保 WPS/Word 显示一致）；
     不在前端兜底生成版式不一致的 docx，避免导出非公文格式文件。 */

  function sendFeedback(verdict){
    if(!state.data || state.feedbackDone) return;
    fetch('/api/ai/feedback', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({generation_id: state.data.id, verdict: verdict, note: ''})
    }).then(function(r){ return r.json(); }).then(function(j){
      if(j && j.ok){
        state.feedbackDone = true;
        var onBtn = verdict === 'adopt' ? $('#fbAdopt') : $('#fbRevise');
        onBtn.classList.add('on');
        $('#fbAdopt').disabled = true; $('#fbRevise').disabled = true;
        toast(verdict === 'adopt' ? '已记录，这份稿子会进入优选样本池' : '已记录，后续会据此继续优化生成效果');
      } else { toast('反馈没有记录成功，请稍后再试'); }
    }).catch(function(){ toast('反馈没有记录成功，请稍后再试'); });
  }

  /* ============ 事件绑定 ============ */
  $('#genBtn').addEventListener('click', generate);
  $('#retryBtn').addEventListener('click', generate);
  $$('.chips button').forEach(function(b){
    b.addEventListener('click', function(){
      $('#brief').value = b.getAttribute('data-fill') || b.textContent;
      $('#brief').focus();
      if(state.data) markDirty();
    });
  });
  $('#brief').addEventListener('input', function(){ if(state.data) markDirty(); });
  ['brief'].forEach(function(id){
    var el = $('#' + id);
    if(el) el.addEventListener('keydown', function(e){
      if((e.metaKey || e.ctrlKey) && e.key === 'Enter'){ generate(); }
    });
  });
  $('#copyBtn').addEventListener('click', function(){
    var doc = currentDoc(); if(!doc) return;
    copyText(doc.title + '\n\n' + doc.content).then(function(){ toast('已复制到剪贴板'); }).catch(function(){
      var body = $('#docBody');
      if(body && window.getSelection){
        var range = document.createRange(); range.selectNodeContents(body);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      }
      toast('已选中正文，请按 Ctrl+C 复制');
    });
  });
  function downloadServerDocx(url, filename, okMsg){
    return fetch(url, {credentials:'same-origin'}).then(function(res){
      var ct = res.headers.get('content-type') || '';
      if(!res.ok || ct.indexOf('application/json') === 0){ throw new Error('server_docx_failed'); }
      return res.blob();
    }).then(function(blob){
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 600);
      toast(okMsg || '已下载公文版式 Word 文档');
    }).catch(function(){
      toast('公文版式导出服务暂不可用，请刷新页面后重试');
    });
  }
  $('#dlBtn').addEventListener('click', function(){
    var doc = currentDoc(); if(!doc || !state.data) return;
    var key = doc.key || doc.name || '';
    var url = '/api/ai/gongwen.docx?generation_id=' + encodeURIComponent(state.data.id) + '&key=' + encodeURIComponent(key);
    downloadServerDocx(url, safeName(doc.title) + '.docx', '已下载 ' + doc.name + '（公文版式 Word：A4 / 标题二号小标宋 / 正文三号仿宋 / 页码）');
  });
  $('#dlAllBtn').addEventListener('click', function(){
    if(!state.data) return;
    var fname = '整套党建活动_' + safeName((state.data.slots && state.data.slots.activity_type) || '活动');
    var url = '/api/ai/gongwen.docx?generation_id=' + encodeURIComponent(state.data.id) + '&scope=all';
    downloadServerDocx(url, fname + '.docx', '已下载整套党建活动文稿（公文版式 Word，每份文稿分页）');
  });
  var remindLater = document.getElementById('remindLater'), alertBox = document.querySelector('.alert');
  if(remindLater && alertBox){
    remindLater.addEventListener('click', function(){
      var snoozed = alertBox.classList.toggle('snoozed');
      remindLater.textContent = snoozed ? '已稍后提醒' : '稍后提醒';
      toast(snoozed ? '已设为稍后提醒，今晚 20:00 再提醒一次' : '已取消稍后提醒');
    });
  }
  var matAlertGo = document.getElementById('matAlertGo');
  if(matAlertGo){
    matAlertGo.addEventListener('click', function(){
      var b = document.getElementById('brief'); if(b){ try{ b.scrollIntoView({behavior:'smooth',block:'center'}); }catch(e){} setTimeout(function(){ b.focus(); }, 260); }
    });
  }
  $('#fbAdopt').addEventListener('click', function(){ sendFeedback('adopt'); });
  $('#fbRevise').addEventListener('click', function(){ sendFeedback('revise'); });

  /* ============ 初始化 ============ */
  loadMe();
  loadStatus();
  loadHistory();
  var params = new URLSearchParams(location.search);
  if(params.get('run') === '1'){
    $('#brief').value = params.get('brief') || '下周三主题党日，去古田，30 人，主题传承红色基因，90分钟，现场教学';
    setTimeout(generate, 350);
  }
})();