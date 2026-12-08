(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.CareerLabWorkflowModel=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const STATUSES=Object.freeze({not_recorded:'未登记',pending:'待投递',applied:'已投递',interview:'面试中',awaiting_response:'等待反馈',received_response:'已收到反馈',closed:'已结束'});
const RESUME_TYPES=Object.freeze({'creative-brand':'Creative & Brand','technology-global':'Technology & Global',custom:'Custom'});
function validDate(s){if(s===null)return true;if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;}
function applicationRecord(record={}){return {status:'not_recorded',applicationDate:null,resumeType:null,resumeVersion:null,interviewDate:null,recruitmentFeedback:null,note:null,updatedAt:null,...record};}
function applyApplicationUpdate(previous,u){
 if(!u||!Object.hasOwn(STATUSES,u.status)||!validTime(u.updatedAt))throw Error('投递状态或时间无效');
 const entry=applicationRecord(previous);entry.status=u.status;entry.updatedAt=u.updatedAt;
 for(const field of ['applicationDate','interviewDate'])if(Object.hasOwn(u,field)){if(!validDate(u[field]))throw Error('日期无效');entry[field]=u[field];}
 if(Object.hasOwn(u,'resumeType')){if(u.resumeType!==null&&!Object.hasOwn(RESUME_TYPES,u.resumeType))throw Error('简历版本无效');entry.resumeType=u.resumeType;}
 for(const [field,max]of [['resumeVersion',120],['recruitmentFeedback',3000],['note',1500]])if(Object.hasOwn(u,field)){const v=u[field];if(v!==null&&(typeof v!=='string'||v.length>max))throw Error('记录文字格式或长度无效');entry[field]=typeof v==='string'?(v.trim()||null):null;}
 return entry;
}
const validId=id=>typeof id==='string'&&id.length<700&&id.length>0&&!['__proto__','constructor','prototype'].includes(id);
const validTime=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
function canonicalUrl(address){
 let u=new URL(address);if(u.hostname==='l.meta.ai'&&u.searchParams.get('u'))u=new URL(u.searchParams.get('u'));
 if(u.protocol!=='https:'||u.username||u.password||/^(localhost|127\.|10\.|192\.168\.|\[|169\.254\.)/i.test(u.hostname))throw Error('需要真实的HTTPS招聘链接');
 u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_/i.test(k)||['sid','ref','source','xsec_token','xsec_source'].includes(k))u.searchParams.delete(k);
 u.searchParams.sort();return u.href;
}
function stableId(address){const u=new URL(canonicalUrl(address));let m;
 if(u.hostname==='doda.jp'&&(m=u.pathname.match(/j_jid__(\d+)/)))return 'doda:'+m[1];
 if(u.hostname==='jp.indeed.com'&&u.searchParams.has('jk'))return 'indeed:'+u.searchParams.get('jk');
 if(u.hostname==='www.green-japan.com'&&(m=u.pathname.match(/company\/(\d+)\/job\/(\d+)/)))return 'green:'+m[1]+':'+m[2];
 if(u.hostname==='en-gage.net'&&(m=u.pathname.match(/desc\/(\d+)/)))return 'engage:'+m[1];
 return 'url:'+u.href;
}
function mergeFeedback(a,b){
 const responses={},latest=new Map(),events=new Map();
 for(const state of [a,b]){
  for(const [id,e] of Object.entries(state?.clocks||{}))if(validId(id)&&(e?.type===null||['want','curious','hesitant','no'].includes(e?.type))&&validTime(e.updatedAt)){
   const old=latest.get(id);if(!old||Date.parse(e.updatedAt)>=Date.parse(old.at))latest.set(id,{to:e.type,at:e.updatedAt});
  }
  for(const [id,e] of Object.entries(state?.responses||{}))if(validId(id)&&['want','curious','hesitant','no'].includes(e?.type)&&validTime(e.updatedAt)){
   const old=latest.get(id);if(!old||Date.parse(e.updatedAt)>Date.parse(old.at))latest.set(id,{to:e.type,at:e.updatedAt});
  }
  for(const e of state?.events||[])if(validId(e?.jobId)&&validTime(e.at)&&(e.to===null||['want','curious','hesitant','no'].includes(e.to))){
   const old=latest.get(e.jobId);if(!old||Date.parse(e.at)>=Date.parse(old.at))latest.set(e.jobId,{to:e.to,at:e.at});
   events.set(JSON.stringify([e.jobId,e.at,e.from,e.to]),{jobId:e.jobId,at:e.at,from:e.from,to:e.to});
  }
 }
 for(const [id,e] of latest)if(e.to!==null)responses[id]={type:e.to,updatedAt:e.at};
 return {version:1,responses,clocks:Object.fromEntries([...latest].map(([id,e])=>[id,{type:e.to,updatedAt:e.at}])),events:[...events.values()].sort((x,y)=>Date.parse(x.at)-Date.parse(y.at)).slice(-500)};
}
function classify(job){const s=[job.title,job.company,job.workContent].join(' ');let industry='未分类',role='综合／待确认';
 for(const [re,label] of [[/化粧|化妆|美容|コスメ|健康/,'美妆／健康消费品'],[/食品|甜点|スイーツ|菓子/,'食品／生活消费品'],[/建築|建筑|住宅|工業|工业/,'住宅／工业产品'],[/动物|動物|獣医|ペット/,'动物健康'],[/渔具|釣|户外/,'户外／运动'],[/AI|相机|内容|メディア|テレビ/,'数字／内容与技术']])if(re.test(s)){industry=label;break;}
 for(const [re,label] of [[/客户成功|导入|实施|支持/,'客户／项目支持'],[/编辑|本地化|运营|内容统筹/,'内容／本地化'],[/生产管理|商品企划|商品企画|开发/,'商品企划／生产协作'],[/设计|デザイ|视觉|制作|アートディレク/,'设计／创意制作']])if(re.test(s)){role=label;break;}
 const themes=['个人贡献与共同决策边界','申请动机与可迁移证据','协作反馈、工时与成长条件'];
 if(role==='设计／创意制作')themes.push('从需求、方案到交付的作品案例');
 if(role==='商品企划／生产协作')themes.push('需求取舍、供应商与落地过程');
 if(role==='内容／本地化')themes.push('受众理解、语言及内容协作边界');
 if(role==='客户／项目支持')themes.push('问题排查、沟通与工具能力边界');
 return {industry:job.industry||industry,function:job.function||role,interviewThemes:job.interviewThemes?.length?job.interviewThemes:themes,classificationStatus:'AI整理标签／准备主题，待本人核对；不是企业事实或已安排面试'};
}
function weekStart(date){const d=new Date(String(date).slice(0,10)+'T00:00:00Z');if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==String(date).slice(0,10))throw Error('日期无效');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);}
function weekly(jobs,feedback,applications,date){
 const rows=jobs.map(job=>({...job,...classify(job),interest:feedback?.responses?.[job.id]?.type||'unreviewed',application:applicationRecord(applications?.[job.id])}));
 const order={want:0,hesitant:1,curious:2,unreviewed:3,no:4};rows.sort((a,b)=>order[a.interest]-order[b.interest]||a.company.localeCompare(b.company));
 const groups=key=>Object.fromEntries([...new Set(rows.filter(j=>j.interest!=='no').flatMap(j=>Array.isArray(j[key])?j[key]:[j[key]]))].map(k=>[k,rows.filter(j=>j.interest!=='no'&&(Array.isArray(j[key])?j[key].includes(k):j[key]===k)).map(j=>j.id)]));
 const start=weekStart(date),end=new Date(start+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+7);
 return {week:start,scope:'截至本周的当前岗位清单；不是本周真实投递数量。×另列，其他岗位不因资格差距被排除。',rows,byIndustry:groups('industry'),byFunction:groups('function'),byInterviewTheme:groups('interviewThemes'),feedbackChanges:(feedback?.events||[]).filter(e=>new Date(e.at).toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'})>=start&&new Date(e.at).toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'})<end.toISOString().slice(0,10))};
}
return Object.freeze({STATUSES,RESUME_TYPES,validDate,applicationRecord,applyApplicationUpdate,validId,validTime,canonicalUrl,stableId,mergeFeedback,classify,weekStart,weekly});
});

(function(){
'use strict';if(typeof window==='undefined'||!window.document||!window.CareerLabBridge)return;
const B=window.CareerLabBridge,M=window.CareerLabWorkflowModel,ctx=window.CAREER_LAB_CONTEXT,isDemo=ctx.mode==='demo';
const test=new URLSearchParams(location.search).get('test')==='1';
const key=B.keys.feedbackKey+'.workflow';let store;try{store=localStorage}catch(_){store=null}
let apps={},applicationFilter='all',tail=Promise.resolve(),loaded=false;
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const panel=node('details','workflow-panel');panel.id='workflow-panel';panel.append(node('summary','','求职进度与每周整理'+(isDemo?' · 演示':'')));
const content=node('div','workflow-content'),status=node('p','workflow-status','正在读取保存状态…');status.id='workflow-save-status';status.setAttribute('role','status');
const line=node('div','workflow-actions');const label=node('label','','投递状态 '),sel=node('select');sel.id='application-filter';sel.setAttribute('aria-label','按投递状态筛选');
for(const [value,text] of Object.entries({all:'全部状态',...M.STATUSES})){const o=node('option','',text);o.value=value;sel.append(o)}label.append(sel);line.append(label);
const refresh=node('button','text-button','刷新岗位与进度 ↻');refresh.type='button';refresh.id='refresh-workflow';
const week=node('button','text-button','整理本周岗位 ↓');week.type='button';week.id='weekly-review';line.append(refresh,week);
const summary=node('div','weekly-summary');summary.id='weekly-summary';const source=node('p','source-note');source.id='import-source-status';
content.append(status,line,source,summary);panel.append(content);document.querySelector('.browse-tools').before(panel);
function show(message,bad=false){status.textContent=message;status.dataset.problem=bad?'yes':'no';}
function localSave(){try{store.setItem(key,JSON.stringify({version:1,applications:apps}));return true}catch(_){return false}}
function setApps(value){apps=Object.fromEntries(Object.entries(value||{}).map(([id,a])=>[id,M.applicationRecord(a)]));localSave();}
function renderSummary(){const report=M.weekly(B.data().jobs,B.feedback(),apps,new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'}));
 summary.replaceChildren();const counts={};for(const a of Object.values(apps))counts[a.status]=(counts[a.status]||0)+1;
 summary.append(node('p','','当前进度：'+Object.entries(M.STATUSES).filter(([k])=>k!=='not_recorded').map(([k,v])=>v+' '+(counts[k]||0)).join(' · ')));
 summary.append(node('p','source-note','意向和投递是两种记录；💗、👀、⚡ 不会自动变成“已投递”。行业与共通面试主题是整理建议，待本人核对。'));
}
async function api(action,payload){const response=await fetch('/api/workflow'+(test?'?test=1':''),{method:action?'POST':'GET',headers:action?{'Content-Type':'application/json','X-Career-Lab-Request':'workflow-v1'}:{},body:action?JSON.stringify({action,...payload}):undefined});const json=await response.json();if(!response.ok){const e=Error(json.error||'本机保存失败');e.status=response.status;throw e}return json;}
function enqueue(fn){const run=tail.then(fn);tail=run.catch(()=>{});return run;}
async function refreshData(){if(isDemo){show('演示进度只保存在当前浏览器，与私人数据隔离。');loaded=true;renderSummary();B.render();return;}
 try{const out=await enqueue(()=>api('feedback',{feedback:B.feedback()}));B.adoptFeedback(M.mergeFeedback(B.feedback(),out.feedback));setApps(out.applications);B.adoptJobs(out.dataset,out.worklife);loaded=true;source.textContent=out.sourceStatus||'尚无自动导入记录。';show((out.exportWarning||'四图标与投递进度已同步到本机。')+(test?'（隔离测试）':''));renderSummary();B.render();}
 catch(e){loaded=true;show('本机同步未完成：'+e.message+'。浏览器原反馈仍保留，可重试或备份。',true);B.render();}}
function persistFeedback(){renderSummary();if(isDemo)return;
 enqueue(async()=>{const out=await api('feedback',{feedback:B.feedback()});const before=JSON.stringify(B.feedback().responses);B.adoptFeedback(M.mergeFeedback(B.feedback(),out.feedback));show(out.exportWarning||'反馈已保存在浏览器，并同步到本机。');renderSummary();if(before!==JSON.stringify(B.feedback().responses))B.render();}).catch(e=>show('反馈已留在浏览器；本机同步待重试：'+e.message,true));}
function cardFor(job){const details=node('details','application-details');const current=M.applicationRecord(apps[job.id]);
 details.append(node('summary','','投递进度 · '+M.STATUSES[current.status]+(current.resumeType?' · '+M.RESUME_TYPES[current.resumeType]:'')));const form=node('form','application-form');form.setAttribute('aria-label',job.company+' 投递进度');
 const statusLabel=node('label','','状态'),select=node('select');select.name='status';for(const [v,t]of Object.entries(M.STATUSES)){const o=node('option','',t);o.value=v;select.append(o)}select.value=current.status;statusLabel.append(select);
 const dateLabel=node('label','','投递日期（未知可留空）'),date=node('input');date.type='date';date.name='applicationDate';date.value=current.applicationDate||'';dateLabel.append(date);
 const resumeLabel=node('label','','实际使用的简历'),resume=node('select');resume.name='resumeType';
 for(const [value,text]of [["",'未登记'],...Object.entries(M.RESUME_TYPES)]){const o=node('option','',text);o.value=value;resume.append(o)}resume.value=current.resumeType||'';resumeLabel.append(resume);
 const versionLabel=node('label','','用稿版本日期／调整稿名称（可留空）'),version=node('input');version.name='resumeVersion';version.maxLength=120;version.value=current.resumeVersion||'';version.placeholder='例如：归档日期或岗位专用稿名';versionLabel.append(version);
 const interviewLabel=node('label','','面试日期（未知可留空）'),interview=node('input');interview.type='date';interview.name='interviewDate';interview.value=current.interviewDate||'';interviewLabel.append(interview);
 const feedbackLabel=node('label','application-wide','招聘方反馈（未收到可留空）'),feedback=node('textarea');feedback.name='recruitmentFeedback';feedback.rows=3;feedback.maxLength=3000;feedback.value=current.recruitmentFeedback||'';feedbackLabel.append(feedback);
 const noteLabel=node('label','application-wide','下一步／个人备注'),note=node('textarea');note.name='note';note.rows=3;note.maxLength=1500;note.value=current.note||'';noteLabel.append(note);
 const hint=node('p','source-note application-wide',isDemo?'仅填写虚构体验记录，保存在当前Demo浏览器；不填写个人资料。':'推荐底稿与实际用稿分开；按实际情况登记，未知可留空，不会自动投递。'+(job.resumeRecommendation?.version?' 当前正式资料归档版本：'+job.resumeRecommendation.version+'。':''));
 const save=node('button','save-settings','保存进度');save.type='submit';const msg=node('p','source-note');msg.setAttribute('role','status');form.append(statusLabel,dateLabel,resumeLabel,versionLabel,interviewLabel,feedbackLabel,noteLabel,hint,save,msg);details.append(form);
 form.addEventListener('submit',async e=>{e.preventDefault();save.disabled=true;const update={status:select.value,applicationDate:date.value||null,resumeType:resume.value||null,resumeVersion:version.value.trim()||null,interviewDate:interview.value||null,recruitmentFeedback:feedback.value.trim()||null,note:note.value.trim()||null,updatedAt:new Date().toISOString()};
  try{let actual;
   if(isDemo){actual=M.applyApplicationUpdate(apps[job.id],update);apps[job.id]=actual;if(!localSave())throw Error('浏览器未能保存，暂存于本页');show('虚构演示进度已保存在本浏览器。');}
   else{const out=await enqueue(()=>api('application',{jobId:job.id,update,expectedUpdatedAt:current.updatedAt||null}));setApps(out.applications);actual=apps[job.id];show(out.exportWarning||'投递进度、用稿与面试记录已保存到本机。');}
   details.querySelector('summary').textContent='投递进度 · '+M.STATUSES[actual.status]+(actual.resumeType?' · '+M.RESUME_TYPES[actual.resumeType]:'');Object.assign(current,actual);renderSummary();msg.textContent='已保存。记录状态不会向招聘方发送内容。';
  }catch(error){msg.textContent=error.status===409?'另一标签页已修改此记录；本次内容未覆盖。请刷新进度后核对。':error.message;show('进度未完成持久保存，请保留输入后重试。',true);}finally{save.disabled=false;}});
 return details;
}
window.CareerLabWorkflow={cardFor,applications:()=>JSON.parse(JSON.stringify(apps)),filter:job=>applicationFilter==='all'||(apps[job.id]?.status||'not_recorded')===applicationFilter};
sel.addEventListener('change',()=>{applicationFilter=sel.value;if(applicationFilter!=='all')B.showRecordedJobs();else B.render()});refresh.addEventListener('click',refreshData);
week.addEventListener('click',async()=>{try{const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'});const out=isDemo?{report:M.weekly(B.data().jobs,B.feedback(),apps,date)}:await enqueue(()=>api('weekly',{date}));
 const text=out.markdown||JSON.stringify(out.report,null,2),blob=new Blob([text],{type:isDemo?'application/json':'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(isDemo?'DEMO-':'CareerLab-')+'weekly-'+M.weekStart(date)+(isDemo?'.json':'.md');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);show(isDemo?'演示整理已下载，仅虚构数据。':'本周整理已保存到项目文件夹，并生成下载。');}catch(e){show('每周整理未完成：'+e.message,true)}});
document.addEventListener('career-lab-feedback',persistFeedback);
document.addEventListener('career-lab-demo-reset',()=>{apps={};localSave();renderSummary();B.render()});
window.addEventListener('storage',e=>{if(e.key===key){try{apps=JSON.parse(e.newValue||'{}').applications||{};renderSummary();B.render()}catch(_){show('另一标签页的进度未能读取，保留本页内容。',true)}}});
try{const saved=JSON.parse(store?.getItem(key)||'null');if(saved?.version===1)apps=Object.fromEntries(Object.entries(saved.applications||{}).filter(([id,a])=>M.validId(id)&&M.STATUSES[a?.status]));}catch(_){show('浏览器进度未能读取；将尝试读取本机记录。',true)}
B.render();refreshData();if(!isDemo){setInterval(()=>{if(!document.hidden&&!document.querySelector('.application-details[open]'))refreshData()},60000);}
})();
