'use strict';

(() => {
  const root = new URL('../', document.currentScript.src);
  const isFile = root.protocol === 'file:';
  const pages = {
    'data-analysis': {
      title: 'Data analysis',
      description: 'Inspect vibration by time and frequency, then send the selected interval to the simulation.',
      sections: [
        ['workspaceRange', 'Time range'], ['overview', 'Recording overview'], ['range', 'Range results'],
        ['timeline', 'Frequency timeline'], ['spectrum', 'Spectrum & shocks'], ['rotationPanel', 'Rotation & tilt']
      ]
    },
    'cell-vibration-simulation': {
      title: 'Cell vibration simulation',
      description: 'Replay a measured interval in the labware and compare bead motion or cell scenarios.',
      sections: [
        ['workspaceRange', 'Replay time range'], ['pattern', 'Replay setup'], ['replayPlayback', 'Playback'],
        ['replaySurfaceHeading', 'Liquid waves'], ['replayDetails', 'Geometry & acceleration']
      ]
    },
    'fluid-pilots': {
      title: 'Fluid pilots',
      description: 'Explore the saved OpenFOAM surface profiles and passive tracer trajectories.',
      sections: [['cfdSection', 'Solver replay'], ['cfdMeasurements', 'Run measurements']]
    },
    methods: {
      title: 'Thresholds & methods',
      description: 'Compare spectral peaks with the supplied bead thresholds and read how the report was calculated.',
      sections: [['theory', 'Threshold comparison'], ['allModelFrequencies', 'All frequencies'], ['method', 'Methods & sources']]
    }
  };
  const payloads = new Map();
  const pending = new Map();
  const by = id => document.getElementById(id);
  let view = document.body.dataset.view;
  let recording = new URL(location.href).searchParams.get('recording') ?? 'original';
  let pendingAnchor;

  function url(page, anchor = '') {
    const target = new URL(page + '/' + (isFile ? 'index.html' : ''), root);
    if (recording === 'later' || recording === 'rotation') target.searchParams.set('recording', recording);
    if (anchor) target.hash = anchor;
    return target.href;
  }

  function load(id) {
    if (payloads.has(id)) return Promise.resolve(payloads.get(id));
    if (pending.has(id)) return pending.get(id);
    const task = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('data/' + id + '.js', root).href;
      script.onload = () => {
        script.remove();
        if (payloads.has(id)) resolve(payloads.get(id));
        else reject(new Error('Missing recording asset'));
      };
      script.onerror = () => {
        script.remove();
        reject(new Error('Recording asset failed to load'));
      };
      document.head.append(script);
    }).finally(() => pending.delete(id));
    pending.set(id, task);
    return task;
  }

  function render() {
    const page = pages[view];
    const simulation = view === 'cell-vibration-simulation';
    document.body.dataset.view = view;
    document.title = page.title + ' | IncV6 Vibration Lab';
    by('workspaceTitle').textContent = page.title;
    by('workspaceDescription').textContent = page.description;
    by('workspaceRangeTitle').textContent = simulation ? 'Replay time range' : 'Analyze a time range';
    by('workspaceRangeHint').textContent = simulation
      ? 'Choose where playback begins and ends. The same interval is used in Data analysis.'
      : 'Enter recorder clock times or elapsed seconds. Both ends are included.';
    by('workspaceRangeSubmit').textContent = simulation ? 'Set replay range' : 'Analyze range';
    by('workspaceRangeStartLabel').textContent = simulation ? 'Start time' : 'Start window center';
    by('workspaceRangeEndLabel').textContent = simulation ? 'End time' : 'End window center';
    for (const section of document.querySelectorAll('[data-views]')) {
      section.toggleAttribute('data-route-hidden', !section.dataset.views.split(' ').includes(view));
    }
    for (const link of document.querySelectorAll('[data-view-link]')) {
      link.href = url(link.dataset.viewLink, link.dataset.viewAnchor);
      if (!link.closest('.workspace-global-nav')) continue;
      if (link.dataset.viewLink === view) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    refreshNavigation();
  }

  function refreshNavigation() {
    const rail = by('workspaceSectionNav');
    rail.replaceChildren(...pages[view].sections.filter(([id]) => {
      const item = by(id);
      return item && !item.closest('[hidden], [data-route-hidden]');
    }).map(([id, label]) => {
      const link = document.createElement('a');
      link.href = '#' + id;
      link.textContent = label;
      return link;
    }));
    if (pendingAnchor) {
      const {anchor, focus} = pendingAnchor;
      goToAnchor(anchor, focus);
    }
  }

  function goToAnchor(anchor, focus) {
    const target = (anchor && by(anchor)) || by('workspaceTitle');
    if (target.closest('[hidden], [data-route-hidden], [inert]')) {
      pendingAnchor = {anchor, focus};
      return;
    }
    pendingAnchor = null;
    requestAnimationFrame(() => {
      if (focus) {
        if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
        target.focus({preventScroll:true});
      }
      if (anchor) target.scrollIntoView({block:'start'});
      else window.scrollTo({top:0,behavior:'instant'});
    });
  }
  function route(page, anchor = '', focus = false) {
    pendingAnchor = null;
    view = page;
    render();
    document.dispatchEvent(new Event('incv6:route'));
    if (focus || anchor) goToAnchor(anchor, focus);
  }

  function showUpload(open) {
    by('workspaceUploadToggle').setAttribute('aria-expanded', String(open));
    by('workspaceUpload').hidden = !open;
  }
  by('workspaceUploadToggle').addEventListener('click', event => showUpload(event.currentTarget.getAttribute('aria-expanded') !== 'true'));

  function setStatus(message) {
    by('workspaceStatus').textContent = message;
  }

  window.incv6Workspace = {
    get view() {return view;},
    url,
    load,
    register(id, value) {payloads.set(id, value);},
    payload(id) {return payloads.get(id);},
    has(id) {return payloads.has(id);},
    setStatus,
    refreshNavigation,
    importReady() {
      showUpload(false);
      by('importStatus').focus({preventScroll: true});
    },
    recordingReady(key) {
      recording = key;
      by('workspace-main').inert = false;
      setStatus('');
      render();
      if (location.hash) route(view, location.hash.slice(1));
    }
  };

  if (isFile) {
    for (const link of document.querySelectorAll('[data-workspace-home]')) {
      link.href = new URL('index.html', root).href;
    }
  }
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[data-view-link]');
    if (!link || link.target || link.hasAttribute('download')) return;
    const {viewLink, viewAnchor = ''} = link.dataset;
    if (!Object.hasOwn(pages, viewLink)) return;
    event.preventDefault();
    const target = url(viewLink, viewAnchor);
    if (isFile && viewLink !== view) {
      location.href = target;
      return;
    }
    if (target !== location.href) history.pushState(null, '', target);
    route(viewLink, viewAnchor, true);
  });
  window.addEventListener('popstate', () => {
    const relative = location.pathname.slice(root.pathname.length);
    const page = relative.split('/')[0];
    if (!Object.hasOwn(pages, page)) return;
    history.replaceState(null, '', url(page, location.hash.slice(1)));
    route(page, location.hash.slice(1), true);
  });

  render();
})();
