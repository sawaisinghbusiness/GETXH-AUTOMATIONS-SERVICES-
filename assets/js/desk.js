'use strict';
const api = 'https://backend-for-getxh-automation.onrender.com';
const el = id => document.getElementById(id);
const statuses = ['New', 'Contacted', 'Closed'];
let session = '', challenge = '', rows = [];
function notify(message) { el('state').textContent = message; }
function signIn() {
  session = challenge = '';
  rows = [];
  el('list').replaceChildren();
  el('count').textContent = '';
  el('search').value = '';
  el('filter').selectedIndex = 0;
  el('inbox').hidden = true;
  clearBlog(); selectDesk(false);
  el('login').hidden = false;
  authStep(false);
}
function authStep(code) {
  const input = el('credential');
  input.value = '';
  input.type = code ? 'text' : 'password';
  input.inputMode = code ? 'numeric' : 'text';
  input.autocomplete = code ? 'one-time-code' : 'current-password';
  if (code) input.pattern = '[0-9]{6}'; else input.removeAttribute('pattern');
  el('title').textContent = code ? 'Check your email' : 'Admin sign in';
  el('hint').textContent = code ? 'Enter the six-digit code sent to the admin inbox. It expires in five minutes.' : '';
  el('caption').textContent = code ? 'Verification code' : 'Password';
  el('submit').textContent = code ? 'Verify code' : 'Continue';
  el('hint').hidden = !code;

  el('restart').hidden = !code;
  input.focus();
}
async function request(path, body) {
  const headers = {};
  if (session) headers.Authorization = 'Bearer ' + session;
  const multipart = body instanceof FormData;
  if (body && !multipart) headers['Content-Type'] = 'application/json';
  const response = await fetch(api + '/api/' + path, {
    headers, method: body ? 'POST' : 'GET', body: multipart ? body : body && JSON.stringify(body), cache:'no-store'
  });
  const data = await response.json();
  if (response.status === 401 && path.startsWith('admin/')) {
    signIn();
    throw Error('Your session expired. Sign in again.');
  }
  if (!response.ok) throw Error(typeof data === 'string' ? data : 'Request failed. Please try again.');
  return data;
}
el('signin').onsubmit = async event => {
  event.preventDefault();
  el('submit').disabled = el('restart').disabled = true;
  notify(challenge ? 'Verifying code…' : 'Checking password…');
  try {
    if (!challenge) {
      challenge = (await request('auth/login', {password:el('credential').value})).challenge;
      authStep(true);
      notify('');
    } else {
      session = (await request('auth/verify', {challenge, code:el('credential').value.trim()})).session;
      el('credential').value = challenge = '';
      el('login').hidden = true;
      el('inbox').hidden = false;
      el('search').focus();
      await load();
    }
  } catch (error) {
    if (error.message === 'Request a new code.') signIn();
    notify(error.message);
  } finally { el('submit').disabled = el('restart').disabled = false; }
};
el('restart').onclick = () => { signIn(); notify(''); };
function node(tag, text, cls) {
  const item = document.createElement(tag);
  item.textContent = text;
  if (cls) item.className = cls;
  return item;
}
function render() {
  const query = el('search').value.trim().toLowerCase();
  const filter = el('filter').value;
  const matches = rows.filter(row => (!el('filter').selectedIndex || row.status === filter) &&
    [row.name,row.business,row.phone,row.email,row.plan].some(value => String(value || '').toLowerCase().includes(query)));
  el('count').textContent = matches.length + ' of ' + rows.length + ' enquiries';
  el('list').replaceChildren();
  if (!matches.length) el('list').append(node('p',rows.length ? 'No matches. Change your search or status filter.' : 'New website enquiries will appear here.'));
  for (const row of matches) {
    const entry = node('details','','entry'), summary = node('summary',''), who = node('span','','who');
    const date = new Date(row.created);
    who.append(node('strong',row.name),node('span',[row.business,row.plan,Number.isNaN(+date) ? '' : date.toLocaleString()].filter(Boolean).join(' · '),'meta'));
    summary.append(who,node('span',row.status,'status'));
    const detail = node('div','','detail');
    detail.append(node('strong',row.phone));
    if (row.email) detail.append(node('p',row.email));
    detail.append(node('p',row.message || 'No message supplied.'));
    const label = node('label','Enquiry status'), select = node('select','');
    for (const status of statuses) select.add(new Option(status,status,false,status===row.status));
    select.onchange = async () => {
      select.disabled = true;
      try {
        await request('admin/status',{id:row.id,status:select.value});
        row.status = select.value;
        summary.querySelector('.status').textContent = row.status;
        if (el('filter').selectedIndex) { render(); el('filter').focus(); }
        notify('Status saved.');
      } catch (error) { select.value = row.status; notify(error.message); }
      finally { select.disabled = false; }
    };
    label.append(select); detail.append(label); entry.append(summary,detail); el('list').append(entry);
  }
}
async function load() {
  const current = session;
  el('refresh').disabled = true;
  notify('Loading enquiries…');
  try {
    const result = await request('admin/enquiries');
    if (!current || current !== session) return;
    rows = result; render(); notify('');
  } catch(error) { notify(error.message); }
  finally { el('refresh').disabled = false; }
}
el('refresh').onclick = load;
el('search').oninput = el('filter').onchange = render;
el('logout').onclick = async () => {
  if (busy || (dirty && !confirm('Discard unsaved changes and sign out?'))) return;
  try { await request('auth/logout',{}); signIn(); notify('Signed out.'); }
  catch { signIn(); notify('Signed out on this device. Server sign-out could not be confirmed.'); }
};

const pointerMotion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
document.addEventListener('pointermove', event => {
  if (!pointerMotion.matches || el('login').hidden) return;
  const style = document.body.style;
  style.setProperty('--drift-x', ((event.clientX / innerWidth - 0.5) * 16) + 'px');
  style.setProperty('--drift-y', ((event.clientY / innerHeight - 0.5) * 12) + 'px');
}, {passive:true});


let posts = [], editingId, features = {}, dirty = false, busy = false;
function selectDesk(blog) {
  el('tabInbox').setAttribute('aria-pressed',String(!blog));
  el('tabBlog').setAttribute('aria-pressed',String(blog));
  el('blogWorkspace').hidden=!blog;
  el('enquiryWorkspace').hidden=blog;
  el('deskTitle').textContent=blog?'Blog posts':'Enquiry inbox';
  el('refresh').onclick=blog?()=>loadPosts():load;
}
const form = el('postForm');
const field = name => form.elements.namedItem(name);
const bodyText = field('body');
const media = new Map();
const extraFields = ['seo_title','seo_description','focus_keyword','cover_alt'];
const labels = {published:'Published',draft:'Draft',scheduled:'Scheduled'};
let localCover = '', previousStatus = '', revision = 0;
function editorStatus(text) { el('editorStatus').textContent = text; }
function button(text, action) {
  const b = node('button', text);
  b.type = 'button';
  b.onclick = action;
  return b;
}
function clearEditor() {
  revision++;
  for (const url of media.keys()) URL.revokeObjectURL(url);
  media.clear();
  localCover = previousStatus = '';
  dirty = busy = false;
  editingId = null;
  form.reset();
  form.hidden = true;
  form.removeAttribute('inert');
  el('coverFrame').replaceChildren();
  el('snippet').replaceChildren();
  el('library').hidden = false;
  el('reader').close();
  el('articlePreview').replaceChildren();
  editorStatus('');
}
function clearBlog() {
  clearEditor();
  posts = [];
  features = {};
  for (const key of ['postLibrary','stats','categories','resultCount']) el(key).replaceChildren();
  el('postCategory').replaceChildren(new Option('All categories',''));
  el('postStatus').value = el('postSearch').value = '';
}
function preview(post) {
  el('articlePreview').replaceChildren(journal.article(post,media));
  el('reader').showModal();
  el('reader').scrollTop = 0;
}
el('closeReader').onclick = () => el('reader').close();
function displayPosts() {
  const query = el('postSearch').value.toLowerCase().trim();
  const category = el('postCategory').value;
  const status = el('postStatus').value;
  const list = el('postLibrary');
  list.replaceChildren();
  el('stats').replaceChildren();
  for (const [key,label] of Object.entries({'':'All posts',...labels})) {
    const stat = button(label,()=>{el('postStatus').value=key;displayPosts()});
    stat.append(node('strong',String(posts.filter(p=>!key || key===p.status).length)));
    stat.setAttribute('aria-pressed',String(status===key));
    el('stats').append(stat);
  }
  const matches = posts.filter(p=>(!category || category===p.category) && (!status || status===p.status)
    && [p.title,p.category,p.excerpt].join(' ').toLowerCase().includes(query));
  el('resultCount').textContent = matches.length + (matches.length===1?' post':' posts');
  for (const post of matches) {
    const row = node('article','','post-row');
    const info = node('div','','post-info');
    const scheduled = post.status==='scheduled';
    const date = journal.date(scheduled ? post.scheduled_at : post.published_at,scheduled);
    const meta = node('small','','meta');
    meta.append(node('span',labels[post.status] || 'Draft','badge '+post.status),
      [post.category,date].filter(Boolean).join(' · '));
    info.append(meta,node('strong',post.title));
    if (post.excerpt) info.append(node('p',post.excerpt));
    const actions = node('div','','post-actions');
    async function view(edit) {
      const current = session;
      const before = revision;
      try {
        const full = await request('admin/blog?id='+encodeURIComponent(post.id));
        if (!current || current!==session || before!==revision || el('blogWorkspace').hidden) return;
        if (edit) openEditor(full); else preview(full);
      } catch (error) { notify(error.message); }
    }
    const remove = button('Delete',async()=>{
      if (!confirm('Permanently delete “'+post.title+'”?')) return;
      remove.disabled=true;
      try {
        await request('admin/blog/delete',{id:post.id});
        await loadPosts('Post deleted.');
      } catch (error) { notify(error.message); }
      finally { remove.disabled=false; }
    });
    actions.append(button('Preview',()=>view(false)),button('Edit',()=>view(true)),remove);
    const thumb = journal.image(post.cover,'');
    if (thumb) row.append(thumb);
    row.append(info,actions);
    list.append(row);
  }
  if (!matches.length) list.append(node('p',posts.length?'No matching posts. Change your filters.':'No posts yet. Choose New post to start.'));
}
let loadId = 0;
async function loadPosts(message = '') {
  const current = session, id = ++loadId;
  el('resultCount').textContent = 'Loading posts…';
  try {
    const result = await request('admin/blog');
    if (!current || session!==current || id!==loadId || el('blogWorkspace').hidden) return;
    // Existing servers return an array. Enhanced servers opt in explicitly.
    posts = Array.isArray(result) ? result : result.posts;
    features = result.capabilities || {};
    el('rebuild').hidden = features.rebuild !== true;
    const categories = [...new Set(posts.map(p=>p.category).filter(Boolean))].sort();
    const filter = el('postCategory'), selected = filter.value;
    filter.replaceChildren(new Option('All categories',''),...categories.map(c=>new Option(c,c)));
    if (categories.includes(selected)) filter.value = selected;
    el('categories').replaceChildren(...categories.map(c=>new Option(c,c)));
    displayPosts();
    notify(message);
  } catch(error) {
    if (id===loadId && current===session) el('resultCount').textContent='Could not load posts. Select Refresh to retry.';
  }
}
el('rebuild').onclick = async event=>{
  if (!features.rebuild || !confirm('Request a rebuild of published blog pages?')) return;
  const btn=event.currentTarget;
  btn.disabled=true;
  try {
    await request('admin/blog/rebuild',{});
    notify('Rebuild requested. Publication is pending.');
  } catch(error) { notify(error.message); }
  finally { btn.disabled=false; }
};
function refreshCover() {
  const source = localCover || field('cover').value.trim();
  const img = journal.image(source,field('cover_alt').value,media);
  el('clearCover').hidden = !source;
  el('coverFrame').replaceChildren();
  if (img) {
    img.onerror=()=>img.replaceWith(node('p','Image unavailable. Check the URL.'));
    el('coverFrame').append(img);
  }
}
function refreshHints() {
  const words=journal.words(bodyText.value);
  el('wordCount').textContent = words+' words · '+Math.max(1,Math.round(words/200))+' min read';
  el('snippet').replaceChildren(node('strong',field('seo_title').value || field('title').value || 'Post title'),
    node('p',field('seo_description').value || field('excerpt').value || 'Your summary appears here.'));
}
function openEditor(post = {}) {
  clearEditor();
  previousStatus = post.status || '';
  editingId = post.id || crypto.randomUUID();
  for (const key of ['title','category','cover','excerpt','body',...extraFields]) field(key).value = post[key] || '';
  for (const panel of form.querySelectorAll('details')) panel.open=panel.contains(el('coverFile'));
  el('editorHeading').textContent = post.id?'Edit post':'New post';
  el('draft').textContent = previousStatus==='published'?'Move to draft':'Save draft';
  el('zone').textContent = '('+Intl.DateTimeFormat().resolvedOptions().timeZone+')';
  if (post.scheduled_at) {
    const d = new Date(post.scheduled_at);
    el('scheduleTime').value = new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
    el('schedulePanel').open = true;
  }
  const pending = [];
  if (!features.media) pending.push('device images');
  if (!features.metadata) pending.push('SEO fields and cover alt text');
  el('featureNote').textContent = pending.length?'Preview only until the server supports '+pending.join(' and ')+'. You can still use HTTPS image links.':'';
  el('scheduleHint').textContent = features.schedule?'The time above uses your device time zone.':'Scheduling requires a server update. Save a draft instead.';
  el('schedulePost').disabled = !features.schedule;
  el('library').hidden = true;
  form.hidden=false;
  refreshCover();
  refreshHints();
  notify('');
  field('title').focus();
}
function change() {
  dirty=true;
  editorStatus('');
  refreshHints();
}
form.addEventListener('input',change);
field('cover').oninput=()=>{localCover='';el('coverFile').value='';refreshCover()};
el('clearCover').onclick=()=>{field('cover').value='';field('cover').oninput();change()};
el('preview').onclick=()=>preview({...Object.fromEntries(new FormData(form)),cover:localCover || field('cover').value});
el('cancelPost').onclick=()=>{
  if (busy || (dirty && !confirm('Discard your unsaved changes?'))) return;
  clearEditor();
  el('newPost').focus();
};
window.addEventListener('beforeunload',event=>{
  if (dirty) {event.preventDefault();event.returnValue='';}
});
el('tabBlog').onclick=()=>{selectDesk(true);if(form.hidden)loadPosts()};
el('tabInbox').onclick=()=>{selectDesk(false);load()};
el('newPost').onclick=()=>openEditor();
el('postSearch').oninput=el('postCategory').onchange=el('postStatus').onchange=displayPosts;

function insert(markup, start, end = start) {
  if (bodyText.value.length+markup.length-(end-start)>bodyText.maxLength) throw Error('Article exceeds 60,000 characters.');
  bodyText.setRangeText(markup,start,end,'end');
  bodyText.focus();
  change();
}
for (const [label,tag] of Object.entries({H2:'h2',H3:'h3',Paragraph:'p',Bold:'strong',Italic:'em',List:'ul',Quote:'blockquote',Link:'a'})) {
  el('formatBar').append(button(label,()=>{
    const {selectionStart:start,selectionEnd:end,value}=bodyText;
    const selected=value.slice(start,end);
    let markup='<'+tag+'>'+selected+'</'+tag+'>';
    if (tag==='ul') markup='<ul>'+selected.split('\n').map(item=>'<li>'+item+'</li>').join('')+'</ul>';
    if (tag==='a') {
      const input=prompt('Enter a link starting with https://');
      if (!input) return;
      const url=journal.webUrl(input,true);
      if (!url) return editorStatus('Use a valid HTTP or HTTPS link.');
      const a=node('a',selected || url);
      a.href=url;
      markup=a.outerHTML;
    }
    try {
      insert(markup,start,end);
      if (!selected && tag!=='a') bodyText.setSelectionRange(start+markup.indexOf('</'),start+markup.indexOf('</'));
    } catch(error) {editorStatus(error.message)}
  }));
}

// Temporary media is scoped to this editor and never enters legacy JSON payloads.
async function prepare(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024)
    throw Error('Choose a JPG, PNG or WebP image up to 10 MB.');
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  try {canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)}
  finally {bitmap.close()}
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.85));
  if (!blob) throw Error('Could not prepare the image.');
  return blob;
}
async function addImage(cover) {
  const picker=el(cover?'coverFile':'inlineFile');
  const file=picker.files[0];
  const original=bodyText.value, start=bodyText.selectionEnd, current=revision;
  const alt=el('inlineAlt').value.trim();
  if (!cover && !alt) return editorStatus('Describe the inline image in the alt text field.');
  let src=journal.webUrl(el('inlineUrl').value);
  if (!file && !src) return editorStatus('Choose an image or enter a valid HTTPS link.');
  if (busy) return;
  busy=true;
  editorStatus('Preparing image…');
  try {
    if (file) {
      const blob=await prepare(file);
      if (current!==revision || picker.files[0]!==file) return;
      src=URL.createObjectURL(blob);
      media.set(src,{blob});
    }
    if (cover) {
      localCover=src;
      field('cover').value='';
      refreshCover();
      change();
    } else {
      if (original!==bodyText.value) throw Error('Text changed. Position the cursor and try again.');
      const figure=node('figure','');
      figure.append(journal.image(src,alt,media));
      const caption=el('inlineCaption').value.trim();
      if (caption) figure.append(node('figcaption',caption));
      insert('\n'+figure.outerHTML+'\n',start);
      picker.value=el('inlineAlt').value=el('inlineCaption').value=el('inlineUrl').value='';
      el('inlinePanel').open=false;
    }
    if (file && !features.media) editorStatus('Device image ready for preview only. Use an HTTPS URL to save with the current server.');
  } catch(error) {editorStatus(error.message)}
  finally {busy=false}
}
el('coverFile').onchange=()=>{if(el('coverFile').files.length)addImage(true)};
el('insertImage').onclick=()=>addImage(false);

async function persistMedia(data) {
  for (const [url,entry] of media) {
    if (data.cover!==url && !data.body.includes(url)) continue;
    if (!features.media) throw Error('Device upload is unavailable. Replace local images with HTTPS links before saving.');
    if (!entry.url) {
      const payload=new FormData();
      payload.append('file',entry.blob,'article.webp');
      const result=await request('admin/blog/media',payload);
      entry.url=journal.webUrl(result.url);
      if (!entry.url) throw Error('Image upload failed. Retry before saving.');
    }
    if (data.cover===url) data.cover=entry.url;
    data.body=data.body.replaceAll(url,entry.url);
  }
  if (/src\s*=\s*["']?blob:/i.test(data.body)) throw Error('Replace unavailable local images before saving.');
}
async function savePost(status) {
  if (busy || !form.reportValidity()) return;
  if (el('inlineFile').files.length || el('inlineUrl').value.trim()) return editorStatus('Insert the selected inline image or clear it before saving.');
  const data={...Object.fromEntries(new FormData(form)),id:editingId,status};
  if (!data.title.trim() || !journal.words(data.body)) return editorStatus('Enter a title and article text.');
  if (data.cover && !journal.webUrl(data.cover)) return editorStatus('Use a valid HTTPS cover URL.');
  if (localCover) data.cover=localCover;
  if (!features.metadata) {
    if (extraFields.some(key=>data[key].trim())) return editorStatus('SEO and cover alt text cannot be saved yet. Clear these fields to continue.');
    for (const key of extraFields) delete data[key];
  }
  if (status==='scheduled') {
    if (!features.schedule) return;
    const time=new Date(el('scheduleTime').value);
    if (!(time.getTime()>=Date.now()+60000)) return editorStatus('Choose a time at least one minute ahead.');
    data.scheduled_at=time.toISOString();
  } else if (el('scheduleTime').value && !confirm('Continue without the scheduled time?')) return;
  if (status==='draft' && previousStatus==='published' && !confirm('Remove this post from the public blog and save a draft?')) return;
  const current=session;
  busy=true;
  form.inert=true;
  editorStatus('Saving…');
  try {
    await persistMedia(data);
    if (!current || current!==session) return;
    if (data.body.length>60000) throw Error('Article exceeds 60,000 characters.');
    await request('admin/blog',data);
    if (session!==current) return;
    clearEditor();
    el('postStatus').value=el('postCategory').value=el('postSearch').value='';
    await loadPosts({draft:'Draft saved.',published:'Post published.',scheduled:'Post scheduled.'}[status]);
  } catch(error) {editorStatus(error.message)}
  finally {busy=false;form.inert=false}
}
form.onsubmit=event=>{event.preventDefault();savePost(event.submitter?.value || 'draft')};
el('schedulePost').onclick=()=>savePost('scheduled');
signIn();
