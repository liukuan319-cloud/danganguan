/* 党案馆 · 原版前端静态展示适配层：只拦截接口和站内路径，不改页面结构与样式 */
(function () {
  'use strict';
  var SNAP = window.__DEMO_API__ || {};
  var ROUTE_MAP = {
    'entry': 'entry.html', 'login': 'login.html', 'workbench': 'workbench.html',
    'collect-center': 'collect_center.html', 'collect': 'collect.html', 'review': 'review.html',
    'materials': 'materials.html', 'roster': 'roster.html', 'notices': 'notices.html',
    'rules': 'rules.html', 'activities': 'activities.html', 'archive': 'archive.html',
    'data-out': 'data_out.html', 'accounts': 'accounts.html', 'me': 'me.html',
    'settings': 'settings.html', 'help': 'help.html', 'history': 'history.html',
    'batches': 'batches.html', 'fill': 'fill.html'
  };
  function mapPath(href) {
    var m = /^\/([a-z0-9-]+)([/?#].*)?$/.exec(href || '');
    if (m && ROUTE_MAP[m[1]]) return ROUTE_MAP[m[1]] + (m[2] || '');
    if (href === '/') return 'index.html';
    return href;
  }
  function fixLinks(root) {
    var list = (root || document).querySelectorAll ? (root || document).querySelectorAll('a[href]') : [];
    for (var i = 0; i < list.length; i++) {
      var h = list[i].getAttribute('href');
      if (h && h.charAt(0) === '/') {
        var nh = mapPath(h);
        if (nh !== h) list[i].setAttribute('href', nh);
      }
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = a.getAttribute('href');
    if (h && h.charAt(0) === '/' && h.indexOf('/api/') !== 0) {
      var nh = mapPath(h);
      if (nh !== h) a.setAttribute('href', nh);
    }
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { fixLinks(); });
  else fixLinks();

  var origFetch = window.fetch ? window.fetch.bind(window) : null;

  function jsonResp(obj, status) {
    return new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  var byPath = {};
  Object.keys(SNAP).forEach(function (k) {
    var i = k.indexOf('?'), p = i < 0 ? k : k.slice(0, i);
    if (!byPath[p] && i < 0) byPath[p] = k;
  });
  function exact(path) {
    if (SNAP[path]) return SNAP[path];
    var i = path.indexOf('?'), p = i < 0 ? path : path.slice(0, i);
    if (byPath[p]) return SNAP[byPath[p]];
    return null;
  }
  function prefixKey(prefix) {
    var keys = Object.keys(SNAP);
    for (var i = 0; i < keys.length; i++) if (keys[i].indexOf(prefix) === 0) return SNAP[keys[i]];
    return null;
  }
  function lookup(method, path) {
    var hit = exact(path);
    if (hit) return hit;
    var p = path.split('?')[0];
    var m;
    if ((m = /^\/api\/collect-tasks\/(\d+)$/.exec(p))) { hit = prefixKey('/api/collect-tasks/' + m[1] + '?'); if (hit) return hit; }
    if (/^\/api\/rules\/check\//.test(p)) { hit = prefixKey('/api/rules/check/'); if (hit) return hit; }
    if (/^\/api\/roster\//.test(p)) { hit = prefixKey('/api/roster/'); if (hit) return hit; }
    if (/^\/api\/archive\//.test(p)) { hit = prefixKey('/api/archive/'); if (hit) return hit; }
    if (/^\/api\/ai\/history\//.test(p)) { hit = prefixKey('/api/ai/history/'); if (hit) return hit; }
    if (/^\/api\/red-resources/.test(p)) return SNAP['/api/red-resources'] || null;
    if (/^\/api\/dataout\/presets/.test(p)) { hit = prefixKey('/api/dataout/presets?'); if (hit) return hit; }
    if (/^\/api\/history/.test(p)) { hit = prefixKey('/api/history?'); if (hit) return hit; }
    if (/^\/api\/collect\/overview/.test(p)) { hit = prefixKey('/api/collect/overview'); if (hit) return hit; }
    if (/^\/api\/roster$/.test(p)) { hit = prefixKey('/api/roster?'); if (hit) return hit; }
    if (/^\/api\/archive$/.test(p)) { hit = prefixKey('/api/archive?'); if (hit) return hit; }
    if (/^\/api\/ai\/history$/.test(p)) { hit = prefixKey('/api/ai/history?'); if (hit) return hit; }
    if (/^\/api\/dataout\/changes$/.test(p)) { hit = prefixKey('/api/dataout/changes?'); if (hit) return hit; }
    if (/^\/api\/dataout\/transfers$/.test(p)) { hit = prefixKey('/api/dataout/transfers'); if (hit) return hit; }
    if (/^\/api\/fill\/info/.test(p)) { hit = prefixKey('/api/fill/info'); if (hit) return hit; }
    return null;
  }

  function mockFetch(input, init) {
    init = init || {};
    var rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
    var u;
    try { u = new URL(rawUrl, location.href); } catch (e) { u = null; }
    if (!u || u.pathname.indexOf('/api/') !== 0) {
      return origFetch ? origFetch(input, init) : Promise.reject(new Error('fetch unavailable'));
    }
    var method = (init.method || (input && input.method) || 'GET').toUpperCase();
    var path = u.pathname + (u.search || '');

    // 登录 / 退出始终可用
    if (path === '/api/auth/login' && method === 'POST') {
      var me = (SNAP['/api/auth/me'] && SNAP['/api/auth/me'].body) || { ok: true, data: {} };
      return Promise.resolve(jsonResp({ ok: true, data: (me.data || {}) }, 200));
    }
    if (path === '/api/auth/logout') return Promise.resolve(jsonResp({ ok: true, data: { message: '已退出（静态演示）' } }, 200));

    // 馆内助手在静态版里给固定说明回复
    if (path === '/api/assistant/chat' && method === 'POST') {
      var q = '';
      try { q = JSON.parse(init.body || '{}').message || ''; } catch (e) {}
      return Promise.resolve(jsonResp({ ok: true, data: {
        reply: '这是党案馆原版前端的静态展示版本，页面数据和样式都来自原网站，已内置 24 名演示党员、3 个党支部、信息采集任务和 1 套党建活动生成记录。你问的“' + String(q).slice(0, 40) + '”在完整版里由馆内智能助手结合知识库回答；展示版可以直接通过左侧菜单查看各个模块。',
        engine_label: '馆内智能助手 · 静态展示', mode: 'rag_local', sources: [], evidence: [], suggestions: []
      } }, 200));
    }

    if (method === 'GET') {
      var hit = lookup(method, path);
      if (hit) return Promise.resolve(jsonResp(hit.body, hit.status || 200));
      if (/^\/api\/export\//.test(path) || /\.(xlsx|docx)(\?|$)/.test(path)) {
        return Promise.resolve(jsonResp({ ok: false, error: { message: '当前为静态展示版，暂不提供文件下载' } }, 400));
      }
      return Promise.resolve(jsonResp({ ok: true, data: { items: [], rows: [], total: 0, count: 0, counts: {}, totals: {}, history: [], list: [], message: '静态展示版暂无更多演示数据' } }, 200));
    }

    // 写操作：静态展示版只给友好回执，不修改任何数据
    if (/^\/api\/ai\/generate/.test(path)) {
      return Promise.resolve(jsonResp({ ok: false, error: { message: '当前为静态展示版，已内置演示生成结果，无需重新生成。' } }, 400));
    }
    if (/^\/api\/export\//.test(path) || /\.(xlsx|docx)(\?|$)/.test(path)) {
      return Promise.resolve(jsonResp({ ok: false, error: { message: '当前为静态展示版，暂不提供文件下载' } }, 400));
    }
    if (path === '/api/help/feedback') return Promise.resolve(jsonResp({ ok: true, data: { message: '反馈已记录（静态展示）', id: 1 } }, 200));
    if (path === '/api/notices/send') return Promise.resolve(jsonResp({ ok: true, data: { message: '通知文案已生成（静态展示）' } }, 200));
    if (path === '/api/ai/feedback') return Promise.resolve(jsonResp({ ok: true, data: { message: '反馈已记录（静态展示）' } }, 200));
    if (path === '/api/auth/change-password') return Promise.resolve(jsonResp({ ok: false, error: { message: '静态展示版不修改演示账号密码' } }, 400));
    return Promise.resolve(jsonResp({ ok: true, data: { message: '当前为静态展示版：操作效果仅作演示，不会写入数据。', id: 1, ok: true, success: 0, failed: 0, total: 0 } }, 200));
  }

  if (origFetch) {
    window.fetch = function (input, init) {
      try { return mockFetch(input, init); } catch (e) { return origFetch(input, init); }
    };
  }
  // 将历史版本里可能出现的数据 href 兜底改成相对页面
  var mo = window.MutationObserver ? new MutationObserver(function () { fixLinks(); }) : null;
  if (mo && document.documentElement) mo.observe(document.documentElement, { childList: true, subtree: true });
})();