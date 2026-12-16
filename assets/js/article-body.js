'use strict';
// Public articles and the admin preview share this renderer. Never mount input HTML.
const journal = (() => {
  function make(tag, text = '', cls = '') {
    const item = document.createElement(tag);
    item.textContent = text;
    if (cls) item.className = cls;
    return item;
  }
  function webUrl(value, link = false) {
    try {
      const u = new URL(value);
      if (u.username || u.password) return '';
      return u.protocol === 'https:' || (link && u.protocol === 'http:') ? u.href : '';
    } catch { return ''; }
  }
  function image(src, alt, local) {
    const url = local?.has(src) ? src : webUrl(src);
    if (!url) return null;
    const img = make('img');
    img.alt = alt || '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.remove();
    img.src = url;
    return img;
  }
  const allowed = new Set('P BR STRONG B EM I H2 H3 UL OL LI BLOCKQUOTE A CODE PRE HR FIGURE FIGCAPTION'.split(' '));
  function body(source, local) {
    const root = make('div', '', 'article-text');
    const template = document.createElement('template');
    template.innerHTML = source || '';
    function append(parent, source, depth) {
      if (source.nodeType === 3) return parent.append(source.textContent);
      if (source.nodeType !== 1 || ['SCRIPT','STYLE','TEMPLATE','SVG','MATH','IFRAME'].includes(source.tagName)) return;
      if (depth > 60) return parent.append(source.textContent);
      if (source.tagName === 'IMG') {
        const img = image(source.getAttribute('src'), source.getAttribute('alt'), local);
        if (img) parent.append(img);
        return;
      }
      let target = parent;
      if (allowed.has(source.tagName)) {
        target = make(source.localName);
        if (source.tagName === 'A') {
          const href = webUrl(source.getAttribute('href'), true);
          if (href) target.href = href;
        }
        parent.append(target);
      }
      for (const child of source.childNodes) append(target, child, depth + 1);
    }
    for (const child of template.content.childNodes) append(root, child, 0);
    return root;
  }
  function date(value, time = false) {
    if (!value || isNaN(Date.parse(value))) return '';
    return new Date(value).toLocaleString('en-GB', {
      dateStyle:'medium', ...(time ? {timeStyle:'short'} : {})
    });
  }
  function words(value) {
    return (value || '').replace(/<[^>]*>/g,' ').trim().split(/\s+/).filter(Boolean).length;
  }
  function duration(post) {
    const minutes = Number(post.read_minutes) || Math.round(words(post.body) / 200);
    return minutes || post.body ? Math.max(1,minutes) + ' min read' : '';
  }
  function article(post, local) {
    const root = make('div','','story');
    const cover = image(post.cover,post.cover_alt || post.title,local);
    if (cover) { cover.loading = 'eager'; root.append(cover); }
    root.append(make('div',[post.category,date(post.published_at),duration(post)].filter(Boolean).join('  ·  '),'story-meta'),
      make('h1',post.title || 'Untitled post'));
    if (post.excerpt) root.append(make('p',post.excerpt,'story-intro'));
    root.append(body(post.body,local));
    return root;
  }
  return {make,webUrl,image,article,words,date,duration};
})();
