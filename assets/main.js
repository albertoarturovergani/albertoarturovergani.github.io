/* Academic site enhancements and accessible, client-side bibliography filtering. */
'use strict';

const TYPE_NAMES = Object.freeze({
  journal: 'Journal article',
  conference: 'Conference abstract',
  preprint: 'Preprint / working paper',
  thesis: 'Thesis'
});

function makeEl(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}
function makeLink(href, text, className = '') {
  const node = makeEl('a', className, text);
  node.href = href;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
}
function safeExternalUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
function searchable(text) {
  return String(text || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function publicationLinks(publication) {
  const title = String(publication.title || '').replace(/["“”]/g, '').trim();
  const doi = String(publication.doi || '').trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
  const validDoi = /^10\.\d{4,9}\/\S+$/i.test(doi);
  const doiUrl = validDoi ? 'https://doi.org/' + doi.split('/').map(encodeURIComponent).join('/') : '';
  const scholar = 'https://scholar.google.com/scholar?' + new URLSearchParams({ q: '"' + title + '"' });
  const query = validDoi ? 'DOI(' + doi + ')' : 'TITLE("' + title + '")';
  const scopus = 'https://www.scopus.com/results/results.uri?' + new URLSearchParams({
    src: 's', sot: 'b', sdt: 'b', sl: String(query.length), s: query
  });
  return { main: doiUrl || safeExternalUrl(publication.url) || scholar, scholar, scopus };
}
function discoveryLinks(publication, links) {
  const group = makeEl('div', 'bib-identifiers');
  for (const [name, url] of [['Google Scholar', links.scholar], ['Scopus', links.scopus]]) {
    const link = makeLink(url, name, 'bib-identifier-link');
    link.setAttribute('aria-label', 'Search ' + name + ' for ' + publication.title);
    link.title = 'Search this work in ' + name;
    group.append(link);
  }
  const preprint = safeExternalUrl(publication.preprint_url);
  if (preprint) group.append(makeLink(preprint, 'Zenodo preprint', 'bib-identifier-link'));
  return group;
}

function initializeNavigation() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.site-nav');
  if (!toggle || !nav) return;
  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', event => { if (event.key === 'Escape') setOpen(false); });
}

function renderFeatured(items) {
  const target = document.getElementById('featured-publications');
  if (!target) return;
  const selected = items.filter(p => p.type === 'journal' &&
    p.status === 'Journal article' && !(p.topics || []).includes('history') && p.url && p.title.length > 45).slice(0, 3);
  target.replaceChildren();
  if (!selected.length) {
    target.append(makeEl('p', 'loading-message', 'See the full bibliography for the latest research outputs.'));
    return;
  }
  selected.forEach(p => {
    const card = makeEl('article', 'featured-card');
    const meta = makeEl('div', 'featured-meta');
    meta.append(makeEl('span', '', 'JOURNAL ARTICLE'), makeEl('span', '', String(p.year)));
    card.append(meta);
    const title = makeEl('h3');
    const links = publicationLinks(p);
    title.append(makeLink(links.main, p.title));
    card.append(title, makeEl('p', '', p.authors));
    const footer = makeEl('div', 'featured-venue');
    footer.append(makeEl('span', '', p.venue || 'Research article'));
    card.append(footer, discoveryLinks(p, links));
    target.append(card);
  });
}

const TOPIC_NAMES = Object.freeze({
  "cognitive-science": "Cognitive science",
  "neuroscience": "Neuroscience",
  "computer-science": "Computer science & AI",
  "computational-intelligence": "Computational intelligence",
  "soft-computing": "Soft computing",
  "medical-informatics": "Medical informatics",
  "history": "History of science",
  "brain-and-cognitive-resilience": "Brain and cognitive resilience",
  "brain-modelling": "Brain modelling & digital twins",
  "neuroengineering": "Neuroengineering",
  "education": "Education & outreach",
  "machine-learning": "Machine learning & clustering",
  "eeg": "EEG & electrophysiology",
  "neuroimaging": "MRI & fMRI",
  "cerebellum": "Cerebellum",
  "basal-ganglia": "Basal Ganglia",
  "visual-cortex": "Visual Cortex",
  "cognitive-decline": "Alzheimer's & cognitive decline",
  "schizophrenia": "Schizophrenia",
  "brain-stimulation": "Brain stimulation & TMS",
  "spiking-networks": "Spiking & neuromorphic networks",
  "dopamine": "Dopamine & basal ganglia",
  "neurodevelopment": "Neurodevelopment & epilepsy",
  "parkinson": "Parkinson\u2019s disease",
  "autism": "Autism",
  "other": "Other / interdisciplinary"
});


async function copyBibtex(source, button) {
  if (!source) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
    await navigator.clipboard.writeText(source);
  } catch (error) {
    try {
      const field = document.createElement('textarea');
      field.value = source;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      document.body.append(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      if (!copied) throw new Error('Clipboard access denied');
    } catch (fallbackError) {
      button.textContent = 'Copy unavailable';
      button.title = 'Clipboard permissions may be blocked in this browser';
      setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2500);
      return;
    }
  }
  button.textContent = 'Copied ✓';
  button.classList.add('is-copied');
  setTimeout(() => {
    button.textContent = 'Copy BibTeX';
    button.classList.remove('is-copied');
  }, 2500);
}

function renderBibliography(items) {
  const target = document.getElementById('publication-list');
  if (!target) return;
  const typeButtons = [...document.querySelectorAll('[data-filter]')];
  const topicButtons = [...document.querySelectorAll('[data-topic]')];
  const matchSelect = document.getElementById('topic-match-mode');
  const input = document.getElementById('publication-search');
  const titleSuggestions = document.getElementById('publication-title-suggestions');
  const yearSelect = document.getElementById('publication-year');
  const resultCount = document.getElementById('publication-result-count');
  const context = document.getElementById('bib-context');
  const total = document.getElementById('total-publications');
  if (total) total.textContent = String(items.length);
  let filter = 'all';
  let yearFilter = 'all';
  let query = '';
  const params = new URLSearchParams(window.location.search);
  let keyword = params.get('keyword') || '';
  const requested = params.get('topics') ?? params.get('topic');
  const validTopics = new Set(items.flatMap(item => item.topics || []));
  const defaultTopics = new Set(validTopics);
  const legacyAll = params.get('view') === 'all';
  const selectedTopics = requested === null ?
    new Set(keyword ? [] : (legacyAll ? validTopics : defaultTopics)) :
    new Set(requested.split(',').filter(code => validTopics.has(code)));
  let explicitTopicFilter = requested !== null || legacyAll;
  let tagMatch = params.get('match') === 'all' ? 'all' : 'any';
  matchSelect.value = tagMatch;
  let refs = new Set((params.get('refs') || '').split(',').map(s => s.trim()).filter(Boolean));
  const yearExpansion = new Map();
  let expansionContext = '';


  // Suggestions are derived only from actual publication titles.
  const stopWords = new Set(['with','that','from','through','using','into','the','and','for','are','was','our','their','theory','analysis','study','towards','model','models']);
  const titleWords = [...new Set(items.flatMap(item =>
    String(item.title || '').match(/[A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9'’\-]*/g) || []))]
    .filter(word => word.length >= 3 && !stopWords.has(searchable(word)));
  function updateTitleSuggestions(inputText) {
    if (!titleSuggestions) return;
    const term = searchable(inputText.trim());
    titleSuggestions.replaceChildren();
    if (term.length < 2 || term.includes(' ')) return;
    const matches = titleWords.filter(w => searchable(w).includes(term))
      .sort((a,b) => searchable(a).indexOf(term) - searchable(b).indexOf(term) ||
        a.length - b.length || a.localeCompare(b)).slice(0, 14);
    for (const word of matches) {
      const option = document.createElement('option');
      option.value = word;
      titleSuggestions.append(option);
    }
  }

  const counts = { all: items.length, journal: 0, conference: 0, preprint: 0, thesis: 0 };
  const topicCounts = { all: items.length, default: items.length };
  for (const item of items) {
    counts[item.type] = (counts[item.type] || 0) + 1;
    for (const tag of (item.topics || ['other'])) {
      topicCounts[tag] = (topicCounts[tag] || 0) + 1;
    }
  }
  document.querySelectorAll('[data-count]').forEach(n => {
    n.textContent = counts[n.dataset.count] || 0;
  });
  document.querySelectorAll('[data-topic-count]').forEach(n => {
    n.textContent = topicCounts[n.dataset.topicCount] || 0;
  });
  const years = [...new Set(items.map(p => p.year).filter(Boolean))].sort((a,b) => b-a);
  for (const year of years) yearSelect.add(new Option(String(year), String(year)));
  topicButtons.forEach(b => { if (b.dataset.topic === 'other' && !topicCounts.other) b.hidden = true; });

  function styleButtons(buttons, dataName, selected) {
    buttons.forEach(button => {
      const active = button.dataset[dataName] === selected;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }
  function isDefaultTopicSelection() {
    return selectedTopics.size === defaultTopics.size && [...defaultTopics].every(code => selectedTopics.has(code));
  }
  function styleTopics() {
    topicButtons.forEach(button => {
      const active = selectedTopics.has(button.dataset.topic);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    matchSelect.disabled = selectedTopics.size < 2;
    const more = document.querySelector('.topic-more');
    if (more && explicitTopicFilter && !isDefaultTopicSelection() &&
      [...selectedTopics].some(code => more.querySelector('[data-topic="' + code + '"]'))) more.open = true;
  }
  function updateUrl() {
    if (!window.history?.replaceState) return;
    const url = new URL(window.location.href);
    for (const key of ['topic','topics','match','view']) url.searchParams.delete(key);
    if (!isDefaultTopicSelection()) url.searchParams.set('topics', selectedTopics.size ? [...selectedTopics].join(',') : 'none');
    if (tagMatch === 'all') url.searchParams.set('match','all');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }
  function setFilter(value) { filter = value; styleButtons(typeButtons, 'filter', filter); update(); }
  function setTopic(value) {
    explicitTopicFilter = true;
    if (isDefaultTopicSelection()) {
      selectedTopics.clear(); selectedTopics.add(value);
    } else if (selectedTopics.has(value)) selectedTopics.delete(value);
    else selectedTopics.add(value);
    styleTopics(); updateUrl(); update();
  }
  function clearTopics() {
    explicitTopicFilter = true;
    selectedTopics.clear(); styleTopics(); updateUrl(); update();
  }
  document.getElementById('publication-reset')?.addEventListener('click', reset);
  function reset() {
    yearExpansion.clear();
    expansionContext = '';
    query = ''; keyword = ''; explicitTopicFilter = false;
    yearFilter = 'all'; refs = new Set();
    input.value = ''; yearSelect.value = 'all'; updateTitleSuggestions('');
    filter = 'all'; tagMatch = 'any'; selectedTopics.clear();
    defaultTopics.forEach(code => selectedTopics.add(code));
    matchSelect.value = tagMatch;
    styleButtons(typeButtons, 'filter', filter);
    styleTopics();
    if (window.history?.replaceState) window.history.replaceState({}, '', window.location.pathname);
    update();
    input.focus();
  }
  function update() {
    const nextExpansionContext = JSON.stringify([query, keyword, filter, yearFilter, tagMatch,
      [...selectedTopics].sort(), [...refs].sort()]);
    if (nextExpansionContext !== expansionContext) {
      yearExpansion.clear();
      expansionContext = nextExpansionContext;
    }
    const expandMatches = Boolean(query || keyword || refs.size || filter !== 'all' ||
      yearFilter !== 'all' || !isDefaultTopicSelection() || tagMatch === 'all');
    const matching = items.filter(item => {
      if (refs.size && !refs.has(item.id)) return false;
      if (keyword && !(item.keywords || []).includes(keyword)) return false;
      if (filter !== 'all' && item.type !== filter) return false;
      const tags = item.topics || [];
      if (!((refs.size || keyword) && !explicitTopicFilter)) {
        if (!selectedTopics.size) return false;
        const selection = [...selectedTopics];
        if (tagMatch === 'all' && !selection.every(code => tags.includes(code))) return false;
        if (tagMatch === 'any' && !selection.some(code => tags.includes(code))) return false;
      }
      if (yearFilter !== 'all' && String(item.year) !== yearFilter) return false;
      return searchable(item.title).includes(query);
    });
    target.replaceChildren();
    resultCount.textContent = `${matching.length} matching ${matching.length === 1 ? 'record' : 'records'}`;
    if (context) {
      context.replaceChildren();
      if (refs.size || keyword) {
        const keywordName = /^(dti|dwi)$/.test(keyword) ? keyword.toUpperCase() :
          keyword.replace(/-/g, ' ').replace(/\b\w/g, x => x.toUpperCase());
        context.append(makeEl('span', '', keyword ? `Research keyword: ${keywordName}` : `Selected references from the CV (${refs.size})`));
        const showAll = makeEl('button', 'context-clear', 'Clear research focus');
        showAll.type = 'button';
        showAll.addEventListener('click', reset);
        context.append(showAll);
        context.hidden = false;
      } else context.hidden = true;
    }
    if (!matching.length) {
      const empty = makeEl('div', 'empty-results');
      empty.append(makeEl('strong', '', 'No matching records'),
        makeEl('p', '', 'Try a different theme, keyword, type or year.'));
      const button = makeEl('button', 'clear-filters', 'Clear all filters');
      button.type = 'button';
      button.addEventListener('click', reset);
      empty.append(button); target.append(empty); return;
    }
    const byYear = new Map();
    matching.forEach(item => {
      if (!byYear.has(item.year)) byYear.set(item.year, []);
      byYear.get(item.year).push(item);
    });
    for (const [year, publications] of byYear) {
      const yearKey = String(year || 'Other');
      const group = makeEl('details', 'bib-year-group');
      group.dataset.year = yearKey;
      group.open = yearExpansion.has(yearKey) ? yearExpansion.get(yearKey) : expandMatches || yearKey === '2027';
      group.setAttribute('aria-label', `Publications from ${year}`);
      group.addEventListener('toggle', event => {
        if (event.target === group && group.isConnected) yearExpansion.set(yearKey, group.open);
      });
      const summary = makeEl('summary', 'bib-year-summary');
      summary.append(makeEl('span', 'bib-year-number', yearKey),
        makeEl('span', 'bib-year-count', publications.length + (publications.length === 1 ? ' record' : ' records')));
      group.append(summary);
      const list = makeEl('div', 'bib-year-items');
      publications.sort((a, b) => (b.cvNumber || 0) - (a.cvNumber || 0));
      publications.forEach(p => {
        const article = makeEl('article', 'bib-item');
        article.id = `pub-${p.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
        const content = makeEl('div', 'bib-item-content');
        const meta = makeEl('div', 'bib-item-meta');
        if (p.cvNumber) meta.append(makeEl('span', 'bib-category', 'CV [' + p.cvNumber + ']'));
        meta.append(makeEl('span', 'bib-category', TYPE_NAMES[p.type] || 'Research output'));
        if (p.status && p.status !== TYPE_NAMES[p.type] &&
          !(p.type === 'preprint' && p.status === 'Preprint / working paper')) {
          meta.append(makeEl('span', 'bib-status', p.status === 'Accepted' && /^Accepted, /i.test(p.note) ? p.note.replace(/^Accepted, /i, 'Accepted · ') : p.status));
        }
        content.append(meta);
        const links = publicationLinks(p);
        const heading = makeEl('h3');
        heading.append(makeLink(links.main, p.title));
        content.append(heading);
        if (p.authors) content.append(makeEl('p', 'bib-authors', p.authors));
        if (p.venue) content.append(makeEl('p', 'bib-venue', p.venue));
        content.append(discoveryLinks(p, links));
        const topicLine = makeEl('div', 'bib-topic-tags');
        (p.topics || []).forEach(code => {
          const tag = makeEl('button', 'bib-topic-tag', TOPIC_NAMES[code] || code);
          tag.type = 'button';
          tag.title = 'Filter by ' + (TOPIC_NAMES[code] || code);
          tag.addEventListener('click', () => setTopic(code));
          topicLine.append(tag);
        });
        if (topicLine.childNodes.length) content.append(topicLine);
        const abstract = typeof p.abstract === 'string' ? p.abstract.trim() : '';
        if (abstract) {
          const details = makeEl('details', 'bib-abstract');
          const summary = makeEl('summary', '', 'Abstract');
          summary.setAttribute('aria-label', `Abstract for ${p.title}`);
          const body = makeEl('div', 'bib-abstract-body');
          abstract.split(/\r?\n\s*\r?\n/).forEach(paragraph => {
            if (paragraph.trim()) body.append(makeEl('p', '', paragraph.trim()));
          });
          const attribution = makeEl('div', 'bib-abstract-attribution');
          const sourceUrl = safeExternalUrl(p.abstract_source);
          if (sourceUrl) {
            const sourceLink = makeLink(sourceUrl, 'Original abstract');
            sourceLink.setAttribute('aria-label', `Read the original abstract for ${p.title}`);
            attribution.append(sourceLink);
          }
          const license = String(p.abstract_license || '').trim();
          if (license) {
            const licenseUrl = safeExternalUrl(p.abstract_license_url);
            const licenseNode = licenseUrl ? makeLink(licenseUrl, license) : makeEl('span', '', license);
            if (licenseUrl) licenseNode.setAttribute('aria-label', `${license} license for the abstract of ${p.title}`);
            attribution.append(licenseNode);
          }
          if (attribution.childNodes.length) body.append(attribution);
          details.append(summary, body);
          content.append(details);
        }
        // Preserve the distinction between the recording of this contribution and related research talks.
        const videos = (Array.isArray(p.videos) ? p.videos : []).filter(video => {
          const id = String(video?.youtube_id || '');
          return /^[A-Za-z0-9_-]{11}$/.test(id) &&
            safeExternalUrl(video?.url) === 'https://www.youtube.com/watch?v=' + id;
        });
        if (videos.length) {
          const panel = makeEl('details', 'bib-videos');
          const summaryLabel = videos.some(v => v.relation === 'presentation')
            ? (videos.length === 1 ? 'Video of this presentation' : 'Videos of this research')
            : (videos.length === 1 ? 'Related research video' : 'Related research videos');
          const summary = makeEl('summary', 'bib-videos-heading', summaryLabel);
          summary.setAttribute('aria-label', summaryLabel + ' for ' + p.title);
          panel.append(summary);
          const videoList = makeEl('div', 'bib-video-list');
          videos.forEach(video => {
            const block = makeEl('div', 'bib-video-item');
            const preview = makeLink(video.url, '', 'bib-video-thumb');
            preview.setAttribute('aria-label', 'Watch ' + video.title + ' on YouTube');
            const image = makeEl('img');
            image.src = 'https://i.ytimg.com/vi/' + video.youtube_id + '/mqdefault.jpg';
            image.alt = 'YouTube video preview: ' + video.title;
            image.loading = 'lazy';
            image.decoding = 'async';
            image.width = 320;
            image.height = 180;
            const play = makeEl('span', 'bib-video-play', '▶');
            play.setAttribute('aria-hidden', 'true');
            preview.append(image, play);
            const information = makeEl('div', 'bib-video-information');
            information.append(makeEl('span', 'bib-video-type',
              video.relation === 'presentation' ? 'Recorded conference talk' : 'Related research presentation'));
            const heading = makeEl('h4', 'bib-video-title');
            heading.append(makeLink(video.url, video.title));
            information.append(heading);
            if (video.context) information.append(makeEl('p', 'bib-video-context', video.context));
            if (video.note) information.append(makeEl('p', 'bib-video-note', video.note));
            information.append(makeLink(video.url, 'Watch on YouTube ↗', 'bib-video-watch'));
            block.append(preview, information);
            videoList.append(block);
          });
          panel.append(videoList);
          content.append(panel);
        }
        const actions = makeEl('div', 'bib-item-actions');
        if (p.bibtex) {
          const copyButton = makeEl('button', 'bib-copy-button', 'Copy BibTeX');
          copyButton.type = 'button';
          copyButton.setAttribute('aria-label', `Copy BibTeX for ${p.title}`);
          copyButton.setAttribute('aria-live', 'polite');
          copyButton.addEventListener('click', () => copyBibtex(p.bibtex, copyButton));
          actions.append(copyButton);
        }
        const repositories = (Array.isArray(p.repositories) ? p.repositories : []).map(repository => ({
          url: safeExternalUrl(repository?.url),
          label: String(repository?.label || '').trim()
        })).filter(repository => repository.url.startsWith('https://github.com/'));
        repositories.forEach((repository, index) => {
          const label = repository.label || (repositories.length === 1 ? 'GitHub' : `GitHub ${index + 1}`);
          const link = makeLink(repository.url, label, 'bib-repository-link');
          link.setAttribute('aria-label', `Open ${repository.label || 'GitHub repository'} for ${p.title}`);
          actions.append(link);
        });
        if (actions.childNodes.length) content.append(actions);
        article.append(content);
        list.append(article);
      });
      group.append(list); target.append(group);
    }
  }
  typeButtons.forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
  topicButtons.forEach(button => button.addEventListener('click', () => setTopic(button.dataset.topic)));
  document.getElementById('topic-clear-selection')?.addEventListener('click', clearTopics);
  matchSelect.addEventListener('change', () => {
    tagMatch = matchSelect.value === 'all' ? 'all' : 'any';
    updateUrl(); update();
  });
  input.addEventListener('input', () => { query = searchable(input.value.trim()); updateTitleSuggestions(input.value); update(); });
  yearSelect.addEventListener('change', () => { yearFilter = yearSelect.value; update(); });
  styleButtons(typeButtons, 'filter', filter);
  styleTopics();
  update();
  function revealLinkedPublication() {
    if (!window.location.hash.startsWith('#pub-')) return;
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
    const article = document.getElementById(id);
    const group = article?.closest('details.bib-year-group');
    if (!group) return;
    group.open = true;
    yearExpansion.set(group.dataset.year, true);
    requestAnimationFrame(() => article.scrollIntoView({ block: 'start' }));
  }
  revealLinkedPublication();
  window.addEventListener('hashchange', revealLinkedPublication);
}

async function initializePublications() {
  if (!document.getElementById('featured-publications') && !document.getElementById('publication-list')) return;
  try {
    const response = await fetch('data/publications.json?v=21d9e50f9a', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error('Invalid publication data');
    renderFeatured(data.items);
    renderBibliography(data.items);
  } catch (error) {
    console.error('Bibliography could not be loaded:', error);
    const message = 'Bibliography currently unavailable. Please download the BibTeX file or try again later.';
    for (const id of ['publication-list', 'featured-publications']) {
      const node = document.getElementById(id);
      if (node) node.replaceChildren(makeEl('p', 'loading-message', message));
    }
    const resultCount = document.getElementById('publication-result-count');
    if (resultCount) resultCount.textContent = 'Unable to load records';
  }
}



document.getElementById('current-year')?.replaceChildren(String(new Date().getFullYear()));
initializeNavigation();
initializePublications();
