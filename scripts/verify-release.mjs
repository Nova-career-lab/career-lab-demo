import {readFile,readdir,lstat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';

export const siteFiles=['index.html','styles.css','app.js','model.js','commute.js','workflow.js','discovery-model.js','discovery.js','discovery.css','context.js',
  'data/jobs.js','data/worklife.js','data/profile.js','data/source-manifest.json',
  'README_PUBLIC.md','BUILD_MANIFEST.json','.nojekyll'];
export const releaseFiles=[...siteFiles.map(n=>'site/'+n),'README.md','PRIVACY.md','CHANGELOG.md',
  'IDENTITY_POLICY.json','.gitignore','.gitattributes','.github/workflows/pages.yml',
  'scripts/verify-release.mjs','RELEASE_MANIFEST.json'];
const digest=b=>createHash('sha256').update(b).digest('hex');
function cleanText(text,denyTokens=[],publicEmails=[]) {
  let value=text;
  for(const email of publicEmails)if(email)value=value.split(email).join('PUBLIC_PROJECT_EMAIL');
  if(denyTokens.some(t=>t.length>3&&value.toLowerCase().includes(t.toLowerCase())))throw Error('Private fingerprint in release or history');
  if([/[A-Za-z]:[\\/]Users[\\/]/i,/xsec_token\s*=/i,/chatgpt\.com\/c\//i,/linkedin\.com\/in\//i,
    /<meta[^>]+name=["'](?:author|creator)["']/i,/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    /(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{25,})/
  ].some(re=>re.test(value)))throw Error('Private identity or secret pattern detected');
}
async function list(root,prefix='') {
  const out=[];
  for(const entry of await readdir(path.join(root,prefix),{withFileTypes:true})) {
    const rel=prefix+entry.name,stat=await lstat(path.join(root,rel));
    if(stat.isSymbolicLink()||(!stat.isDirectory()&&stat.nlink>1))throw Error('Linked release files are not permitted');
    if(rel==='.git') {if(!stat.isDirectory())throw Error('Worktree Git pointers are not publishable');continue;}
    if(stat.isDirectory())out.push(...await list(root,rel+'/'));
    else if(stat.isFile())out.push(rel);else throw Error('Unsupported file type');
  }
  return out.sort();
}
function git(root,args) {return execFileSync('git',['-C',root,...args],{encoding:'utf8',windowsHide:true,maxBuffer:30*1024*1024,stdio:['ignore','pipe','ignore']}).trim();}
export async function verifyRelease({root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),requireReady=false,denyTokens=[]}={}) {
  const names=await list(root);
  if(names.length!==releaseFiles.length||names.some(n=>!releaseFiles.includes(n)))throw Error('Unexpected or missing release files');
  const policy=JSON.parse(await readFile(path.join(root,'IDENTITY_POLICY.json'),'utf8'));
  const ready=policy.status==='ready';
  if(ready) {
    if(!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(policy.projectAccount||'')||
      !policy.authorName||!policy.repository||!/^[\w.-]+$/.test(policy.repository))throw Error('Invalid project identity policy');
    const email=policy.authorEmail||'',account=policy.projectAccount.toLowerCase();
    if(!(email.toLowerCase()===account+'@users.noreply.github.com'||
      new RegExp('^\\d+\\+'+account+'@users\\.noreply\\.github\\.com$','i').test(email)))
      throw Error('Use the dedicated account noreply address');
  }
  const publicEmails=[('git'+'@github.com'),('noreply'+'@github.com'),...(ready?[policy.authorEmail]:[])];
  for(const name of names)cleanText(await readFile(path.join(root,name),'utf8'),denyTokens,publicEmails);
  const manifest=JSON.parse(await readFile(path.join(root,'RELEASE_MANIFEST.json'),'utf8'));
  const expected=releaseFiles.filter(n=>n!=='RELEASE_MANIFEST.json').sort();
  if(JSON.stringify(manifest.files.map(x=>x.path).sort())!==JSON.stringify(expected))throw Error('Release manifest file list mismatch');
  for(const file of manifest.files)if(digest(await readFile(path.join(root,file.path)))!==file.sha256)throw Error('Release file hash mismatch');
  const c={window:{}};
  for(const name of ['context.js','data/jobs.js','data/worklife.js','data/profile.js'])
    runInNewContext(await readFile(path.join(root,'site',name),'utf8'),c,{timeout:1000});
  const ctx=c.window.CAREER_LAB_CONTEXT,jobs=c.window.CAREER_LAB_DATA,life=c.window.CAREER_LAB_WORKLIFE,profile=c.window.CAREER_LAB_PROFILE;
  if(ctx.mode!=='demo'||!ctx.publicDemo||ctx.canOpenPrivate||ctx.privateUrl)throw Error('Public build must stay in Demo');
  if(!jobs.isDemo||!life.isDemo||!profile.isDemo||!profile.fictional||!profile.experience?.length||
    !profile.education?.length||!profile.skills?.length||!profile.preferences?.length)throw Error('Incomplete fictional persona');
  if(jobs.jobs.length<8||jobs.jobs.some(j=>!j.id.startsWith('demo:')||j.url!==null||j.originalUrls?.length))throw Error('Unexpected recruitment data');
  if(life.records.some(r=>!jobs.jobs.some(j=>j.id===r.jobId))||life.routes.some(r=>r.status!=='simulated'||r.sourceUrl!==null))throw Error('Non-fictional commute content');
  const siteManifest=JSON.parse(await readFile(path.join(root,'site/BUILD_MANIFEST.json'),'utf8'));
  if(manifest.version!==ctx.version||siteManifest.version!==ctx.version)throw Error('Release version mismatch');
  const html=await readFile(path.join(root,'site/index.html'),'utf8');
  if(!html.includes("connect-src 'none'")||!html.includes('demo-review-dialog')||!html.includes('demo-reset-dialog'))throw Error('Missing privacy boundary or experience controls');
  for(const match of html.matchAll(/<(?:script|link)\b[^>]+(?:src|href)=["']([^"']+)["']/g)) {
    const resource=match[1];if(resource.startsWith('data:'))continue;
    if(resource.startsWith('/')||/^https?:/i.test(resource))throw Error('Assets must use project-relative paths');
    await readFile(path.join(root,'site',resource));
  }
  let gitDirectory=false,commits=0,historyBlobs=0;
  try{gitDirectory=(await lstat(path.join(root,'.git'))).isDirectory();}catch(_){}
  if(gitDirectory) {
    if(!ready)throw Error('Configure the dedicated project identity before making commits');
    if(path.resolve(git(root,['rev-parse','--show-toplevel']))!==path.resolve(root))throw Error('Git root mismatch');
    const lines=git(root,['log','--all','--format=%an%x09%ae%x09%cn%x09%ce']).split('\n').filter(Boolean);
    for(const line of lines){
      const [an,ae,cn,ce]=line.split('\t');
      if(an!==policy.authorName||ae!==policy.authorEmail||
        !((cn===policy.authorName&&ce===policy.authorEmail)||(cn==='GitHub'&&ce===('noreply'+'@github.com'))))throw Error('Commit author or committer does not match the project identity');
    }
    commits=lines.length;
    cleanText(git(root,['log','--all','--format=%B']),denyTokens,publicEmails);
    const remoteNames=git(root,['remote']).split('\n').filter(Boolean);
    for(const name of remoteNames) {
      const value=git(root,['remote','get-url','--all',name]);
      const target=policy.projectAccount+'/'+policy.repository;
      if(!['https://github.com/'+target,'https://github.com/'+target+'.git','git@github.com:'+target+'.git'].includes(value))
        throw Error('Remote does not use the dedicated project account');
    }
    for(const line of git(root,['rev-list','--objects','--all']).split('\n')) {
      const space=line.indexOf(' ');if(space<0)continue;
      const oid=line.slice(0,space),name=line.slice(space+1);
      if(git(root,['cat-file','-t',oid])!=='blob')continue;
      if(!releaseFiles.includes(name))throw Error('Unexpected file in Git history');
      cleanText(git(root,['cat-file','-p',oid]),denyTokens,publicEmails);historyBlobs++;
    }
  }
  if(requireReady&&(!ready||!gitDirectory||commits===0))throw Error('Release is prepared, but the new project account and clean Git history are not ready');
  return {version:ctx.version,isDemo:true,files:names.length,jobs:jobs.jobs.length,
    gitDirectory,commits,historyBlobs,identityReady:ready,status:ready?'identity-configured':'prepared-awaiting-project-identity'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))
  console.log(JSON.stringify(await verifyRelease({requireReady:process.argv.includes('--require-ready')})));
