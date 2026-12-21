/* 党案馆 · 精美下拉选择与日期选择器
   渐进增强：原生 select / input[type=date] 继续承载 value，页面原有 onchange / oninput 全部照常触发。
   自定义弹层挂在 body 下、fixed 定位并自动避让视口边缘，桌面与手机窄屏共用一套。 */
(function(){
  if(window.__dzControlsLoaded) return;
  window.__dzControlsLoaded = true;

  var doc = document;
  var selPop = null, calPop = null;
  var activeSel = null, activeDate = null;
  var selOpts = [], selAct = 0;
  var WEEK = ['一','二','三','四','五','六','日'];

  var ICON_PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg>';
  var ICON_CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];
    });
  }
  function pad(n){ return n < 10 ? '0' + n : '' + n; }
  function fmt(d){ return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayDate(){ var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parseISO(s){
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
    if(!m) return null;
    var y = +m[1], mo = +m[2], da = +m[3];
    var d = new Date(y, mo - 1, da);
    if(d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
    return d;
  }
  function fire(el, type){
    var ev;
    try{ ev = new Event(type, {bubbles:true}); }
    catch(e){ ev = doc.createEvent('HTMLEvents'); ev.initEvent(type, true, false); }
    el.dispatchEvent(ev);
  }
  function focusQuiet(el){
    try{ el.focus({preventScroll:true}); }catch(e){ try{ el.focus(); }catch(_){} }
  }
  function vw(){ return window.innerWidth || doc.documentElement.clientWidth || 390; }
  function vh(){ return window.innerHeight || doc.documentElement.clientHeight || 800; }
  function measureText(text, font){
    try{
      if(!measureText._c) measureText._c = doc.createElement('canvas');
      var ctx = measureText._c.getContext('2d');
      ctx.font = font || '600 12px "NotoSansSC","Microsoft YaHei",sans-serif';
      return ctx.measureText(text).width;
    }catch(e){ return String(text||'').length * 12; }
  }

  /* =============================== 下拉选择 =============================== */
  function ensureSelPop(){
    if(selPop) return;
    selPop = doc.createElement('div');
    selPop.className = 'dz-pop dz-sel-pop';
    selPop.id = 'dzSelPop';
    selPop.setAttribute('role', 'listbox');
    selPop.setAttribute('aria-hidden', 'true');
    selPop.innerHTML = '<div class="dz-sel-list" id="dzSelList"></div>';
    doc.body.appendChild(selPop);
    selPop.addEventListener('pointerdown', function(e){ e.stopPropagation(); });
    selPop.addEventListener('click', function(e){
      var btn = e.target && e.target.closest ? e.target.closest('.dz-opt') : null;
      if(!btn) return;
      e.preventDefault(); e.stopPropagation();
      chooseSel(parseInt(btn.getAttribute('data-i'), 10));
    });
    selPop.addEventListener('pointerover', function(e){
      var btn = e.target && e.target.closest ? e.target.closest('.dz-opt') : null;
      if(!btn) return;
      var i = parseInt(btn.getAttribute('data-i'), 10);
      if(!isNaN(i) && i !== selAct) setSelActive(i, false);
    });
  }

  function syncSelTitle(sel){
    try{
      var o = sel.options[sel.selectedIndex];
      sel.title = o ? String(o.textContent || '').trim() : '';
    }catch(e){}
  }

  function posSelPop(){
    if(!activeSel) return;
    var rect = activeSel.getBoundingClientRect();
    var W = vw(), H = vh();
    selPop.style.width = '';
    var labels = selOpts.map(function(o){
      return String(o.textContent || '').replace(/\s+/g, ' ').trim() || String(o.value || '');
    });
    var maxText = 0;
    labels.forEach(function(t){ maxText = Math.max(maxText, measureText(t)); });
    // 文本 + 左右内边距 + 勾选圆点 + 列间距
    var want = Math.ceil(maxText) + 22 + 15 + 8 + 24;
    var w = Math.min(Math.max(rect.width, Math.min(want, 360)), 360, W - 16);
    w = Math.max(w, Math.min(112, W - 16));
    selPop.style.width = Math.round(w) + 'px';
    var ph = selPop.offsetHeight || 120;
    var below = H - rect.bottom - 10;
    var above = rect.top - 10;
    var openUp = below < ph + 4 && above > below;
    var top = openUp ? Math.max(8, rect.top - ph - 7) : Math.min(Math.max(8, H - ph - 8), rect.bottom + 7);
    var left = Math.min(Math.max(8, rect.left), Math.max(8, W - w - 8));
    var ox = Math.min(Math.max(0, rect.left + rect.width / 2 - left), w);
    selPop.classList.toggle('dz-up', openUp);
    selPop.style.left = Math.round(left) + 'px';
    selPop.style.top = Math.round(top) + 'px';
    selPop.style.transformOrigin = Math.round(ox) + 'px ' + (openUp ? '100%' : '0%');
  }

  function openSelect(sel){
    if(!sel || sel.disabled) return;
    ensureSelPop();
    if(activeDate) closeDate(false);
    if(activeSel && activeSel !== sel) closeSelect(false);
    activeSel = sel;
    sel._dzDown = Date.now();
    var all = Array.prototype.slice.call(sel.options || []);
    selOpts = all.filter(function(o){ return !o.disabled; });
    selAct = 0;
    for(var i = 0; i < selOpts.length; i++){
      if(String(selOpts[i].value) === String(sel.value)){ selAct = i; break; }
    }
    var list = selPop.querySelector('#dzSelList');
    if(!selOpts.length){
      list.innerHTML = '<div class="dz-sel-empty">暂无可选项</div>';
    }else{
      var html = '';
      for(var j = 0; j < selOpts.length; j++){
        var o = selOpts[j];
        var label = String(o.textContent || '').replace(/\s+/g, ' ').trim() || String(o.value || '—');
        var cur = String(o.value) === String(sel.value);
        html += '<button type="button" class="dz-opt' + (cur ? ' dz-cur' : '') + (j === selAct ? ' dz-act' : '')
          + '" role="option" aria-selected="' + (cur ? 'true' : 'false') + '" data-i="' + j + '" title="' + esc(label) + '">'
          + '<span class="dz-t">' + esc(label) + '</span><span class="dz-ck" aria-hidden="true"></span></button>';
      }
      list.innerHTML = html;
    }
    list.scrollTop = 0;
    selPop.classList.remove('dz-on', 'dz-up');
    selPop.style.left = '-9999px';
    selPop.style.top = '0px';
    posSelPop();
    // 触发布局后再进入，保证弹性缩放从触发器位置展开
    void selPop.offsetHeight;
    selPop.classList.add('dz-on');
    selPop.setAttribute('aria-hidden', 'false');
    sel.classList.add('dz-open');
    sel.setAttribute('aria-expanded', 'true');
    setSelActive(selAct, true);
    focusQuiet(sel);
  }

  function setSelActive(i, scroll){
    if(!selOpts.length) return;
    selAct = (i + selOpts.length) % selOpts.length;
    if(!selPop) return;
    var nodes = selPop.querySelectorAll('.dz-opt');
    for(var k = 0; k < nodes.length; k++){
      nodes[k].classList.toggle('dz-act', k === selAct);
    }
    if(scroll && nodes[selAct]){
      var el = nodes[selAct], list = selPop.querySelector('.dz-sel-list');
      if(list && list.scrollHeight > list.clientHeight){
        var lr = list.getBoundingClientRect(), er = el.getBoundingClientRect();
        if(er.top < lr.top) list.scrollTop -= (lr.top - er.top) + 4;
        else if(er.bottom > lr.bottom) list.scrollTop += (er.bottom - lr.bottom) + 4;
      }
    }
  }

  function closeSelect(refocus){
    if(!activeSel) return;
    var sel = activeSel;
    activeSel = null;
    if(selPop){
      selPop.classList.remove('dz-on');
      selPop.setAttribute('aria-hidden', 'true');
    }
    sel.classList.remove('dz-open');
    sel.setAttribute('aria-expanded', 'false');
    selOpts = [];
    if(refocus) focusQuiet(sel);
  }

  function chooseSel(i){
    var sel = activeSel;
    if(!sel) return;
    var o = selOpts[i];
    if(!o){ closeSelect(true); return; }
    var val = o.value;
    closeSelect(false);
    if(String(sel.value) !== String(val)){
      sel.value = val;
      fire(sel, 'input');
      fire(sel, 'change');
    }
    syncSelTitle(sel);
    focusQuiet(sel);
  }

  function enhanceSelect(sel){
    if(sel.getAttribute('data-dz-sel') === '1') return;
    sel.setAttribute('data-dz-sel', '1');
    sel.classList.add('dz-select');
    sel.setAttribute('aria-haspopup', 'listbox');
    sel.setAttribute('aria-expanded', 'false');
    syncSelTitle(sel);
    sel.addEventListener('pointerdown', function(e){
      if(sel.disabled) return;
      e.preventDefault(); e.stopPropagation();
      sel._dzDown = Date.now();
      if(activeSel === sel){ closeSelect(false); return; }
      openSelect(sel);
    });
    sel.addEventListener('mousedown', function(e){
      if(sel.disabled) return;
      e.preventDefault();
    });
    sel.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      if(sel.disabled) return;
      if(Date.now() - (sel._dzDown || 0) > 450){
        sel._dzDown = Date.now();
        if(activeSel === sel) closeSelect(false);
        else openSelect(sel);
      }
    });
    sel.addEventListener('keydown', function(e){
      if(sel.disabled || activeSel === sel) return;
      if(e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){
        e.preventDefault();
        e.stopPropagation();
        openSelect(sel);
        if(e.key === 'ArrowUp' && selOpts.length) setSelActive(selOpts.length - 1, true);
      }
    });
    sel.addEventListener('change', function(){ syncSelTitle(sel); });
    sel.addEventListener('focus', function(){
      syncSelTitle(sel);
      if(activeSel && activeSel !== sel) closeSelect(false);
    });
  }

  /* =============================== 日期选择 =============================== */
  var cal = {viewY:0, viewM:0, focus:null, selected:null, mode:'days'};

  function ensureCalPop(){
    if(calPop) return;
    calPop = doc.createElement('div');
    calPop.className = 'dz-pop dz-cal';
    calPop.id = 'dzCalPop';
    calPop.setAttribute('role', 'dialog');
    calPop.setAttribute('aria-label', '选择日期');
    calPop.setAttribute('aria-hidden', 'true');
    calPop.innerHTML =
      '<div class="dz-cal-head">' +
        '<button type="button" class="dz-nav" data-nav="-1" aria-label="上个月">' + ICON_PREV + '</button>' +
        '<button type="button" class="dz-cal-title" data-act="mode" aria-label="切换月份选择" title="点击切换月份"><span id="dzCalTitleTxt"></span>' + ICON_CHEV + '</button>' +
        '<button type="button" class="dz-nav" data-nav="1" aria-label="下个月">' + ICON_NEXT + '</button>' +
      '</div>' +
      '<div class="dz-cal-week">' + WEEK.map(function(w){ return '<span>' + w + '</span>'; }).join('') + '</div>' +
      '<div class="dz-cal-grid" id="dzCalGrid" role="grid"></div>' +
      '<div class="dz-cal-months" id="dzCalMonths" role="grid" aria-label="选择月份"></div>' +
      '<div class="dz-cal-foot">' +
        '<button type="button" class="dz-cal-clear" data-act="clear">清除日期</button>' +
        '<button type="button" class="dz-cal-today" data-act="today">今天</button>' +
      '</div>';
    doc.body.appendChild(calPop);

    calPop.addEventListener('pointerdown', function(e){ e.preventDefault(); e.stopPropagation(); });
    calPop.addEventListener('click', function(e){
      var t = e.target;
      var nav = t.closest ? t.closest('[data-nav]') : null;
      if(nav){ e.preventDefault(); e.stopPropagation(); stepCal(parseInt(nav.getAttribute('data-nav'), 10)); return; }
      var actEl = t.closest ? t.closest('[data-act]') : null;
      if(actEl){
        e.preventDefault(); e.stopPropagation();
        var act = actEl.getAttribute('data-act');
        if(act === 'mode'){
          cal.mode = cal.mode === 'days' ? 'months' : 'days';
          renderCal();
        }else if(act === 'clear'){
          pickDate('');
        }else if(act === 'today'){
          pickDate(fmt(todayDate()));
        }
        return;
      }
      var mBtn = t.closest ? t.closest('.dz-mon') : null;
      if(mBtn){
        e.preventDefault(); e.stopPropagation();
        cal.viewM = parseInt(mBtn.getAttribute('data-m'), 10) || 0;
        cal.mode = 'days';
        ensureFocusInView();
        renderCal();
        return;
      }
      var dBtn = t.closest ? t.closest('.dz-day') : null;
      if(dBtn){
        e.preventDefault(); e.stopPropagation();
        var iso = dBtn.getAttribute('data-date');
        if(iso){ cal.focus = parseISO(iso); pickDate(iso); }
        return;
      }
    });
    calPop.addEventListener('pointerover', function(e){
      if(cal.mode !== 'days') return;
      var dBtn = e.target && e.target.closest ? e.target.closest('.dz-day') : null;
      if(!dBtn) return;
      var d = parseISO(dBtn.getAttribute('data-date'));
      if(!d) return;
      cal.focus = d;
      var nodes = calPop.querySelectorAll('.dz-day');
      for(var i = 0; i < nodes.length; i++){
        nodes[i].classList.toggle('dz-focus', nodes[i].getAttribute('data-date') === fmt(d));
      }
    });
  }

  function ensureFocusInView(){
    if(!cal.focus || cal.focus.getFullYear() !== cal.viewY || cal.focus.getMonth() !== cal.viewM){
      var day = cal.focus ? cal.focus.getDate() : 1;
      var dim = new Date(cal.viewY, cal.viewM + 1, 0).getDate();
      cal.focus = new Date(cal.viewY, cal.viewM, Math.min(day, dim));
    }
  }

  function stepCal(delta){
    if(!delta) return;
    if(cal.mode === 'months'){
      cal.viewY += delta;
      renderCal();
      return;
    }
    var base = new Date(cal.viewY, cal.viewM + delta, 1);
    cal.viewY = base.getFullYear();
    cal.viewM = base.getMonth();
    ensureFocusInView();
    renderCal();
  }

  function renderCal(){
    if(!calPop) return;
    calPop.classList.toggle('dz-months-mode', cal.mode === 'months');
    var title = calPop.querySelector('#dzCalTitleTxt');
    if(!title) return;
    var td = todayDate(), tdIso = fmt(td);
    if(cal.mode === 'months'){
      title.textContent = cal.viewY + '年';
      var mh = '';
      for(var m = 0; m < 12; m++){
        var cls = 'dz-mon' + (cal.viewY === td.getFullYear() && m === td.getMonth() ? ' dz-cur-m' : '')
          + (cal.selected && cal.selected.getFullYear() === cal.viewY && cal.selected.getMonth() === m ? ' dz-sel-m' : '');
        mh += '<button type="button" class="' + cls + '" data-m="' + m + '" aria-label="' + cal.viewY + '年' + (m + 1) + '月">' + (m + 1) + '月</button>';
      }
      calPop.querySelector('#dzCalMonths').innerHTML = mh;
      return;
    }
    title.textContent = cal.viewY + '年' + (cal.viewM + 1) + '月';
    var first = new Date(cal.viewY, cal.viewM, 1);
    var offset = (first.getDay() + 6) % 7; // 周一为一周起点
    var start = new Date(cal.viewY, cal.viewM, 1 - offset);
    var selIso = cal.selected ? fmt(cal.selected) : '';
    var focIso = cal.focus ? fmt(cal.focus) : '';
    var out = '';
    for(var i = 0; i < 42; i++){
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var iso = fmt(d);
      var c = 'dz-day' + (d.getMonth() !== cal.viewM ? ' dz-out' : '')
        + (iso === tdIso ? ' dz-today' : '') + (iso === selIso ? ' dz-sel' : '') + (iso === focIso ? ' dz-focus' : '');
      out += '<button type="button" class="' + c + '" data-date="' + iso + '" role="gridcell" aria-selected="' + (iso === selIso ? 'true' : 'false')
        + '" aria-label="' + d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日' + (iso === tdIso ? '，今天' : '') + '">'
        + d.getDate() + '</button>';
    }
    calPop.querySelector('#dzCalGrid').innerHTML = out;
  }

  function posCalPop(input){
    if(!calPop || !input) return;
    var W = vw(), H = vh();
    var w = Math.min(326, W - 16);
    calPop.style.width = w + 'px';
    calPop.style.left = '-9999px';
    calPop.style.top = '0px';
    calPop.classList.remove('dz-on', 'dz-up');
    var ph = calPop.offsetHeight || 356;
    var rect = input.getBoundingClientRect();
    var below = H - rect.bottom - 10;
    var above = rect.top - 10;
    var openUp = below < ph + 6 && above > below;
    var top = openUp ? Math.max(8, rect.top - ph - 8) : Math.min(Math.max(8, H - ph - 8), rect.bottom + 8);
    var left = rect.left + rect.width / 2 - w / 2;
    left = Math.min(Math.max(8, left), Math.max(8, W - w - 8));
    var ox = Math.min(Math.max(0, rect.left + rect.width / 2 - left), w);
    calPop.classList.toggle('dz-up', openUp);
    calPop.style.left = Math.round(left) + 'px';
    calPop.style.top = Math.round(top) + 'px';
    calPop.style.transformOrigin = Math.round(ox) + 'px ' + (openUp ? '100%' : '0%');
  }

  function openDate(input){
    if(!input || input.disabled) return;
    ensureCalPop();
    if(activeSel) closeSelect(false);
    if(activeDate && activeDate !== input) closeDate(false);
    activeDate = input;
    input._dzDown = Date.now();
    var selected = parseISO(input.value);
    var base = selected || todayDate();
    cal.selected = selected;
    cal.focus = selected ? new Date(selected.getFullYear(), selected.getMonth(), selected.getDate())
                         : todayDate();
    cal.viewY = base.getFullYear();
    cal.viewM = base.getMonth();
    cal.mode = 'days';
    renderCal();
    posCalPop(input);
    void calPop.offsetHeight;
    calPop.classList.add('dz-on');
    calPop.setAttribute('aria-hidden', 'false');
    input.classList.add('dz-open');
    input.setAttribute('aria-expanded', 'true');
    focusQuiet(input);
  }

  function closeDate(refocus){
    if(!activeDate) return;
    var input = activeDate;
    activeDate = null;
    if(calPop){
      calPop.classList.remove('dz-on');
      calPop.setAttribute('aria-hidden', 'true');
    }
    input.classList.remove('dz-open');
    input.setAttribute('aria-expanded', 'false');
    if(refocus) focusQuiet(input);
  }

  function pickDate(iso){
    var input = activeDate;
    if(!input) return;
    closeDate(false);
    if(input.value !== iso){
      input.value = iso;
      fire(input, 'input');
      fire(input, 'change');
    }
    focusQuiet(input);
  }

  function enhanceDate(input){
    if(input.getAttribute('data-dz-date') === '1') return;
    input.setAttribute('data-dz-date', '1');
    var hadPlaceholder = input.getAttribute('placeholder');
    // 转成只读文本触发器：显示更干净，点击弹出自绘日历；value 仍是 YYYY-MM-DD
    try{ input.type = 'text'; }catch(e){}
    input.readOnly = true;
    input.setAttribute('autocomplete', 'off');
    input.classList.add('dz-date');
    if(!hadPlaceholder) input.setAttribute('placeholder', '选择日期');
    input.setAttribute('aria-haspopup', 'dialog');
    input.setAttribute('aria-expanded', 'false');
    input.addEventListener('pointerdown', function(e){
      if(input.disabled) return;
      e.preventDefault(); e.stopPropagation();
      input._dzDown = Date.now();
      if(activeDate === input){ closeDate(false); return; }
      openDate(input);
    });
    input.addEventListener('mousedown', function(e){
      if(input.disabled) return;
      e.preventDefault();
    });
    input.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      if(input.disabled) return;
      if(Date.now() - (input._dzDown || 0) > 450){
        input._dzDown = Date.now();
        if(activeDate === input) closeDate(false);
        else openDate(input);
      }
    });
    input.addEventListener('keydown', function(e){
      if(input.disabled || activeDate === input) return;
      if(e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Spacebar'){
        e.preventDefault();
        e.stopPropagation();
        openDate(input);
      }
    });
    input.addEventListener('focus', function(){
      if(activeSel) closeSelect(false);
    });
  }

  /* =============================== 全局键盘与关闭 =============================== */
  // 捕获阶段优先处理弹层键盘，避免 Esc / Enter 同时触发页面抽屉或编辑弹层的快捷键
  doc.addEventListener('keydown', function(e){
    if(activeSel){
      if(e.key === 'Escape' || e.key === 'Esc'){ e.preventDefault(); e.stopPropagation(); closeSelect(true); return; }
      if(e.key === 'Tab'){ closeSelect(false); return; }
      if(!selOpts.length) return;
      if(e.key === 'ArrowDown'){ e.preventDefault(); e.stopPropagation(); setSelActive(selAct + 1, true); return; }
      if(e.key === 'ArrowUp'){ e.preventDefault(); e.stopPropagation(); setSelActive(selAct - 1, true); return; }
      if(e.key === 'Home'){ e.preventDefault(); e.stopPropagation(); setSelActive(0, true); return; }
      if(e.key === 'End'){ e.preventDefault(); e.stopPropagation(); setSelActive(selOpts.length - 1, true); return; }
      if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){ e.preventDefault(); e.stopPropagation(); chooseSel(selAct); return; }
    }
    if(activeDate){
      if(e.key === 'Escape' || e.key === 'Esc'){ e.preventDefault(); e.stopPropagation(); closeDate(true); return; }
      if(e.key === 'Tab'){ closeDate(false); return; }
      if(cal.mode !== 'days'){
        if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){
          e.preventDefault(); e.stopPropagation(); cal.mode = 'days'; renderCal();
        }
        return;
      }
      if(!cal.focus) cal.focus = new Date(cal.viewY, cal.viewM, 1);
      var moved = false;
      if(e.key === 'ArrowLeft'){ cal.focus = new Date(cal.focus.getFullYear(), cal.focus.getMonth(), cal.focus.getDate() - 1); moved = true; }
      else if(e.key === 'ArrowRight'){ cal.focus = new Date(cal.focus.getFullYear(), cal.focus.getMonth(), cal.focus.getDate() + 1); moved = true; }
      else if(e.key === 'ArrowUp'){ cal.focus = new Date(cal.focus.getFullYear(), cal.focus.getMonth(), cal.focus.getDate() - 7); moved = true; }
      else if(e.key === 'ArrowDown'){ cal.focus = new Date(cal.focus.getFullYear(), cal.focus.getMonth(), cal.focus.getDate() + 7); moved = true; }
      else if(e.key === 'PageUp' || e.key === 'PageDown'){
        var delta = e.key === 'PageUp' ? -1 : 1;
        var day = cal.focus.getDate();
        var ny = cal.focus.getFullYear(), nm = cal.focus.getMonth() + delta;
        var nd = new Date(ny, nm, 1);
        var dim = new Date(nd.getFullYear(), nd.getMonth() + 1, 0).getDate();
        cal.focus = new Date(nd.getFullYear(), nd.getMonth(), Math.min(day, dim));
        moved = true;
      }
      if(moved){
        e.preventDefault(); e.stopPropagation();
        cal.viewY = cal.focus.getFullYear();
        cal.viewM = cal.focus.getMonth();
        renderCal();
        return;
      }
      if(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar'){
        e.preventDefault(); e.stopPropagation();
        if(cal.focus) pickDate(fmt(cal.focus));
      }
    }
  }, true);

  doc.addEventListener('pointerdown', function(e){
    var t = e.target;
    if(activeSel && selPop && !selPop.contains(t) && t !== activeSel) closeSelect(false);
    if(activeDate && calPop && !calPop.contains(t) && t !== activeDate) closeDate(false);
  }, true);

  window.addEventListener('scroll', function(e){
    var t = e.target;
    if(activeSel && selPop && t !== selPop && !(t && selPop.contains(t))) closeSelect(false);
    if(activeDate && calPop && t !== calPop && !(t && calPop.contains(t))) closeDate(false);
  }, true);

  window.addEventListener('resize', function(){
    if(activeSel) closeSelect(false);
    if(activeDate) closeDate(false);
  });

  /* =============================== 扫描与动态监听 =============================== */
  function scan(root){
    root = root || doc;
    if(!root.querySelectorAll) return;
    var nodes = root.querySelectorAll('select, input[type="date"]');
    for(var i = 0; i < nodes.length; i++){
      var el = nodes[i];
      if(el.tagName === 'SELECT') enhanceSelect(el);
      else enhanceDate(el);
    }
  }

  function start(){
    if(!doc.body) return;
    scan(doc.body);
    try{
      var mo = new MutationObserver(function(muts){
        var need = false;
        for(var i = 0; i < muts.length; i++){
          if(muts[i].addedNodes && muts[i].addedNodes.length){ need = true; break; }
        }
        if(need) scan(doc.body);
      });
      mo.observe(doc.body, {childList:true, subtree:true});
    }catch(e){}
  }

  if(doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
  else start();
})();