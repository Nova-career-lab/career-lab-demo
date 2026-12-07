(function () {
  'use strict';
  const ctx = window.CAREER_LAB_CONTEXT;
  const isDemo = ctx?.mode === 'demo';
  const profile = window.CAREER_LAB_PROFILE;
  const M = window.CareerLabModel;
  const data = window.CAREER_LAB_DATA;
  const W = window.CareerLabCommute;
  const workData = window.CAREER_LAB_WORKLIFE;
  const $ = id => document.getElementById(id);
  if (!data || !M || !W || !workData || !ctx || !['private','demo'].includes(ctx.mode) || (isDemo && (!data.isDemo || !workData.isDemo || !profile?.fictional)) || (!isDemo && (data.isDemo || workData.isDemo))) {
    $('storage-notice').hidden = false;
    $('storage-notice').textContent = ctx?.publicDemo ? '演示资料未能载入，请刷新页面重试。' : '岗位资料未能载入。请通过 START.cmd 重新打开本地原型。';
    return;
  }
  const isTest = new URLSearchParams(location.search).get('test') === '1';
  const demoVersion=M.DEMO_VERSION;
  const keys = isDemo ? (ctx.publicDemo ? M.publicDemoKeys(new URL('.',location.href).pathname,isTest) : M.localDemoKeys(isTest)) : M.modeConfig(ctx.mode,isTest);
  const jobIds=data.jobs.map(job=>job.id);
  let demoReady=false, demoAnchorId=null, demoScrollTimer;
  const storageKey = keys.feedbackKey;
  let storage;
  try { storage = window.localStorage; } catch (_) { storage = { getItem() { throw new Error(); }, setItem() { throw new Error(); } }; }
  const resumeView=isDemo?M.readDemoView(storage,keys.viewKey,jobIds):{value:null,problem:null};
  let loaded = M.readStorage(storage, storageKey);
  let state = loaded.state;
  let recoveryRaw = loaded.problem === 'invalid' || loaded.problem === 'partial' ? loaded.raw : null;
  let filter = 'unreviewed';
  let query = '';
  let category = 'all';
  let timer;
  let sessionOnly = loaded.problem === 'unavailable';
  const settingsKey = keys.settingsKey;
  const modeDefaults = W.defaultSettingsFor(workData);
  const settingsLoaded = W.readSettings(storage, settingsKey, modeDefaults);
  let settings = settingsLoaded.settings;
  let settingsRecovery = settingsLoaded.problem === 'invalid' ? settingsLoaded.raw : null;
  const lifeOpened = new Set();
  function settingsNotice(message) { $('settings-notice').textContent = message; $('settings-notice').hidden = !message; }
  function syncSettingsForm() {
    $('origin-station').value = settings.originStation;
    $('commute-date').value = settings.date;
    $('departure-time').value = settings.departureTime;
    $('commute-summary').textContent = settings.originStation + ' · ' + settings.date + ' ' + settings.departureTime;
  }
  function lifeOptions() {
    return { basis: $('commute-basis').value, maxMinutes: $('max-commute').value,
      remote: $('remote-filter').value, sort: $('job-sort').value, keepUnknown: $('keep-unknown').checked };
  }
  function resetLifeFilters() {
    $('commute-basis').value = 'station'; $('max-commute').value = 'all';
    $('remote-filter').value = 'all'; $('job-sort').value = 'original'; $('keep-unknown').checked = true;
  }
  function saveSettings(next) {
    try {
      settings = W.validateSettings(next);
      const saved = W.writeSettings(storage, settingsKey, settings, settingsRecovery);
      if (saved) settingsRecovery = null;
      syncSettingsForm(); render();
      settingsNotice(saved ? '通勤设置已保存在当前浏览器。没有已核查路线的条件显示 Unknown。' : '设置仅在本页暂存：浏览器未能保存。');
      toast(saved ? '通勤设置已保存' : '通勤设置 · 本页暂存');
    } catch (error) { settingsNotice(error.message); }
  }
  syncSettingsForm();
  if (settingsLoaded.problem) settingsNotice(settingsLoaded.problem === 'invalid' ? '旧通勤设置未能读取，显示默认样本；原记录会保留恢复副本。' : '浏览器存储不可用，通勤设置只能在本页暂存。');
  $('commute-form').addEventListener('submit', event => {
    event.preventDefault();
    saveSettings({ version: 1, originStation: $('origin-station').value, date: $('commute-date').value, departureTime: $('departure-time').value });
  });
  $('default-commute').addEventListener('click', () => saveSettings({ ...modeDefaults }));
  for (const id of ['commute-basis','max-commute','remote-filter','job-sort','keep-unknown'])
    $(id).addEventListener('change', render);
  $('clear-life-filters').addEventListener('click', () => { resetLifeFilters(); render(); });
  const opened = new Set();
  const courageOpened = new Set();
  const categoryNames = { direct: '直接匹配', transferable: '跨领域机会', stretch: '大胆尝试', unexpected: '意外机会' };
  function el(tag, className, text) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (text !== undefined) item.textContent = text;
    return item;
  }
  function notice(text) {
    $('storage-notice').textContent = text;
    $('storage-notice').hidden = !text;
  }
  if (sessionOnly) notice('浏览器存储暂不可用，选择只能保留到这次页面关闭。你仍可用页面底部的“备份我的反馈”保存文件。');
  else if (loaded.problem) notice('部分已有反馈未能读取。原记录会保留一份恢复副本；本页仅显示可读取的选择。');
  document.documentElement.dataset.mode = ctx.mode;
  document.title = M.BRAND.displayName + ' · ' + (isDemo ? 'Demo 演示数据 v'+demoVersion : '私人岗位浏览 V0.1');
  $('mode-label').textContent = (isTest ? '交互测试 · ' : '') + (isDemo ? '演示模式' : '私人模式');
  function modeUrl(url) { return url + (isTest ? '?test=1' : ''); }
  $('private-mode-link').hidden = !ctx.canOpenPrivate;
  $('private-mode-link').href = ctx.privateUrl ? modeUrl(ctx.privateUrl) : './';
  $('demo-mode-link').href = ctx.demoUrl ? modeUrl(ctx.demoUrl) : './';
  (isDemo ? $('demo-mode-link') : $('private-mode-link')).setAttribute('aria-current','page');
  $('demo-notice').hidden = !isDemo;
  $('demo-stamp').hidden = !isDemo;
  $('dataset-date').textContent = isDemo ? '虚构示例 · 非真实招聘' : '资料核对 ' + data.checkedDate;
  $('sample-explainer').textContent = isDemo
    ? '当前为虚构通勤样本；改变条件后没有对应示例时显示Unknown。不要在演示模式填写真实个人信息。'
    : '已核查样本：' + modeDefaults.date + ' ' + modeDefaults.departureTime + ' 从' + modeDefaults.originStation + '出发。更改条件后没有核查样本则显示Unknown，可手动查询。';
  $('boundary-explainer').textContent = workData.reference.boundary;
  $('page-data-note').textContent = isDemo
    ? 'DEMO：人物、经历、偏好、岗位、薪资、通勤及政策全部虚构；操作仅是演示反馈，不是真实求职意向。截图请保留演示标识。'
    : '岗位来自现有真实资料；推荐理由为AI判断，个人能力依据主要为自述。招聘状态与条件以原页为准。私人模式截图不能直接作为公开素材。';
  if (isDemo) {
    $('profile-panel').hidden = false;
    $('profile-summary').textContent = '演示求职档案 · ' + profile.name;
    const content = $('profile-content');
    content.append(el('p','',profile.summary),el('p','profile-fiction',profile.boundary));
    for (const [title,items] of [
      ['职业经历与个人贡献',profile.experience.map(row => row.period + '｜' + row.company + ' · ' + row.role + '：' + row.contribution)],
      ['教育背景',profile.education],['技能示例',profile.skills],['求职偏好',profile.preferences]
    ]) {
      const section=el('section','profile-section'); section.append(el('h2','',title));
      const list=el('ul'); for(const item of items)list.append(el('li','',item));
      section.append(list); content.append(section);
    }
  }
  $('total-count').textContent = data.jobs.length;
  $('job-count-label').textContent = isDemo ? '演示岗位' : '真实岗位';
  $('explore-count').textContent = data.jobs.filter(job => job.nonDesign).length;

  const filters = [
    { key: 'unreviewed', label: '继续浏览' }, { key: 'all', label: '全部记录' },
    ...M.FEEDBACK.map(item => ({ key: item.key, label: item.icon + ' ' + item.label }))
  ];
  for (const item of filters) {
    const button = el('button', 'filter-button');
    button.type = 'button'; button.dataset.filter = item.key;
    button.append(el('span', '', item.label), el('span', 'filter-count', '0'));
    button.setAttribute('aria-pressed', String(item.key === filter));
    button.addEventListener('click', () => { filter = item.key; render(); });
    $('feedback-filters').append(button);
  }
  function section(label, text, className, small) {
    const block = el('section', 'card-section ' + (className || ''));
    const heading = el('h4', '', label);
    if (small) heading.append(el('small', '', small));
    block.append(heading, el('p', '', text));
    return block;
  }
  let pendingUndo = null;
  function toast(message, undoable = false) {
    clearTimeout(timer);
    $('save-message').textContent = message;
    $('undo-feedback').hidden = !undoable;
    $('dismiss-status').hidden = !undoable;
    $('save-status').classList.add('visible');
    if (!undoable) {
      pendingUndo = null;
      timer = setTimeout(() => { $('save-status').classList.remove('visible'); }, 3200);
    }
  }
  function focusCardOrEnd(id) {
    saveDemoView(id);
    const card = Array.from($('jobs').children).find(item => item.dataset.jobId === id);
    const target = card || (!$('empty-state').hidden ? $('empty-state') : $('feedback-filters'));
    requestAnimationFrame(() => {
      if (!target.isConnected) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });
  }
  function feedback(job, type) {
    const previousIds = Array.from($('jobs').children, card => card.dataset.jobId);
    const previous = state.responses[job.id] || null;
    const at = new Date().toISOString();
    const nextState = M.updateFeedback(state, job.id, type, at);
    const saved = M.writeStorage(storage, storageKey, nextState, recoveryRaw);
    state = nextState;
    if (saved) {
      recoveryRaw = null; sessionOnly = false; notice('');
    } else {
      sessionOnly = true;
      notice('这次选择未能写入浏览器，只在本页暂存。关闭前可'+(isDemo?'“下载体验进度”。':'“备份我的反馈”。'));
    }
    const chosen = state.responses[job.id]?.type || null;
    pendingUndo = { jobId: job.id, previous, expected: state.responses[job.id] || null, filter };
    render();
    const visibleIds = Array.from($('jobs').children, card => card.dataset.jobId);
    const removed = !visibleIds.includes(job.id);
    if (removed) {
      focusCardOrEnd(M.nextVisibleId(previousIds, visibleIds, job.id));
    } else {
      const refreshed = Array.from($('jobs').children).find(card => card.dataset.jobId === job.id);
      Array.from(refreshed.querySelectorAll('.feedback-button')).find(button => button.dataset.type === type)?.focus({ preventScroll: true });
    }
    const label = M.FEEDBACK.find(item => item.key === chosen)?.label;
    const message = chosen
      ? '已记录：' + label + (filter === 'unreviewed' ? ' · 已移出待看' : '')
      : '已撤回反馈 · 回到待看';
    toast(message + (saved ? '' : ' · 本页暂存'), true);
  }
  $('dismiss-status').addEventListener('click', () => {
    pendingUndo = null; $('save-status').classList.remove('visible');
  });
  $('undo-feedback').addEventListener('click', () => {
    if (!pendingUndo) return;
    const action = pendingUndo;
    if (!sessionOnly) {
      const latest = M.readStorage(storage, storageKey);
      if (!latest.problem) state = latest.state;
    }
    const result = M.undoFeedback(state, action, new Date().toISOString());
    if (!result.restored) { render(); toast('这条记录已发生变化，请在对应反馈中查看。'); return; }
    state = result.state;
    const saved = M.writeStorage(storage, storageKey, state, recoveryRaw);
    if (saved) { sessionOnly = false; recoveryRaw = null; notice(''); }
    else { sessionOnly = true; notice('撤销仅在本页暂存，浏览器未能保存。'); }
    filter = action.filter;
    render(); focusCardOrEnd(action.jobId);
    toast('已撤销上一条反馈' + (saved ? '' : ' · 本页暂存'));
  });
  function worklifeFor(job) {
    const info = W.infoFor(workData, job, settings), r = info.record, route = info.route;
    const knownRoute = info.knownRoute;
    const block = el('section', 'worklife-panel');
    block.setAttribute('aria-label', job.company + ' 通勤与工作生活');
    block.append(el('p', 'worklife-title', isDemo ? '通勤与工作方式 · DEMO 演示数据' : '通勤与工作方式'));
    const highlights = el('div', 'life-highlights');
    const journey = el('div', 'life-highlight commute-highlight' + (knownRoute ? '' : ' is-unknown'));
    journey.append(el('p', 'metric-label', (isDemo ? '虚构单程 · ' : '站间单程 · ') + settings.originStation + '出发'));
    const time = el('p', 'metric-value', knownRoute ? '约' + route.stationMinutes : 'Unknown');
    if (knownRoute) time.append(el('span', 'metric-unit', '分钟'));
    journey.append(time, el('p', 'metric-context', knownRoute ? route.transfers + '次换乘 · 到' + r.destination : isDemo ? '未设置对应虚构路线' : '当前条件没有已核查路线'));
    journey.append(el('p','metric-footnote',info.totalMinutes !== null
      ? '加已知步行后约' + info.totalMinutes + '分钟到办公室'
      : knownRoute ? '办公室步行 Unknown' : '办公室总时长 Unknown'));
    const remote = el('div', 'life-highlight remote-highlight');
    remote.append(el('p', 'metric-label', '远程办公'));
    const type = r?.remoteType || 'unknown';
    const days = r?.remoteDetail?.match(/每周(\d+)天远程/)?.[1];
    const remoteText = type === 'hybrid' ? (days ? '每周' + days + '天' : '可远程') :
      type === 'allowed' ? '可远程' : type === 'negotiable' ? '可协商' : type === 'onsite' ? '原则到岗' : 'Unknown';
    const remoteValue=el('p','metric-value',remoteText);
    if (type === 'hybrid' && days) remoteValue.append(el('span','metric-unit','远程'));
    remote.append(remoteValue, el('p','metric-context',type === 'hybrid' ? isDemo ? '虚构工作条件 · 不是企业政策' : '招聘标题披露 · 适用条件待确认' :
      type === 'allowed' || type === 'negotiable' ? '远程频率待确认' :
      type === 'onsite' ? '远程安排见下方岗位说明' :
      type === 'conflict' ? '标签与正文不一致，待确认' : '岗位未明确远程安排'));
    if (type === 'unknown' || type === 'conflict') remote.classList.add('is-unknown');
    highlights.append(journey,remote); block.append(highlights);

    const secondary = el('dl', 'life-secondary');
    const holiday = r?.holiday || 'Unknown';
    const annual = holiday.match(/年休(最多)?(\d+(?:[–～-]\d+)?)日(以上)?/);
    const holidayConflict = holiday.includes('标题');
    const holidayValue = holidayConflict ? '年休天数待确认' : annual ? '年休' + (annual[1] || '') + annual[2] + '日' + (annual[3] || '') : '年休 Unknown';
    const holidayContext = holiday.split(' · ')[0];
    const overtimeUnknown = !r || r.overtime.startsWith('Unknown');
    for (const [label,value,note,unknown] of [
      ['休假',holidayValue,holidayContext, !annual || holidayConflict],
      ['加班',overtimeUnknown ? 'Unknown' : r.overtime.split('；')[0],overtimeUnknown ? '实际工时待确认' : isDemo ? '虚构场景，非实测' : '招聘披露，非实测',overtimeUnknown],
      ['每周到岗',r?.officeDaysConfirmed == null ? 'Unknown' : r.officeDaysConfirmed+'天',r?.officeDaysConfirmed == null ? '固定周天数待确认' : (isDemo ? '虚构工作周安排' : '招聘披露的周天数'),r?.officeDaysConfirmed == null]
    ]) {
      const pair=el('div',unknown ? 'is-unknown' : '');
      pair.append(el('dt','',label),el('dd','secondary-value',value),el('dd','secondary-note',note)); secondary.append(pair);
    }
    block.append(secondary);
    const details=el('details','life-details');
    details.open=lifeOpened.has(job.id);
    details.append(el('summary','',isDemo ? '虚构地址、路线与工作条件说明' : '办公地址、路线与完整工作条件'));
    const list=el('dl');
    const routeText=knownRoute
      ? (isDemo ? '虚构通勤示例：' : '') + settings.originStation + ' → ' + r.destination + '；参考条件' + route.date + ' ' + route.departureTime + '出发；列车' + route.actualDeparture + '发、' + route.arrival + '到站。路线耗时' + route.travelMinutes + '分钟＋初始候车' + route.initialWaitMinutes + '分钟＝站间' + route.stationMinutes + '分钟。' + route.path
      : route.reason;
    for (const [label,text] of [
      ['招聘办公地址',r?.address || 'Unknown'],['附近车站',r?.station || 'Unknown'],
      ['通勤估算',routeText], ['步行与入口',r?.accessNote || 'Unknown'],
      ['到办公室',info.totalMinutes !== null ? '约' + info.totalMinutes + '分钟，含已知办公室步行。' : 'Unknown：' + (knownRoute ? '办公室步行时间未确认。' : '当前路线未确认。')],
      ['路线选择条件',workData.reference.selection + '；' + workData.reference.transport + '。换乘步行速度：' + workData.reference.walkSpeed + '。'],
      ['估算边界',workData.reference.boundary], ['远程政策',r?.remoteDetail || 'Unknown'],
      ['每周到岗天数',r?.officeDays || 'Unknown'], ['加班完整说明',r?.overtime || 'Unknown'],
      ['休假完整说明',r?.holiday || 'Unknown'],['工作时间',r?.hours || 'Unknown'],
      ['核查说明',r?.evidenceNote || 'Unknown']
    ]) list.append(el('dt','',label),el('dd','',text));
    details.append(list);
    const links=el('div','life-source-links');
    for (const source of r?.sources || []) {
      const link=el('a','',source.label + ' ↗'); link.href=source.url; if(!source.url.startsWith('#')) { link.target='_blank'; link.rel='noopener noreferrer'; } links.append(link);
    }
    if (knownRoute && route.sourceUrl && !isDemo) {
      const source=el('a','','已核查路线样本 ↗'); source.href=route.sourceUrl; source.target='_blank'; source.rel='noopener noreferrer'; links.append(source);
    }
    const manual=isDemo ? null : W.routeLink(settings,r?.destination);
    if (manual) {
      const link=el('a','','手动查当前路线 ↗'); link.href=manual; link.target='_blank'; link.rel='noopener noreferrer'; links.append(link);
    }
    details.append(links,el('p','life-date',isDemo ? 'DEMO · 全部为虚构示例，无真实招聘或交通来源。' : '资料核对：' + workData.checkedDate + ' · 招聘披露与路线估算需在申请前复核。'));
    details.addEventListener('toggle',()=>{ if(!details.isConnected)return; if(details.open)lifeOpened.add(job.id); else lifeOpened.delete(job.id); saveDemoView(); });
    block.append(details); return block;
  }
  function cardFor(job) {
    const chosen = state.responses[job.id]?.type || null;
    const card = el('article', 'job-card');
    card.dataset.jobId = job.id;
    card.tabIndex = -1;
    card.dataset.feedback = chosen || '';
    const kicker = el('div', 'card-kicker');
    kicker.append(el('span', 'type-tag ' + job.category, categoryNames[job.category]), el('span', 'card-ref', job.ref));
    if(isDemo) kicker.insertBefore(el('span','demo-card-label','演示数据 · 虚构岗位'),kicker.lastChild);
    const header = el('div', 'job-header');
    const identity = el('div', 'job-identity');
    const title = el('h3', '', job.title);
    title.id = 'job-title-' + job.ref;
    card.setAttribute('aria-labelledby', title.id);
    const meta = el('div', 'job-meta');
    meta.append(el('span','',job.location),el('span','',job.nonDesign ? '非设计职能' : '设计相关'));
    identity.append(title,el('p','company',job.company),meta);
    const pay=el('div','job-pay');
    pay.append(el('p','salary',job.salaryShort + ' 万日元'),el('p','salary-note',isDemo ? '演示薪资 · 非真实招聘报价' : job.salaryShort.includes('月') ? '页面月薪 · 奖金见明细' : '页面年薪 · 具体构成见明细'));
    header.append(identity,pay); card.append(kicker,header);
    card.append(section('做什么',job.workContent,'work-section'),worklifeFor(job),
      section('为什么值得看看',job.reason,'reason-section','AI 判断'),
      section('要求与差距',job.gap,'gap-section'));

    const more = el('details', 'card-more');
    more.open = opened.has(job.id);
    more.append(el('summary', '', '工作条件、女性发展与来源'));
    const dl = el('dl');
    for (const [label, text] of [
      ['薪资明细', job.salary], ['岗位工作条件', job.conditions], ['女性发展与环境', job.women],
      ['信息边界', isDemo ? '虚构人物及岗位示例，不代表真实在招、待遇或交通。' : job.availability + '。核对日期：' + data.checkedDate + '。' + (job.deadline ? '页面预计至 ' + job.deadline + '，实际开放以原页为准。' : '未披露可靠截止，实际开放以原页为准。')],
      ['资料来源', job.origin + '；' + job.source + (job.existingJobId ? '；原岗位编号 ' + job.existingJobId : '')]
    ]) dl.append(el('dt', '', label), el('dd', '', text));
    more.append(dl);
    more.addEventListener('toggle', () => { if (!more.isConnected) return; if (more.open) opened.add(job.id); else opened.delete(job.id); saveDemoView(); });
    card.append(more);

    if(job.url) {
      const original = el('a','original-link','看招聘原文 ↗');
      original.href=job.url; original.target='_blank'; original.rel='noopener noreferrer';
      original.setAttribute('aria-label','查看 ' + job.company + ' 的招聘原文（新标签页）');
      card.append(original);
    } else card.append(el('p','demo-link-note','演示岗位 · 无真实招聘链接，不可投递'));

    const bottom = el('div', 'card-bottom');
    if (chosen === 'hesitant') {
      const courage = el('details', 'courage-note');
      courage.open = courageOpened.has(job.id);
      courage.append(el('summary', '', '⚡ 看看可以怎么试'));
      courage.append(el('p', '', '已有的依据：' + job.reason), el('p', '', '需要说清的差距：' + job.gap), el('p', '', '下一小步：' + job.nextStep));
      courage.addEventListener('toggle', () => { if (!courage.isConnected) return; if (courage.open) courageOpened.add(job.id); else courageOpened.delete(job.id); saveDemoView(); });
      bottom.append(courage);
    }
    const hint = el('p', 'response-hint', chosen ? '已选 · ' + M.FEEDBACK.find(item => item.key === chosen).label + (sessionOnly ? ' · 本页暂存' : '') : '这份工作，你怎么想？');
    hint.dataset.kind = chosen || '';
    const buttons = el('div', 'feedback-buttons');
    buttons.setAttribute('role', 'group'); buttons.setAttribute('aria-label', job.company + ' ' + job.title + ' 的反馈');
    for (const item of M.FEEDBACK) {
      const button = el('button', 'feedback-button');
      button.type = 'button'; button.dataset.type = item.key;
      button.setAttribute('aria-pressed', String(chosen === item.key));
      button.setAttribute('aria-label', job.company + ' ' + job.title + '：' + item.icon + ' ' + item.label);
      const icon = el('span', 'emoji', item.icon); icon.setAttribute('aria-hidden', 'true');
      button.append(icon, el('span', '', item.label));
      button.addEventListener('click', () => feedback(job, item.key));
      buttons.append(button);
    }
    bottom.append(hint, buttons); card.append(bottom);
    return card;
  }
  function render() {
    // Native details toggle events are asynchronous; capture visible state before a filter rerender.
    for (const card of $('jobs').children) {
      const id = card.dataset.jobId;
      const life = card.querySelector('.life-details');
      if (life) { if (life.open) lifeOpened.add(id); else lifeOpened.delete(id); }
      const more = card.querySelector('.card-more');
      if (more) { if (more.open) opened.add(id); else opened.delete(id); }
      const courage = card.querySelector('.courage-note');
      if (courage) { if (courage.open) courageOpened.add(id); else courageOpened.delete(id); }
    }
    const options = lifeOptions();
    const scoped = W.filterJobs(M.scopeJobs(data.jobs, query, category), workData, settings, options);
    const covered = data.jobs.filter(job => W.infoFor(workData, job, settings).knownRoute).length;
    $('commute-coverage').textContent = settings.originStation + ' · ' + settings.date + ' ' + settings.departureTime + '出发：' + covered + '/' + data.jobs.length + (isDemo ? '个岗位有虚构通勤示例。' : '个岗位有站间估算。') + (options.keepUnknown ? '筛选时保留Unknown。' : '已选择不保留Unknown。') + ' 当前计算方式：' + (options.basis === 'office' ? '出发站到办公室，步行未知则总时长Unknown。' : '站间，含候车与换乘，办公室步行另列。');
    const counts = M.countsFor(scoped, state);
    for (const button of $('feedback-filters').children) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
      button.querySelector('.filter-count').textContent = counts[button.dataset.filter];
    }
    const globalCounts = M.countsFor(data.jobs, state);
    $('responded-count').textContent = data.jobs.length - globalCounts.unreviewed;
    const visible = W.sortJobs(M.selectJobs(scoped, state, '', 'all', filter), workData, settings, options);
    $('jobs').replaceChildren(...visible.map(cardFor));
    $('jobs').hidden = !visible.length;
    $('empty-state').hidden = !!visible.length;
    $('result-count').textContent = filter === 'unreviewed' ? '当前还有 ' + visible.length + ' 份待看 · 共 ' + data.jobs.length + ' 份记录' : '显示 ' + visible.length + ' / ' + data.jobs.length + ' 份记录';
    $('browse-instruction').textContent = filter === 'unreviewed' ? '选一个反馈，继续下一份 · 可撤销' : '记录视图 · 可修改选择，再点已选项可撤回';
    const finished = filter === 'unreviewed' && globalCounts.unreviewed === 0;
    $('empty-title').textContent = finished ? '这一轮看完了。' : filter === 'unreviewed' ? '当前筛选下，没有待看的岗位。' : '这里暂时没有岗位';
    $('reset-filters').hidden = finished;
    $('empty-message').textContent = finished ? '你留下的想法都保存在上方反馈分类中。可以再看看喜欢、好奇，或有点不敢投的机会。' : options.maxMinutes !== 'all' || options.remote !== 'all' ? '可以放宽通勤或远程条件，或查看全部岗位。Unknown 不代表不适合。' : query || category !== 'all'
      ? '试着换一个关键词，或放宽机会类型。'
      : filter === 'all' ? '岗位资料暂未载入。' : '还没有标记为这一类的岗位。可以先看看其他机会。';
    saveDemoView();
  }
  $('search').addEventListener('input', event => { query = event.target.value; render(); });
  $('category').addEventListener('change', event => { category = event.target.value; render(); });
  $('reset-filters').addEventListener('click', () => {
    filter = 'unreviewed'; query = ''; category = 'all'; resetLifeFilters();
    $('search').value = ''; $('category').value = 'all'; render();
    $('search').focus();
  });
  $('view-all-records').addEventListener('click', () => {
    filter = 'all'; query = ''; category = 'all'; resetLifeFilters();
    $('search').value = ''; $('category').value = 'all'; render();
    $('feedback-filters').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('feedback-filters').querySelector('[data-filter="all"]').focus({ preventScroll: true });
  });
  $('export-feedback').addEventListener('click', () => {
    const file = {
      product: M.BRAND.displayName, mode: ctx.mode, isDemo, prototypeVersion: isDemo ? demoVersion : '0.1', exportedAt: new Date().toISOString(), isTest,
      datasetDate: data.checkedDate, commuteSettings: { ...settings }, ...state,
      jobs: data.jobs.filter(job => state.responses[job.id]).map(job => ({
        id: job.id, company: job.company, title: job.title, url: job.url,
        feedback: state.responses[job.id]
      })),
      note: isDemo ? '虚构数据的演示交互记录，不是真实求职意向或投递。' : '用户意向反馈，不是投递记录。'
    };
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url;
    link.download = (isDemo ? 'CareerLab-DEMO-feedback-' : 'CareerLab-feedback-') + new Date().toISOString().slice(0,10) + (isTest ? '-test' : '') + '.json';
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('反馈备份已生成');
  });
  window.addEventListener('storage', event => {
    if (event.key === settingsKey) {
      try { settings = event.newValue ? W.validateSettings(JSON.parse(event.newValue)) : { ...modeDefaults }; syncSettingsForm(); render(); settingsNotice('已同步同一浏览器中的通勤设置。'); } catch (_) { settingsNotice('另一标签页的通勤设置未能读取，仍保留本页设置。'); }
      return;
    }
    if (event.key !== storageKey) return;
    const incoming = M.decode(event.newValue);
    if (!incoming.problem) { state = incoming.state; render(); toast('已同步同一浏览器中的反馈'); }
  });

  function saveDemoView(anchor) {
    if(!isDemo || !demoReady)return;
    if(anchor !== undefined)demoAnchorId=anchor;
    const saved=M.writeDemoView(storage,keys.viewKey,{
      version:1,filter,query,category,...lifeOptions(),
      opened:[...opened],lifeOpened:[...lifeOpened],courageOpened:[...courageOpened],anchorId:demoAnchorId
    },jobIds);
    $('demo-progress-status').textContent=saved?'体验进度已保存在当前浏览器。':'浏览器未允许保存：体验仅在本页暂存。';
  }
  function restoreDemoView(view) {
    if(!view)return;
    filter=view.filter;query=view.query;category=view.category;demoAnchorId=view.anchorId;
    $('search').value=query;$('category').value=category;
    for(const [id,key] of [['commute-basis','basis'],['max-commute','maxMinutes'],['remote-filter','remote'],['job-sort','sort']])$(id).value=view[key];
    $('keep-unknown').checked=view.keepUnknown;
    for(const [set,key] of [[opened,'opened'],[lifeOpened,'lifeOpened'],[courageOpened,'courageOpened']])
      for(const id of view[key])set.add(id);
  }
  function initDemoExperience() {
    $('demo-tools').hidden=false;$('demo-guide').hidden=false;
    $('demo-version').textContent='Demo v'+demoVersion;
    document.querySelector('.edition').textContent='v'+demoVersion;
    document.querySelector('.mode-nav').hidden=!!ctx.publicDemo;
    $('export-feedback').textContent='下载体验进度 ↓';
    let acknowledged=false;
    try{acknowledged=storage.getItem(keys.guideKey)==='done';}catch(_){}
    $('demo-guide').open=!acknowledged;
    const showGuide=()=>{
      $('demo-guide').open=true;$('demo-guide').scrollIntoView({behavior:'smooth',block:'start'});
      $('demo-guide').querySelector('summary').focus({preventScroll:true});
    };
    $('demo-show-guide').addEventListener('click',showGuide);
    $('demo-start').addEventListener('click',()=>{
      try{storage.setItem(keys.guideKey,'done');}catch(_){}
      $('demo-guide').open=false;
      focusCardOrEnd(Array.from($('jobs').children)[0]?.dataset.jobId || null);
    });
    $('demo-view-profile').addEventListener('click',()=>{
      $('profile-panel').open=true;$('profile-panel').scrollIntoView({behavior:'smooth',block:'start'});
      $('profile-summary').focus({preventScroll:true});
    });
    $('demo-resume').hidden=!resumeView.value;
    $('demo-resume').addEventListener('click',()=>{
      focusCardOrEnd(demoAnchorId || Array.from($('jobs').children)[0]?.dataset.jobId || null);
    });
    const review=$('demo-review-dialog'), reset=$('demo-reset-dialog');
    function updateReview() {
      $('demo-review-output').value=M.formatDemoReview({
        ease:$('demo-review-ease').value,favorite:$('demo-review-favorite').value,issue:$('demo-review-issue').value
      },demoVersion);
    }
    $('demo-open-review').addEventListener('click',()=>{
      updateReview();$('demo-review-status').textContent='不附带岗位选择、通勤设置、时间或设备信息。';review.showModal();
    });
    $('demo-close-review').addEventListener('click',()=>review.close());
    for(const id of ['demo-review-ease','demo-review-favorite','demo-review-issue'])$(id).addEventListener('change',updateReview);
    $('demo-copy-review').addEventListener('click',async()=>{
      updateReview();
      try {
        if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
        await navigator.clipboard.writeText($('demo-review-output').value);
        $('demo-review-status').textContent='已复制。请自行回到邀请笔记的评论区或私信发送；本页没有上传。';
      }catch(_){
        $('demo-review-output').focus();$('demo-review-output').select();
        $('demo-review-status').textContent='浏览器未允许直接复制，已选中文字，请手动复制。';
      }
    });
    $('demo-download-review').addEventListener('click',()=>{
      updateReview();
      const url=URL.createObjectURL(new Blob([$('demo-review-output').value],{type:'text/plain;charset=utf-8'}));
      const link=document.createElement('a');link.href=url;link.download='CareerLab-Demo-v'+demoVersion+'-体验反馈.txt';
      link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      $('demo-review-status').textContent='反馈文字已生成下载，本页没有上传。';
    });
    $('demo-open-reset').addEventListener('click',()=>reset.showModal());
    $('demo-cancel-reset').addEventListener('click',()=>reset.close());
    $('demo-confirm-reset').addEventListener('click',()=>{
      const result=M.resetDemoStorage(storage,keys);
      demoReady=false;clearTimeout(demoScrollTimer);clearTimeout(timer);
      state=M.emptyState();recoveryRaw=null;settings={...modeDefaults};settingsRecovery=null;
      sessionOnly=!result.ok;pendingUndo=null;filter='unreviewed';query='';category='all';demoAnchorId=null;
      $('search').value='';$('category').value='all';resetLifeFilters();
      opened.clear();lifeOpened.clear();courageOpened.clear();$('jobs').replaceChildren();
      $('save-status').classList.remove('visible');syncSettingsForm();settingsNotice('');
      for(const id of ['demo-review-ease','demo-review-favorite','demo-review-issue'])$(id).value='';
      $('demo-review-output').value='';$('demo-resume').hidden=true;$('demo-guide').open=true;$('profile-panel').open=false;
      render();demoReady=true;reset.close();
      notice(result.ok?'':'本页体验已重置，但浏览器未允许清除全部旧记录；刷新后可能恢复。');
      $('demo-progress-status').textContent=result.ok?'已清除当前地址下的Demo进度，可以重新体验。':'本页已重置，浏览器中的旧记录未能全部清除。';
      $('demo-guide').scrollIntoView({behavior:'smooth',block:'start'});
      $('demo-guide').querySelector('summary').focus({preventScroll:true});
    });
    window.addEventListener('scroll',()=>{
      clearTimeout(demoScrollTimer);
      demoScrollTimer=setTimeout(()=>{
        if(!demoReady||$('jobs').hidden)return;
        const anchor=Array.from($('jobs').children).find(card=>card.getBoundingClientRect().bottom>100);
        if(anchor)saveDemoView(anchor.dataset.jobId);
      },180);
    },{passive:true});
    window.addEventListener('pagehide',()=>{clearTimeout(demoScrollTimer);saveDemoView();});
    restoreDemoView(resumeView.value);
    if(resumeView.problem==='invalid')$('demo-progress-status').textContent='浏览位置未能读取，岗位反馈仍单独保留。';
  }

  if(isDemo)initDemoExperience();
  render();
  demoReady=isDemo;
})();
