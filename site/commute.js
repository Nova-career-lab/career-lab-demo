(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CareerLabCommute = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DEFAULT_SETTINGS = Object.freeze({ version: 1, originStation: '示例起点駅', date: '2026-12-07', departureTime: '07:30' });
  function normalizeStation(value) { return String(value || '').normalize('NFKC').trim().replace(/[駅站]$/, ''); }
  function validateSettings(value) {
    if (!value || value.version !== 1 || typeof value.originStation !== 'string' || !normalizeStation(value.originStation) || value.originStation.length > 60)
      throw Error('请填写出发站（最多60字）。');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value.date) || !Number.isFinite(Date.parse(value.date + 'T00:00:00Z')) || new Date(value.date + 'T00:00:00Z').toISOString().slice(0,10) !== value.date)
      throw Error('请填写有效的查询日期。');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value.departureTime)) throw Error('请填写有效的出发时间。');
    return { version: 1, originStation: value.originStation.normalize('NFKC').trim(), date: value.date, departureTime: value.departureTime };
  }
  function defaultSettingsFor(data) {
    return validateSettings({ version: 1, originStation: data.reference.originStation, date: data.reference.date, departureTime: data.reference.departureTime });
  }
  function readSettings(storage, key, defaults = DEFAULT_SETTINGS) {
    let raw = null;
    try {
      raw = storage.getItem(key);
      return { settings: raw ? validateSettings(JSON.parse(raw)) : { ...defaults }, problem: null, raw };
    } catch (_) { return { settings: { ...defaults }, problem: raw ? 'invalid' : 'unavailable', raw }; }
  }
  function writeSettings(storage, key, settings, recoveryRaw) {
    try {
      const valid = validateSettings(settings);
      if (recoveryRaw && storage.getItem(key + '.recovery') === null) storage.setItem(key + '.recovery', recoveryRaw);
      storage.setItem(key, JSON.stringify(valid)); return true;
    } catch (_) { return false; }
  }
  function resolveRoute(data, query) {
    const route = data.routes.find(item =>
      normalizeStation(item.origin) === normalizeStation(query.originStation) &&
      normalizeStation(item.destination) === normalizeStation(query.destinationStation) &&
      item.date === query.date && item.departureTime === query.departureTime);
    if (!route) return { status: 'unknown', reason: data.isDemo ? '当前条件没有虚构通勤样本。' : '当前起点、日期、时间或目的站没有已核查路线；请手动复核。' };
    if (route.status !== 'estimated' && !(data.isDemo && route.status === 'simulated')) return { status: 'unknown', reason: '路线状态与数据模式不一致' };
    return { ...route };
  }
  // Provider seam for future automatic lookup. The current provider only reads this verified snapshot.
  function createManualProvider(data) { return { lookup: async query => resolveRoute(data, query) }; }
  async function queryRoute(query, provider) {
    if (!provider || typeof provider.lookup !== 'function') return { status: 'unknown', reason: '未配置路线查询服务' };
    return provider.lookup(query);
  }
  function infoFor(data, job, settings) {
    const record = data.records.find(item => item.jobId === job.id);
    if (!record) return { record: null, route: { status: 'unknown', reason: 'Unknown：无工作条件资料' }, totalMinutes: null };
    const route = record.destination ? resolveRoute(data, { ...settings, destinationStation: record.destination }) : { status: 'unknown', reason: 'Unknown：招聘未披露实际办公站点' };
    const knownRoute = route.status === 'estimated' || (data.isDemo === true && route.status === 'simulated');
    return { record, route, knownRoute, totalMinutes: knownRoute && Number.isFinite(record.walkMinutes) ? route.stationMinutes + record.walkMinutes : null };
  }
  function minutesFor(info, basis) {
    if (basis === 'office') return info.totalMinutes;
    return info.knownRoute ? info.route.stationMinutes : null;
  }
  const unknownRemote = record => !record || record.remoteType === 'unknown' || record.remoteType === 'conflict';
  function filterJobs(jobs, data, settings, options) {
    return jobs.filter(job => {
      const info = infoFor(data, job, settings);
      const minutes = minutesFor(info, options.basis);
      const remoteUnknown = unknownRemote(info.record);
      let timeOK = true, remoteOK = true;
      if (options.maxMinutes === 'unknown') timeOK = minutes === null;
      else if (options.maxMinutes !== 'all') timeOK = minutes === null ? options.keepUnknown : minutes <= Number(options.maxMinutes);
      if (options.remote === 'unknown') remoteOK = remoteUnknown;
      else if (options.remote !== 'all') {
        if (remoteUnknown) remoteOK = options.keepUnknown;
        else if (options.remote === 'allowed') remoteOK = ['allowed','hybrid'].includes(info.record.remoteType);
        else remoteOK = info.record.remoteType === options.remote;
      }
      return timeOK && remoteOK;
    });
  }
  function sortJobs(jobs, data, settings, options) {
    if (options.sort === 'original') return jobs.slice();
    const ranks = { hybrid: 0, allowed: 0, negotiable: 1, onsite: 2, unknown: 3, conflict: 3 };
    return jobs.map((job, index) => ({ job, index, info: infoFor(data, job, settings) })).sort((a,b) => {
      if (options.sort === 'remote') return (ranks[a.info.record?.remoteType] ?? 3) - (ranks[b.info.record?.remoteType] ?? 3) || a.index-b.index;
      const x = minutesFor(a.info, options.basis), y = minutesFor(b.info, options.basis);
      if (x === null || y === null) return x === y ? a.index-b.index : x === null ? 1 : -1;
      return (options.sort === 'commute-desc' ? y-x : x-y) || a.index-b.index;
    }).map(item => item.job);
  }
  function routeLink(settings, destination) {
    if (!destination) return null;
    const [year, month, day] = settings.date.split('-');
    const [hour, minute] = settings.departureTime.split(':');
    const params = { from: normalizeStation(settings.originStation), to: normalizeStation(destination), y: year, m: month, d: day,
      hh: hour, m1: minute[0], m2: minute[1], type: '1', ticket: 'ic', expkind: '1', ws: '3', s: '0',
      al: '0', shin: '0', ex: '0', hb: '0', lb: '1', sr: '0' };
    return 'https://transit.yahoo.co.jp/search/result?' + Object.entries(params).map(([key,value]) => key + '=' + encodeURIComponent(value)).join('&');
  }
  return Object.freeze({ DEFAULT_SETTINGS, defaultSettingsFor, normalizeStation, validateSettings, readSettings, writeSettings, resolveRoute, createManualProvider, queryRoute, infoFor, minutesFor, filterJobs, sortJobs, routeLink });
});
