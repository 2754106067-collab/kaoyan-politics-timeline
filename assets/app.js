(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const STORAGE_KEY = 'kyzz-timeline-memorized-v1';
  const PERIOD_BY_KEY = Object.fromEntries(PERIODS.map(p => [p.key, p]));

  const state = { period: 'all', type: 'all' };

  function loadMemory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = JSON.parse(raw || '[]');
      const valid = new Set(TIMELINE.map(x => x.id));
      return new Set((Array.isArray(arr) ? arr : []).filter(id => valid.has(id)));
    } catch (err) {
      return new Set();
    }
  }

  let memorized = loadMemory();

  const els = {
    periodGrid: $('#periodGrid'),
    periodFilter: $('#periodFilter'),
    typeFilter: $('#typeFilter'),
    timelineWrap: $('#timelineWrap'),
    emptyState: $('#emptyState'),
    search: $('#searchInput'),
    hotOnly: $('#hotOnly'),
    unmemOnly: $('#unmemOnly'),
    toggleAll: $('#toggleAll'),
    reciteBtn: $('#reciteBtn'),
    printBtn: $('#printBtn'),
    resetProgress: $('#resetProgress'),
    progressDone: $('#progressDone'),
    progressTotal: $('#progressTotal'),
    progressBar: $('#progressBar'),
    statNodes: $('#statNodes'),
    statMeetings: $('#statMeetings'),
    statDocs: $('#statDocs'),
    statHot: $('#statHot'),
    theoryGrid: $('#theoryGrid'),
    numbersGrid: $('#numbersGrid'),
    mnemonic: $('#mnemonic'),
    confusionList: $('#confusionList'),
    tables: $('#tables'),
    goldenGrid: $('#goldenGrid'),
    backTop: $('#backTop'),
    toast: $('#toast'),
    readProgress: $('#readProgress')
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  // 表格数据中允许使用 <br> 进行换行
  function rich(value) {
    return esc(value).replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  }

  function norm(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, '');
  }

  function countByPeriod(key) {
    return TIMELINE.filter(item => item.period === key).length;
  }

  function renderStats() {
    els.statNodes.textContent = TIMELINE.length;
    els.statMeetings.textContent = TIMELINE.filter(item => item.types.includes('会议')).length;
    els.statDocs.textContent = TIMELINE.filter(item => item.docs).length;
    els.statHot.textContent = TIMELINE.filter(item => item.hot).length;
    els.progressTotal.textContent = ' / ' + TIMELINE.length;
  }

  function renderOverview() {
    els.periodGrid.innerHTML = PERIODS.map(p => `
      <button class="period-card" type="button" data-period="${p.key}" style="--pc:${p.color}" aria-label="查看${p.name}">
        <span class="period-index">${p.index}</span>
        <span class="period-range">${p.range}</span>
        <strong>${p.name}</strong>
        <span class="period-count">${countByPeriod(p.key)} 个节点</span>
        <span class="period-keys">${p.keywords.join(' · ')}</span>
      </button>
    `).join('');
  }

  function renderPeriodFilter() {
    const options = [{ key: 'all', label: '全部时期', title: '全部历史时期' }].concat(
      PERIODS.map(p => ({ key: p.key, label: p.name.replace('革命', '').replace('和社会主义现代化建设', ''), title: p.name }))
    );
    const shortLabels = {
      old: '旧民主',
      new: '新民主',
      socialist: '革命建设',
      reform: '改革开放',
      era: '新时代'
    };
    els.periodFilter.innerHTML = options.map(option => `
      <button class="filter-btn${option.key === 'all' ? ' active' : ''}" type="button"
        data-period="${option.key}" aria-pressed="${option.key === 'all'}" title="${esc(option.title)}">
        ${option.key === 'all' ? '全部' : shortLabels[option.key]}
      </button>
    `).join('');
  }

  function renderTypeFilter() {
    const options = [
      { key: 'all', label: '全部' },
      { key: '会议', label: '会议' },
      { key: '事件', label: '事件' },
      { key: '文献', label: '文献' },
      { key: '口号', label: '口号·理论' }
    ];
    els.typeFilter.innerHTML = options.map(option => `
      <button class="filter-btn${option.key === 'all' ? ' active' : ''}" type="button"
        data-type="${option.key}" aria-pressed="${option.key === 'all'}">
        ${option.label}
      </button>
    `).join('');
  }

  function renderItem(item) {
    const types = item.types.join(' · ');
    const search = norm([
      item.date, item.year, item.title, item.place, item.event,
      item.quote, item.docs, item.meaning, item.memo, item.types.join(' ')
    ].join(' '));

    return `
      <article class="tl-item" id="node-${esc(item.id)}" data-id="${esc(item.id)}"
        data-period="${item.period}" data-types="${esc(item.types.join(','))}"
        data-hot="${item.hot ? '1' : '0'}" data-search="${esc(search)}">
        <div class="tl-date" aria-hidden="true">
          <b>${esc(item.year)}</b>
          <span>${esc(item.md || '年')}</span>
        </div>
        <div class="tl-axis" aria-hidden="true"><i></i></div>
        <div class="card-shell">
          <details class="card" open>
            <summary>
              <div class="head-main">
                <div class="card-kicker">
                  <span>${esc(types)}</span>
                  ${item.place ? `<span class="place">${esc(item.place)}</span>` : ''}
                  ${item.hot ? '<span class="hot-badge">高频</span>' : ''}
                </div>
                <h3><span class="m-date">${esc(item.date)}</span>${esc(item.title)}</h3>
              </div>
              <div class="head-actions">
                <button class="check" type="button" data-check="${esc(item.id)}"
                  aria-label="标记《${esc(item.title)}》为已背" aria-pressed="false" title="标记为已背">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.2 4.3L19 7"></path></svg>
                </button>
                <span class="chev" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"></path></svg>
                </span>
              </div>
            </summary>
            <div class="card-body">
              <div class="row">
                <span class="label">发生了什么</span>
                <p>${esc(item.event)}</p>
              </div>
              ${item.quote ? `
                <div class="callout quote">
                  <span class="label">口号 / 理论</span>
                  <p>“${esc(item.quote)}”</p>
                </div>` : ''}
              ${item.docs ? `
                <div class="callout doc">
                  <span class="label">文件 / 著作</span>
                  <p>${esc(item.docs)}</p>
                </div>` : ''}
              <div class="row meaning">
                <span class="label">意义 · 考点</span>
                <p>${esc(item.meaning)}</p>
              </div>
              <div class="memo">
                <span class="tag">必背</span>
                <p>${esc(item.memo)}</p>
              </div>
            </div>
          </details>
        </div>
      </article>
    `;
  }

  function renderTimeline() {
    els.timelineWrap.innerHTML = PERIODS.map(period => {
      const items = TIMELINE.filter(item => item.period === period.key);
      return `
        <section class="period-section" id="period-${period.key}" data-section="${period.key}" style="--pc:${period.color}">
          <header class="period-head">
            <div class="period-num" aria-hidden="true">${period.index}</div>
            <div>
              <p class="range">${period.range}</p>
              <h2>${period.name}</h2>
            </div>
            <p class="period-intro">${period.intro}</p>
          </header>
          <div class="timeline">${items.map(renderItem).join('')}</div>
        </section>
      `;
    }).join('');
  }

  function renderTheory() {
    els.theoryGrid.innerHTML = THEORIES.map(item => `
      <article class="theory-card" style="--tc:${item.color}">
        <div class="theory-top">
          <span class="theory-no">${esc(item.no)}</span>
          <span class="theory-label">理论成果</span>
        </div>
        <h3>${esc(item.name)}</h3>
        <p class="theory-answer">${esc(item.answer)}</p>
        <div class="theory-content">${esc(item.content)}</div>
        <div class="theory-status">${esc(item.status)}</div>
      </article>
    `).join('');
  }

  function renderNumbers() {
    els.numbersGrid.innerHTML = NUMBERS.map(item => `
      <article class="number-card">
        <b>${esc(item.n)}</b>
        <div>
          <h4>${esc(item.title)}</h4>
          <p>${esc(item.body)}</p>
          <em>${esc(item.tag)}</em>
        </div>
      </article>
    `).join('');
  }

  function renderMnemonic() {
    els.mnemonic.innerHTML = MNEMONIC.map(line => `<p>${esc(line)}</p>`).join('');
  }

  function renderConfusions() {
    els.confusionList.innerHTML = CONFUSIONS.map(row => `
      <div class="confusion-item">
        <b>${esc(row[0])}</b>
        <p>${esc(row[1])}</p>
        <p class="point">${esc(row[2])}</p>
      </div>
    `).join('');
  }

  function renderTables() {
    const order = ['contradictions', 'land', 'front'];
    els.tables.innerHTML = order.map(key => {
      const table = TABLES[key];
      if (!table) return '';
      return `
        <section class="table-block">
          <div class="table-head">
            <div>
              <h3>${esc(table.title)}</h3>
              <p>${esc(table.note)}</p>
            </div>
          </div>
          <div class="table-scroll">
            <table>
              <colgroup>${table.widths.map(width => `<col style="width:${width}">`).join('')}</colgroup>
              <thead><tr>${table.head.map(cell => `<th>${esc(cell)}</th>`).join('')}</tr></thead>
              <tbody>${table.rows.map(row => `<tr>${row.map(cell => `<td>${rich(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
            </table>
          </div>
        </section>
      `;
    }).join('');
  }

  function renderGolden() {
    els.goldenGrid.innerHTML = GOLDEN.map(item => `
      <div class="golden-item">
        <b>“${esc(item.q)}”</b>
        <span>${esc(item.src)}</span>
      </div>
    `).join('');
  }

  function syncItem(item) {
    const done = memorized.has(item.dataset.id);
    item.classList.toggle('done', done);
    const check = $('.check', item);
    if (check) {
      check.setAttribute('aria-pressed', done ? 'true' : 'false');
      check.title = done ? '取消已背' : '标记为已背';
      check.setAttribute('aria-label', (done ? '取消已背：' : '标记为已背：') + (item.querySelector('h3') ? item.querySelector('h3').textContent.trim() : ''));
    }
  }

  function syncChecks() {
    $$('.tl-item').forEach(syncItem);
    updateProgress();
  }

  function saveMemory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(memorized)));
    } catch (err) {
      /* 本地文件或隐私模式下可能不可写，忽略即可 */
    }
  }

  function updateProgress() {
    const total = TIMELINE.length;
    const done = memorized.size;
    els.progressDone.textContent = done;
    els.progressTotal.textContent = ' / ' + total;
    els.progressBar.style.width = total ? (done / total * 100).toFixed(2) + '%' : '0%';
  }

  function updateToggleText() {
    const details = $$('details.card').filter(d => {
      const item = d.closest('.tl-item');
      return !item || !item.hidden;
    });
    if (!details.length) return;
    const anyOpen = details.some(d => d.open);
    els.toggleAll.textContent = anyOpen ? '全部收起' : '全部展开';
  }

  function openAll() {
    $$('details.card').forEach(d => { d.open = true; });
    updateToggleText();
  }

  function closeAll() {
    $$('details.card').forEach(d => { d.open = false; });
    updateToggleText();
  }

  function applyFilters() {
    const query = norm(els.search.value);
    const hotOnly = els.hotOnly.checked;
    const unmemOnly = els.unmemOnly.checked;
    let visible = 0;

    $$('.period-section').forEach(section => {
      let count = 0;
      $$('.tl-item', section).forEach(item => {
        const matchPeriod = state.period === 'all' || item.dataset.period === state.period;
        const matchType = state.type === 'all' || item.dataset.types.split(',').includes(state.type);
        const matchHot = !hotOnly || item.dataset.hot === '1';
        const matchUnmem = !unmemOnly || !memorized.has(item.dataset.id);
        const matchQuery = !query || item.dataset.search.includes(query);
        const show = matchPeriod && matchType && matchHot && matchUnmem && matchQuery;
        item.hidden = !show;
        if (show) count += 1;
      });
      section.hidden = count === 0;
      visible += count;
    });

    els.emptyState.hidden = visible !== 0;
    updateToggleText();
  }

  function setPeriod(key, shouldScroll) {
    state.period = key;
    $$('#periodFilter .filter-btn').forEach(btn => {
      const active = btn.dataset.period === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('.period-card').forEach(card => {
      card.classList.toggle('active', card.dataset.period === key);
    });
    applyFilters();

    if (shouldScroll) {
      const target = key === 'all' ? els.timelineWrap : document.getElementById('period-' + key);
      if (target) {
        target.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  function setType(key) {
    state.type = key;
    $$('#typeFilter .filter-btn').forEach(btn => {
      const active = btn.dataset.type === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    applyFilters();
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  function clearFilters() {
    els.search.value = '';
    els.hotOnly.checked = false;
    els.unmemOnly.checked = false;
    state.period = 'all';
    state.type = 'all';
    $$('#periodFilter .filter-btn').forEach(btn => {
      const active = btn.dataset.period === 'all';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    $$('.period-card').forEach(card => card.classList.remove('active'));
    $$('#typeFilter .filter-btn').forEach(btn => {
      const active = btn.dataset.type === 'all';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    applyFilters();
    els.search.focus();
  }

  function bindEvents() {
    document.addEventListener('click', event => {
      const check = event.target.closest('.check');
      if (!check) return;
      event.preventDefault();
      event.stopPropagation();

      const item = check.closest('.tl-item');
      if (!item) return;
      const id = item.dataset.id;
      if (memorized.has(id)) {
        memorized.delete(id);
      } else {
        memorized.add(id);
      }
      saveMemory();
      syncItem(item);
      updateProgress();
      updateToggleText();
    });

    els.periodFilter.addEventListener('click', event => {
      const btn = event.target.closest('.filter-btn');
      if (!btn) return;
      setPeriod(btn.dataset.period, true);
    });

    els.typeFilter.addEventListener('click', event => {
      const btn = event.target.closest('.filter-btn');
      if (!btn) return;
      setType(btn.dataset.type);
    });

    els.periodGrid.addEventListener('click', event => {
      const card = event.target.closest('.period-card');
      if (!card) return;
      setPeriod(card.dataset.period, true);
    });

    let searchTimer = null;
    els.search.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(applyFilters, 90);
    });

    els.hotOnly.addEventListener('change', applyFilters);
    els.unmemOnly.addEventListener('change', applyFilters);

    els.toggleAll.addEventListener('click', () => {
      const anyOpen = $$('details.card').some(d => d.open && !d.closest('.tl-item').hidden);
      if (anyOpen) {
        closeAll();
      } else {
        openAll();
      }
    });

    els.reciteBtn.addEventListener('click', () => {
      const active = document.body.classList.toggle('recite-active');
      if (active) {
        closeAll();
        els.reciteBtn.textContent = '退出背诵';
        showToast('背诵模式：先看标题回忆，再点开核对');
      } else {
        openAll();
        els.reciteBtn.textContent = '背诵模式';
      }
      updateToggleText();
    });

    els.printBtn.addEventListener('click', () => {
      openAll();
      setTimeout(() => window.print(), 80);
    });

    els.resetProgress.addEventListener('click', () => {
      if (!memorized.size) {
        showToast('还没有已背记录');
        return;
      }
      if (window.confirm('确定清空全部背诵进度？')) {
        memorized.clear();
        saveMemory();
        syncChecks();
        applyFilters();
        showToast('背诵进度已重置');
      }
    });

    els.emptyState.addEventListener('click', event => {
      if (event.target.closest('#clearFilters')) clearFilters();
    });

    document.addEventListener('keydown', event => {
      const tag = (event.target.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || event.target.isContentEditable;
      if (event.key === '/' && !typing) {
        event.preventDefault();
        els.search.focus();
      }
      if (event.key === 'Escape' && event.target === els.search) {
        els.search.value = '';
        els.search.blur();
        applyFilters();
      }
    });

    document.addEventListener('toggle', updateToggleText, true);

    window.addEventListener('beforeprint', openAll);

    let scrollTicking = false;
    window.addEventListener('scroll', () => {
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const height = document.documentElement.scrollHeight - window.innerHeight;
        const pct = height > 0 ? Math.min(100, Math.max(0, scrollTop / height * 100)) : 0;
        els.readProgress.style.width = pct + '%';
        els.backTop.classList.toggle('show', scrollTop > 700);
        scrollTicking = false;
      });
    }, { passive: true });

    els.backTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' });
    });
  }

  function init() {
    renderStats();
    renderOverview();
    renderPeriodFilter();
    renderTypeFilter();
    renderTimeline();
    renderTheory();
    renderNumbers();
    renderMnemonic();
    renderConfusions();
    renderTables();
    renderGolden();
    bindEvents();
    syncChecks();
    applyFilters();
    updateToggleText();

    // 支持 #period-new 这类深链接；渲染完成后再定位，避免锚点不存在
    if (location.hash) {
      const hash = location.hash.slice(1);
      const periodKey = hash.startsWith('period-') ? hash.replace('period-', '') : null;
      const jump = target => {
        if (!target) return;
        const top = target.getBoundingClientRect().top + window.scrollY - 118;
        window.scrollTo({ top, behavior: 'auto' });
      };
      if (periodKey && PERIOD_BY_KEY[periodKey]) {
        setPeriod(periodKey, false);
        setTimeout(() => jump(document.getElementById('period-' + periodKey)), 160);
      } else {
        setTimeout(() => jump(document.getElementById(hash)), 160);
      }
    }
  }

  init();
})();
