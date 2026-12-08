(function (root, factory) {
  var model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.CareerLabModel = model;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FEEDBACK = Object.freeze([
    { key: 'want', icon: '💗', label: '我想做' },
    { key: 'curious', icon: '👀', label: '有点好奇' },
    { key: 'hesitant', icon: '⚡', label: '想投，但不太敢' },
    { key: 'no', icon: '×', label: '不感兴趣' }
  ]);
  const TYPES = new Set(FEEDBACK.map(item => item.key));
  const emptyState = () => ({ version: 1, responses: {}, events: [], clocks: {} });
  function decode(raw) {
    if (!raw) return { state: emptyState(), problem: null };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || typeof parsed.responses !== 'object' || Array.isArray(parsed.responses) || !parsed.responses)
        throw new Error('Unsupported feedback format');
      const state = emptyState();
      let invalid = false;
      for (const [id, entry] of Object.entries(parsed.responses)) {
        if (['__proto__', 'constructor', 'prototype'].includes(id) || !id || !entry || !TYPES.has(entry.type) || typeof entry.updatedAt !== 'string') {
          invalid = true; continue;
        }
        state.responses[id] = { type: entry.type, updatedAt: entry.updatedAt };
      }
      state.events = (Array.isArray(parsed.events) ? parsed.events : []).filter(event =>
        event && typeof event.jobId === 'string' && typeof event.at === 'string' &&
        (event.from === null || TYPES.has(event.from)) && (event.to === null || TYPES.has(event.to))
      ).slice(-500).map(event => ({ jobId: event.jobId, from: event.from, to: event.to, at: event.at }));
      for(const [id,entry] of Object.entries(parsed.clocks||{}))if(id&&!['__proto__','constructor','prototype'].includes(id)&&entry&&(entry.type===null||TYPES.has(entry.type))&&typeof entry.updatedAt==='string')
        state.clocks[id]={type:entry.type,updatedAt:entry.updatedAt};
      return { state, problem: invalid ? 'partial' : null };
    } catch (_) { return { state: emptyState(), problem: 'invalid' }; }
  }
  function readStorage(storage, key) {
    try {
      const raw = storage.getItem(key);
      return { ...decode(raw), raw };
    } catch (_) { return { state: emptyState(), problem: 'unavailable', raw: null }; }
  }
  function writeStorage(storage, key, state, recoveryRaw) {
    try {
      if (recoveryRaw !== null && recoveryRaw !== undefined && storage.getItem(key + '.recovery') === null)
        storage.setItem(key + '.recovery', recoveryRaw);
      storage.setItem(key, JSON.stringify(state));
      return true;
    } catch (_) { return false; }
  }
  function updateFeedback(state, jobId, type, at) {
    if (!TYPES.has(type)) throw new Error('Unknown feedback');
    if (!jobId || ['__proto__', 'constructor', 'prototype'].includes(jobId)) throw new Error('Invalid job ID');
    const previous = state.responses[jobId]?.type || null;
    const next = previous === type ? null : type;
    const responses = { ...state.responses };
    if (next) responses[jobId] = { type: next, updatedAt: at };
    else delete responses[jobId];
    return {
      version: 1, responses, clocks:{...(state.clocks||{}),[jobId]:{type:next,updatedAt:at}},
      events: [...state.events, { jobId, from: previous, to: next, at }].slice(-500)
    };
  }
  function scopeJobs(jobs, query, category) {
    const terms = String(query || '').normalize('NFKC').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return jobs.filter(job => {
      if (category && category !== 'all' && job.category !== category) return false;
      const haystack = [job.title, job.company, job.location, job.workContent, job.conditions, job.reason, job.gap, job.salaryShort].join(' ').normalize('NFKC').toLocaleLowerCase();
      return terms.every(term => haystack.includes(term));
    });
  }
  function countsFor(jobs, state) {
    const counts = { all: jobs.length, unreviewed: 0, want: 0, curious: 0, hesitant: 0, no: 0 };
    for (const job of jobs) {
      const type = state.responses[job.id]?.type;
      if (TYPES.has(type)) counts[type]++;
      else counts.unreviewed++;
    }
    return counts;
  }
  function selectJobs(jobs, state, query, category, filter) {
    return scopeJobs(jobs, query, category).filter(job => {
      const type = state.responses[job.id]?.type || null;
      if (filter === 'all') return true;
      if (filter === 'unreviewed') return !type;
      return type === filter;
    });
  }
  function nextVisibleId(previousIds, visibleIds, currentId) {
    const remaining = new Set(visibleIds);
    const index = previousIds.indexOf(currentId);
    if (index < 0) return visibleIds[0] || null;
    for (const id of previousIds.slice(index + 1)) if (remaining.has(id)) return id;
    for (const id of previousIds.slice(0, index).reverse()) if (remaining.has(id)) return id;
    return visibleIds[0] || null;
  }
  function undoFeedback(state, action, at) {
    if (!action || !action.jobId || ['__proto__','constructor','prototype'].includes(action.jobId)) return { state, restored: false };
    const current = state.responses[action.jobId] || null;
    const expected = action.expected || null;
    if ((current?.type || null) !== (expected?.type || null) || (current?.updatedAt || null) !== (expected?.updatedAt || null))
      return { state, restored: false };
    const previousType = action.previous?.type || null;
    const nextType = previousType || current?.type;
    if (!TYPES.has(nextType) || previousType === (current?.type || null)) return { state, restored: false };
    return { state: updateFeedback(state, action.jobId, nextType, at), restored: true };
  }
  function modeConfig(mode, isTest) {
    if (!['private','demo'].includes(mode)) throw Error('Unknown data mode');
    const prefix = mode === 'demo' ? 'career-lab.demo.' : 'career-lab.';
    const suffix = isTest ? '.test' : '';
    return Object.freeze({ feedbackKey: prefix + 'feedback.v0.1' + suffix, settingsKey: prefix + 'commute.v0.1' + suffix });
  }

  const BRAND = Object.freeze({ displayName: 'Nova Career Lab', githubAccount: 'Nova-career-lab' });
  const DEMO_VERSION = '0.2.4';
  function publicDemoKeys(basePath, isTest) {
    let scope = String(basePath || '/').split(/[?#]/,1)[0].replace(/\/+/g,'/');
    if (!scope.startsWith('/')) scope = '/' + scope;
    if (!scope.endsWith('/')) scope += '/';
    if (scope.length > 240) throw Error('Invalid Demo scope');
    const namespace = 'career-lab.public-demo.v1.' + encodeURIComponent(scope) + '.';
    const suffix = isTest ? '.test' : '';
    return Object.freeze({mode:'demo', namespace, feedbackKey:namespace+'feedback'+suffix,
      settingsKey:namespace+'commute'+suffix, viewKey:namespace+'view'+suffix, guideKey:namespace+'guide'+suffix});
  }
  function localDemoKeys(isTest) {
    const old=modeConfig('demo',isTest), suffix=isTest?'.test':'';
    return Object.freeze({...old,mode:'demo',namespace:'career-lab.demo.',
      viewKey:'career-lab.demo.view.v1'+suffix,guideKey:'career-lab.demo.guide.v1'+suffix});
  }
  function validateDemoView(value, ids) {
    if (!value || value.version !== 1 || typeof value !== 'object') throw Error('Invalid Demo view');
    const pick=(key,values,fallback)=>values.includes(value[key])?value[key]:fallback;
    const allowedIds=new Set(ids);
    const list=key=>Array.isArray(value[key]) ? [...new Set(value[key].filter(id=>allowedIds.has(id)))].slice(0,ids.length) : [];
    return {version:1,
      filter:pick('filter',['unreviewed','all','want','curious','hesitant','no'],'unreviewed'),
      query:typeof value.query==='string'?value.query.slice(0,120):'',
      category:pick('category',['all','direct','transferable','stretch','unexpected'],'all'),
      basis:pick('basis',['station','office'],'station'),
      maxMinutes:pick('maxMinutes',['all','60','75','90','120','unknown'],'all'),
      remote:pick('remote',['all','allowed','negotiable','onsite','unknown'],'all'),
      sort:pick('sort',['original','commute-asc','commute-desc','remote'],'original'),
      keepUnknown:value.keepUnknown!==false,
      opened:list('opened'),lifeOpened:list('lifeOpened'),courageOpened:list('courageOpened'),
      anchorId:allowedIds.has(value.anchorId)?value.anchorId:null};
  }
  function readDemoView(storage,key,ids) {
    try {
      const raw=storage.getItem(key);
      if(raw===null)return {value:null,problem:null};
      try{return {value:validateDemoView(JSON.parse(raw),ids),problem:null};}
      catch(_){return {value:null,problem:'invalid'};}
    } catch(_){return {value:null,problem:'unavailable'};}
  }
  function writeDemoView(storage,key,view,ids) {
    try {storage.setItem(key,JSON.stringify(validateDemoView(view,ids)));return true;}
    catch(_){return false;}
  }
  function resetDemoStorage(storage,keys) {
    const namespace=keys?.namespace;
    if(keys?.mode!=='demo' || typeof namespace!=='string' ||
      !(namespace==='career-lab.demo.' || namespace.startsWith('career-lab.public-demo.v1.')))
      throw Error('Only Demo records can be reset');
    const exact=[keys.feedbackKey,keys.settingsKey,keys.viewKey,keys.guideKey,keys.feedbackKey+'.workflow'];
    if(exact.some(key=>typeof key!=='string'||!key.startsWith(namespace)))throw Error('Mixed storage namespaces');
    const targets=[...exact,keys.feedbackKey+'.recovery',keys.settingsKey+'.recovery',keys.viewKey+'.recovery'];
    const failures=[];
    for(const key of targets) {
      try{storage.removeItem(key);if(storage.getItem(key)!==null)failures.push(key);}
      catch(_){failures.push(key);}
    }
    return {ok:failures.length===0,failed:failures.length};
  }
  const DEMO_REVIEW_OPTIONS=Object.freeze({
    ease:['容易上手','有点犹豫','没弄明白'],
    favorite:['💗 我想做','👀 有点好奇','⚡ 想投，但不太敢','× 不感兴趣','还没想好'],
    issue:['按钮含义','反馈后的跳转','岗位阅读','通勤信息','保存与重置','没有遇到问题','其他（回邀请笔记补充）']
  });
  function formatDemoReview(input,version) {
    const safe=key=>DEMO_REVIEW_OPTIONS[key].includes(input?.[key])?input[key]:'未选择';
    return [BRAND.displayName+' Demo v'+(/^\d+\.\d+\.\d+$/.test(version)?version:DEMO_VERSION),
      '上手感受：'+safe('ease'),'最想保留的反馈：'+safe('favorite'),'最需要改进：'+safe('issue'),
      '仅体验反馈，不含履历、岗位选择或浏览记录。'].join('\n');
  }

  return Object.freeze({ BRAND, DEMO_VERSION, publicDemoKeys, localDemoKeys, validateDemoView, readDemoView, writeDemoView, resetDemoStorage, DEMO_REVIEW_OPTIONS, formatDemoReview, modeConfig, nextVisibleId, undoFeedback, FEEDBACK, emptyState, decode, readStorage, writeStorage, updateFeedback, scopeJobs, countsFor, selectJobs });
});
