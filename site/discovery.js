(function(){
'use strict';
const D=window.CareerDiscovery,ctx=window.CAREER_LAB_CONTEXT,root=document.getElementById('career-discovery'),jobs=document.getElementById('job-browser');
if(!D||!ctx||!root||!jobs)return;
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=D.storageKey({mode:ctx.mode,publicDemo:!!ctx.publicDemo,path:new URL('.',location.href).pathname,test:new URLSearchParams(location.search).get('test')==='1'});
let storage,state=D.empty(),saveProblem=false,initialRaw=null;
try{storage=localStorage;const raw=storage.getItem(key);if(raw){try{state=D.sanitize(JSON.parse(raw));}catch(_){initialRaw=raw;saveProblem=true;}}}catch(_){saveProblem=true;}
function save(){try{if(!storage)throw Error();if(initialRaw){storage.setItem(key+'.recovery',initialRaw);initialRaw=null;}storage.setItem(key,JSON.stringify(state));saveProblem=false;}catch(_){saveProblem=true;}updateSaveNotice();}
function updateSaveNotice(){const el=$('discovery-save-note');if(el)el.textContent=saveProblem?'当前无法持久保存，刷新可能丢失；可以先保存 Career Card 图片。':'选择只保存在当前浏览器，不会上传。';}
function focusTitle(){const title=$('discovery-focus');if(title)title.focus({preventScroll:true});root.scrollIntoView({behavior:'instant',block:'start'});}
function list(items,fallback,cls=''){return '<ul class="'+cls+'">'+(items.length?items:[fallback]).map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>';}
function render(){
 const r=D.result(state);
 if(state.stage==='intro'){
  root.innerHTML='<div class="discovery-intro"><div><p class="eyebrow">CAREER DISCOVERY / 01</p><h1 id="discovery-focus" tabindex="-1">先不看简历，<br>聊聊你想怎么工作。</h1><p class="discovery-lead">从好奇的事、舒服的节奏，<br>到想一起共事的人。</p><button type="button" class="demo-primary" data-discovery-action="start">'+(Object.values(state.answers).some(x=>x.length)?'继续这次探索 ↗':'开始 7 个小问题 ↗')+'</button></div><aside><p class="discovery-side-title">没有标准答案。</p><p>可以多选，也可以先跳过。<br>完成后，留下一张属于此刻的 Career Card。</p><p>它不是科学性格测评，也不判断职业资格。<br>结果只是几个值得继续了解的方向。</p></aside></div><p id="discovery-save-note" class="discovery-small" role="status"></p><p class="discovery-small">无需姓名、简历或登录。岗位浏览区仍是独立的 Nova 虚构演示。</p>';
 }else if(state.stage==='questions'){
  const q=D.QUESTIONS[state.step],ids=state.answers[q.id]||[];
  root.innerHTML='<div class="discovery-question-top"><p class="eyebrow">'+esc(q.kicker)+'</p><span class="discovery-step">'+String(state.step+1).padStart(2,'0')+' / 07</span></div><progress class="discovery-progress" value="'+(state.step+1)+'" max="7" aria-label="问题进度"></progress><fieldset class="discovery-question"><legend id="discovery-focus" tabindex="-1">'+esc(q.title)+'</legend><p class="discovery-question-note">'+esc(q.note)+'</p><p class="discovery-selection-hint">可多选 · 再点一次可以取消</p><div class="discovery-options">'+q.options.map(o=>'<label class="discovery-option'+(ids.includes(o.id)?' selected':'')+'"><input type="checkbox" name="'+q.id+'" value="'+o.id+'"'+(ids.includes(o.id)?' checked':'')+'><span>'+esc(o.label)+'</span></label>').join('')+'</div></fieldset><div class="discovery-question-actions"><button type="button" class="text-button" data-discovery-action="back">'+(state.step?'← 上一题':'← 回到介绍')+'</button><button type="button" class="text-button" data-discovery-action="skip">这题先留空</button><button type="button" class="demo-primary" data-discovery-action="next">'+(state.step===6?'生成 Career Card ↗':'下一题 →')+'</button></div><p id="discovery-save-note" class="discovery-small" role="status"></p>';
 }else{
  root.innerHTML='<div class="discovery-result-heading"><div><p class="eyebrow">A NOTE TO MY FUTURE SELF</p><h1 id="discovery-focus" tabindex="-1">原来，我想要的<br>不只是一个职位。</h1></div><p>基于 '+r.answered+' 道已作答问题。<br>可以修改，也可以继续保持好奇。</p></div><article id="career-card" class="career-card" aria-label="Career Card 职业可能性卡片"><header><span>NOVA CAREER LAB</span><span>CAREER CARD / 01</span></header><h2>此刻，我想<br>这样工作。</h2><section class="career-card-preferences"><h3>我在意的工作方式</h3>'+list(r.preferences,'还在寻找自己的工作节奏')+'</section><section class="career-card-directions"><h3>'+(r.hasDirectionBasis?'先去看看这些工作':'还没想好，可以先了解')+'</h3>'+r.directions.map(d=>'<div><h4>'+esc(d.title)+'</h4><p>'+esc(d.roles)+'</p></div>').join('')+'</section><section class="career-card-team"><h3>我想遇到的团队</h3>'+list(r.environment,'团队期待，还想慢慢想')+'</section><footer>当下偏好，不是能力结论或职业边界。<br>本地规则整理 · 非科学人格测评</footer></article><div class="discovery-result-actions"><button type="button" class="demo-primary" data-discovery-action="download">保存 Career Card 图片 ↓</button><button type="button" class="text-button" data-discovery-action="edit">回去改一改</button><button type="button" class="text-button" data-discovery-action="reset">清空本次探索</button></div><p id="discovery-download-status" class="discovery-small" role="status">图片只在本机生成，由你决定是否分享。也可以直接截图。</p><details class="discovery-basis"><summary>这些方向是怎么来的？</summary><p>把所选活动、好奇话题和未来日常对应到几个通用工作方向，取有选择依据的方向展示。工作方式和团队期待直接整理自选项，不用于推断能力。没有建立招聘资格、薪资或录用概率判断。</p>'+r.directions.map(d=>'<p><strong>'+esc(d.title)+'</strong>：'+(d.basis.length?'因为你选择了「'+esc(d.basis.join('」「'))+'」。':'未选择相关活动，仅作为打开话题的例子。')+'</p>').join('')+'<p>这里只列出少量例子，不是完整清单。没有出现的职业仍然值得探索，具体职责与团队环境需要另行了解。</p></details><p id="discovery-save-note" class="discovery-small" role="status"></p><dialog id="discovery-reset-dialog" class="demo-dialog"><h2>清空这次探索？</h2><p>只清除 Career Discovery 的回答。岗位收藏、四图标反馈和求职管理记录都会保留。</p><div class="dialog-actions"><button type="button" class="text-button" data-discovery-action="cancel-reset">先保留</button><button type="button" class="demo-primary" data-discovery-action="confirm-reset">清空探索回答</button></div></dialog>';
 }
 updateSaveNotice();
}
function advance(){if(state.step<6){state.step++;}else state.stage='result';save();render();focusTitle();}
root.addEventListener('change',event=>{
 const input=event.target;if(!input.matches('.discovery-option input'))return;
 state=D.toggle(state,D.QUESTIONS[state.step].id,input.value,input.checked);save();
 for(const element of root.querySelectorAll('.discovery-option input')){element.checked=(state.answers[element.name]||[]).includes(element.value);element.parentElement.classList.toggle('selected',element.checked);}
});
root.addEventListener('click',async event=>{
 const button=event.target.closest('[data-discovery-action]');if(!button)return;
 switch(button.dataset.discoveryAction){
 case 'start':state.stage='questions';save();render();focusTitle();break;
 case 'back':if(state.step)state.step--;else state.stage='intro';save();render();focusTitle();break;
 case 'skip':state.answers[D.QUESTIONS[state.step].id]=[];advance();break;
 case 'next':advance();break;
 case 'edit':state.step=0;state.stage='questions';save();render();focusTitle();break;
 case 'reset':$('discovery-reset-dialog').showModal();break;
 case 'cancel-reset':$('discovery-reset-dialog').close();break;
 case 'confirm-reset':clear();focusTitle();break;
 case 'download':button.disabled=true;try{await download();$('discovery-download-status').textContent='图片已生成；若浏览器没有自动保存，可直接截图。图片不含姓名或岗位记录。';}catch(_){$('discovery-download-status').textContent='图片生成暂未完成，可以直接截图保存这张卡片。';}finally{button.disabled=false;}break;
 }
});
function clear(){state=D.empty();initialRaw=null;try{storage?.removeItem(key);storage?.removeItem(key+'.recovery');saveProblem=false;}catch(_){saveProblem=true;}render();}
document.addEventListener('career-lab-demo-reset',()=>{if(ctx.mode==='demo')clear();});
window.addEventListener('storage',e=>{if(e.key!==key)return;try{state=e.newValue?D.sanitize(JSON.parse(e.newValue)):D.empty();render();}catch(_){saveProblem=true;updateSaveNotice();}});
function showRoute(moveFocus=false){const discovery=location.hash==='#discovery';jobs.hidden=discovery;root.hidden=!discovery;document.querySelectorAll('[data-lab-section]').forEach(a=>{if((a.dataset.labSection==='discovery')===discovery)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});if(discovery&&moveFocus)focusTitle();}
window.addEventListener('hashchange',()=>showRoute(true));render();showRoute();
async function download(){
 await document.fonts.ready;const r=D.result(state),canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440;const c=canvas.getContext('2d');if(!c)throw Error();
 const paper=(ctx.mode==='demo'?'#F8FBFF':'#F7F6F2'),green=(ctx.mode==='demo'?'#3369AD':'#305B50'),ink=(ctx.mode==='demo'?'#20334A':'#252D28'),muted=(ctx.mode==='demo'?'#556B84':'#667369');c.fillStyle=paper;c.fillRect(0,0,1080,1440);
 function text(s,x,y,size=30,color=ink,bold=false){c.fillStyle=color;c.font=(bold?'600 ':'400 ')+size+'px Arial,"Microsoft YaHei",sans-serif';c.textBaseline='top';c.fillText(s,x,y);}
 function wrap(s,x,y,size,width,maxLines=2,color=ink){let line='',lines=[];c.font='400 '+size+'px Arial,"Microsoft YaHei",sans-serif';for(const ch of s){if(c.measureText(line+ch).width>width&&line){lines.push(line);line=ch;}else line+=ch;}if(line)lines.push(line);lines.slice(0,maxLines).forEach((v,i)=>text(v,x,y+i*(size*1.5),size,color));}
 text('NOVA CAREER LAB',72,65,23,green,true);text('CAREER CARD / 01',737,65,20,green);text('此刻，我想',72,157,76,green);text('这样工作。',72,253,90,green);
 text('我在意的工作方式',72,402,23,muted);(r.preferences.length?r.preferences:['还在寻找自己的工作节奏']).forEach((v,i)=>text(v,72+(i%2)*470,452+Math.floor(i/2)*55,33,ink));
 c.fillStyle=(ctx.mode==='demo'?'#D2E1F1':'#CCD3CA');c.fillRect(72,586,936,1);text(r.hasDirectionBasis?'先去看看这些工作':'还没想好，可以先了解',72,618,23,muted);
 r.directions.forEach((d,i)=>{text(d.title,72,672+i*123,35,green);wrap(d.roles,72,724+i*123,24,920,2,muted);});
 c.fillStyle=(ctx.mode==='demo'?'#D2E1F1':'#CCD3CA');c.fillRect(72,1056,936,1);text('我想遇到的团队',72,1093,23,muted);wrap((r.environment.length?r.environment:['团队期待，还想慢慢想']).join(' / '),72,1143,32,930,2,ink);
 text('当下偏好，不是能力结论或职业边界。',72,1314,25,green);text('本地规则整理 · 非科学人格测评',72,1360,21,muted);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error();const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='Career-Card.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
})();
