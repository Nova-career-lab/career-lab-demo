(function(root,factory){var m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.CareerDiscovery=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION=1;
const o=(id,label,paths=[],pref=null,env=null)=>({id,label,paths,pref,env});
const QUESTIONS=[
{id:'activity',kicker:'兴趣 / INTEREST',title:'不看职位名称，你更想做什么？',note:'先选会让你好奇的事，不必证明自己已经擅长。',options:[
o('make','亲手做出好看的东西',['visual','content'],'亲自创作'),
o('ideas','提出想法，决定怎么表达',['strategy','marketing'],'参与创意决策'),
o('solve','试工具、找问题、想办法',['innovation','tech'],'动手解决问题'),
o('help','听人说话，帮人理清问题',['people','community'],'与人交流'),
o('connect','把不同的人和想法连接起来',['global','producer'],'跨专业协作'),
o('understand','研究一个问题为什么会发生',['research','product'],'理解问题')]},
{id:'curiosity',kicker:'好奇心 / CURIOSITY',title:'最近，哪些话题会让你多看一眼？',note:'这是想接近的领域，不是行业经验清单。',options:[
o('brands','品牌、影像、文化与生活方式',['visual','strategy','content']),
o('tools','AI、新工具和科技产品',['innovation','tech','product']),
o('business','商品、消费体验和商业模式',['marketing','commerce']),
o('people','人的选择、关系与社区',['research','people','community']),
o('world','语言、文化与国际交流',['global','content']),
o('impact','可持续生活与社会议题',['community','research'])]},
{id:'style',kicker:'工作方式 / WORK STYLE',title:'怎样的工作节奏，让你更舒展？',note:'可以同时需要独处和合作，选择不必完全一致。',options:[
o('autonomy','有目标，也有自己决定方法的空间',[],'自主安排方法','信任与自主'),
o('debate','和不同专业的人讨论、碰撞',['strategy','producer'],'交流与讨论','跨专业讨论'),
o('focus','留出安静、深入做事的时间',[],'专注做事','少打断的工作时间'),
o('variety','内容有变化，能接触新问题',['innovation'],'变化与探索','有尝试空间'),
o('clarity','方向、分工和期待说清楚',[],'清楚的协作边界','明确的分工与期待'),
o('hands','想法之后，还能亲手参与制作',['visual','content'],'想法与制作相连')]},
{id:'achievement',kicker:'成就感 / FULFILMENT',title:'哪一种“做成了”，会让你开心？',note:'这里没有更高级的成就感。',options:[
o('visible','一个作品或项目真的落地了',['visual','producer'],'看得见的成果'),
o('used','做的东西被别人用上了',['product','tech'],'作品被实际使用'),
o('helped','有人因为我的帮助少走了弯路',['people','community'],'帮助他人'),
o('clear','把复杂的事情讲清楚了',['content','global'],'清楚表达'),
o('learned','学会新方法，解开原来不会的问题',['innovation','research'],'持续学习'),
o('direction','提出的想法影响了接下来的方向',['strategy','marketing'],'影响创意方向')]},
{id:'environment',kicker:'团队环境 / ENVIRONMENT',title:'你希望身边有怎样的团队？',note:'团队规模或外企身份，本身不能证明文化好。',options:[
o('voice','可以认真讨论不同意见',[],null,'观点能被听见'),
o('feedback','有人给出专业反馈和指导',[],null,'专业反馈与指导'),
o('trust','彼此信任，有自己的决定空间',[],null,'信任与自主'),
o('balance','时间有边界，下班还有生活',[],null,'可持续的工作节奏'),
o('different','背景不同，能互相学到东西',[],null,'多元背景的协作'),
o('grow','给新人试错和成长的空间',[],null,'允许试错与成长')]},
{id:'less',kicker:'精力 / ENERGY',title:'哪些事，你希望少一点？',note:'用来提醒自己问清工作条件，不会据此删除任何职业方向。',options:[
o('repeat','长期重复，做完也没有新收获',[],'希望有变化与学习'),
o('watch','每一步都要被检查或批准',[],'需要一定自主权'),
o('alone','一个人扛下所有专业和责任',[],'需要专业协作'),
o('mute','有想法，但一直没有表达机会',[],'希望参与讨论'),
o('always','下班后也随时需要响应',[],'希望保留生活边界'),
o('unclear','目标和职责一直说不清',[],'希望期待更清楚')]},
{id:'future',kicker:'可能性 / POSSIBILITY',title:'想象一个普通工作日，你想多一点什么？',note:'选现在想接近的状态。以后改变主意也没关系。',options:[
o('create','大半天在创作，偶尔和团队讨论',['visual','content'],'创作与讨论'),
o('shape','参与决定方向，再和专业伙伴一起做',['strategy','producer'],'方向判断与协作'),
o('explore','接触新工具，让想法变成小实验',['innovation','product'],'持续尝试新方法'),
o('people','和人交流、协作，让问题得到解决',['people','global','community'],'与人一起解决问题'),
o('business','理解产品和市场，试着推动新的可能',['marketing','commerce'],'连接产品与市场'),
o('investigate','深入一个问题，找到有用的解释',['research','tech'],'深入理解与分析')]}
].map(q=>Object.freeze({...q,options:Object.freeze([...q.options,o('unsure','还没想好')])}));
const DIRECTIONS=[
{id:'visual',title:'视觉与品牌创作',roles:'品牌设计 / 包装设计 / 视觉内容'},
{id:'strategy',title:'创意与品牌方向',roles:'Creative Strategist / Art Direction / 品牌体验'},
{id:'content',title:'内容与表达',roles:'品牌内容 / 编辑策划 / 内容创作'},
{id:'innovation',title:'新工具与创新实践',roles:'AI 应用运营 / AI Enablement / 创新项目'},
{id:'people',title:'客户与解决问题',roles:'Customer Success / 客户教育 / 实施支持'},
{id:'producer',title:'创意制作与协作',roles:'Creative Producer / 制作统筹 / 创意项目'},
{id:'global',title:'跨文化连接',roles:'本地化 / 国际品牌项目 / 合作营销'},
{id:'research',title:'洞察与探索',roles:'User Insights / 市场研究 / 用户研究'},
{id:'marketing',title:'产品与市场表达',roles:'Product Marketing / 品牌营销 / 市场企划'},
{id:'commerce',title:'商品与商业体验',roles:'D2C 运营 / 商品企划 / 电商内容'},
{id:'community',title:'社区与参与',roles:'Community Management / 社群内容 / 社会项目'},
{id:'product',title:'产品与使用体验',roles:'Associate Product Manager / 产品运营'},
{id:'tech',title:'技术应用与支持',roles:'技术支持 / 产品实施 / 技术内容'}
];
const empty=()=>({version:VERSION,step:0,stage:'intro',answers:{}});
function sanitize(value){
 if(!value||value.version!==VERSION||typeof value.answers!=='object'||!value.answers||Array.isArray(value.answers))throw Error('Unsupported discovery state');
 const state=empty();state.step=Number.isInteger(value.step)?Math.max(0,Math.min(QUESTIONS.length-1,value.step)):0;
 state.stage=['intro','questions','result'].includes(value.stage)?value.stage:'intro';
 for(const q of QUESTIONS){const list=Array.isArray(value.answers[q.id])?value.answers[q.id]:[];const ids=[...new Set(list.filter(id=>q.options.some(o=>o.id===id)))];state.answers[q.id]=ids.includes('unsure')?['unsure']:ids;}
 return state;
}
function toggle(value,questionId,optionId,checked){
 const next=sanitize(value),q=QUESTIONS.find(q=>q.id===questionId);if(!q||!q.options.some(o=>o.id===optionId))return next;
 let ids=next.answers[questionId]||[];if(checked)ids=optionId==='unsure'?['unsure']:[...ids.filter(id=>id!=='unsure'&&id!==optionId),optionId];else ids=ids.filter(id=>id!==optionId);
 next.answers[questionId]=ids;return next;
}
function result(value){
 const state=sanitize(value),selected=QUESTIONS.flatMap(q=>q.options.filter(o=>(state.answers[q.id]||[]).includes(o.id)&&o.id!=='unsure').map(o=>({...o,question:q.id})));
 const scores=new Map(),reasons=new Map();
 for(const item of selected)for(const id of item.paths){scores.set(id,(scores.get(id)||0)+(item.question==='activity'||item.question==='future'?3:1));if(!reasons.has(id))reasons.set(id,[]);reasons.get(id).push(item.label);}
 const unique=xs=>[...new Set(xs.filter(Boolean))];const ranked=DIRECTIONS.map((d,i)=>({...d,order:i,weight:scores.get(d.id)||0})).filter(d=>d.weight>0).sort((a,b)=>b.weight-a.weight||a.order-b.order);
 const directions=(ranked.length?ranked.slice(0,3):[DIRECTIONS[0],DIRECTIONS[4],DIRECTIONS[3]]).map(d=>({id:d.id,title:d.title,roles:d.roles,basis:unique(reasons.get(d.id)||[]).slice(0,2)}));
 return {preferences:unique(selected.map(o=>o.pref)).slice(0,4),environment:unique(selected.filter(o=>o.question==='environment').map(o=>o.env).concat(selected.map(o=>o.env))).slice(0,3),directions,answered:QUESTIONS.filter(q=>(state.answers[q.id]||[]).some(id=>id!=='unsure')).length,hasDirectionBasis:ranked.length>0,scope:'这里只整理当下选择，不判断能力、资格或最适合的职业。'};
}
function storageKey({mode='demo',publicDemo=false,path='/',test=false}={}){
 if(!['demo','private'].includes(mode))throw Error('Unknown mode');let scope=String(path).split(/[?#]/)[0].replace(/\/+/g,'/');if(!scope.startsWith('/'))scope='/'+scope;if(!scope.endsWith('/'))scope+='/';
 return 'career-lab.discovery.v1.'+(mode==='private'?'private':publicDemo?'public.'+encodeURIComponent(scope):'demo')+(test?'.test':'');
}
return Object.freeze({VERSION,QUESTIONS,DIRECTIONS,empty,sanitize,toggle,result,storageKey});
});
