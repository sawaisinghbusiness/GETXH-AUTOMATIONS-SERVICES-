'use strict';
const articles = document.getElementById('articles');
const search = document.getElementById('blogSearch');
const topics = document.getElementById('topics');
const id = new URLSearchParams(location.search).get('id') || location.pathname.match(/^\/blog\/([a-z0-9-]+)\/?$/i)?.[1];
const {make} = journal;
document.getElementById('back').hidden = !id;
document.getElementById('catalog').hidden = !!id;

function message(text, action, label) {
  const box = make('div','','journal-message');
  box.append(make('p',text));
  if (action) {
    const btn = make('button',label,'btn btn--primary btn--sm');
    btn.onclick = action;
    box.append(btn);
  }
  articles.replaceChildren(box);
}

function showListing(posts) {
  for (const category of [...new Set(posts.map(p=>p.category).filter(Boolean))].sort()) {
    topics.add(new Option(category,category));
  }
  function reset() {
    search.value = topics.value = '';
    render();
    search.focus();
  }
  function render() {
    if (!posts.length) return message('No articles published yet.');
    const query = search.value.toLowerCase().trim();
    const results = make('div','','blog-grid');
    for (const post of posts) {
      if (topics.value && post.category !== topics.value) continue;
      if (![post.title,post.category,post.excerpt].join(' ').toLowerCase().includes(query)) continue;
      const card = make('a','','blog-card');
      card.href = '/blog/?id=' + encodeURIComponent(post.id);
      const img = journal.image(post.cover,post.cover_alt || '');
      if (img) card.append(img);
      card.append(make('h2',post.title));
      if (post.excerpt) card.append(make('p',post.excerpt));
      const bottom = make('div','','card-foot');
      bottom.append(make('span',[post.category,journal.date(post.published_at),journal.duration(post)].filter(Boolean).join(' · ')),make('strong','Read →'));
      card.append(bottom);
      results.append(card);
    }
    if (!results.children.length) return message('No matching articles.',reset,'Clear filters');
    articles.replaceChildren(results);
  }
  search.oninput = topics.onchange = render;
  render();
}

function showStory(post) {
  const url = new URL(document.querySelector('link[rel="canonical"]').href);
  url.searchParams.set('id',id);
  document.querySelector('link[rel="canonical"]').href = url.href;
  document.title = post.seo_title || post.title + ' | Dohat';
  const description = post.seo_description || post.excerpt || (post.body || '').replace(/<[^>]*>/g,' ').trim().slice(0,160);
  const image = journal.webUrl(post.cover);
  if (description) document.querySelector('meta[name="description"]').content = description;
  document.querySelector('meta[property="og:type"]').content = 'article';
  if (image) document.querySelector('meta[name="twitter:card"]').content = 'summary_large_image';
  for (const [key,value] of Object.entries({url:url.href,title:document.title,description,image})) {
    if (!value) continue;
    for (const network of ['og','twitter']) {
      const attr = network==='og' ? 'property' : 'name';
      const tag = document.querySelector('meta['+attr+'="'+network+':'+key+'"]') || document.createElement('meta');
      tag.setAttribute(attr,network+':'+key);
      tag.content = value;
      document.head.append(tag);
    }
  }
  const schema = make('script');
  schema.type = 'application/ld+json';
  schema.textContent = JSON.stringify({'@context':'https://schema.org','@type':'BlogPosting',headline:post.title,
    url:url.href,description,image:image||undefined,datePublished:post.published_at,dateModified:post.updated_at,
    publisher:{'@type':'Organization',name:'Dohat'}});
  document.head.append(schema);
  const end = make('div','','story-end');
  const back = make('a','← All articles');
  back.href = '/blog/';
  const contact = make('a','Discuss your workflow →','btn btn--primary');
  contact.href = '/about/#contact';
  end.append(back,contact);
  articles.replaceChildren(journal.article(post),end);
}

async function showArticles() {
  articles.textContent = id ? 'Loading article…' : 'Loading articles…';
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),12000);
  try {
    const res = await fetch('https://backend-for-getxh-automation.onrender.com/api/blog' +
      (id ? '?id='+encodeURIComponent(id) : ''), {signal:controller.signal});
    if (id && res.status===404) return message('Article not found.');
    if (!res.ok) throw Error();
    const data = await res.json();
    if (id ? typeof data?.title !== 'string' : !Array.isArray(data)) throw Error();
    if (id) showStory(data);
    else showListing(data);
  } catch {
    message(controller.signal.aborted ? 'Loading timed out.' : 'Articles could not be loaded.',showArticles,'Retry');
  } finally {
    clearTimeout(timer);
  }
}
showArticles();
