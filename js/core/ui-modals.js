/**
 * Flowscribe - Shared UI Modals & Local Document Archive Drawer
 * Provides theme-aware confirm dialogs (replacing native window.confirm)
 * and a slide-over local document archive drawer across all 3 editions.
 */

(function () {
  window.MDCore = window.MDCore || {};

  let activeConfirmResolve = null;
  let confirmLastFocus = null;

  function ensureConfirmModal() {
    let backdrop = document.getElementById('fsConfirmModal');
    if (backdrop) return backdrop;

    backdrop = document.createElement('div');
    backdrop.id = 'fsConfirmModal';
    backdrop.className = 'fs-modal-backdrop hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'fsConfirmTitle');

    const card = document.createElement('div');
    card.className = 'fs-modal-card';

    const header = document.createElement('div');
    header.className = 'fs-modal-header';

    const titleEl = document.createElement('h3');
    titleEl.id = 'fsConfirmTitle';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fs-modal-close';
    closeBtn.setAttribute('aria-label', 'Luk dialog');
    closeBtn.textContent = '×';

    header.appendChild(titleEl);
    header.appendChild(closeBtn);

    const body = document.createElement('div');
    body.className = 'fs-modal-body';
    const msgEl = document.createElement('p');
    msgEl.id = 'fsConfirmMessage';
    body.appendChild(msgEl);

    const footer = document.createElement('div');
    footer.className = 'fs-modal-footer';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.id = 'fsConfirmCancel';
    cancelBtn.className = 'fs-btn fs-btn-secondary';

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.id = 'fsConfirmOk';
    okBtn.className = 'fs-btn fs-btn-primary';

    footer.appendChild(cancelBtn);
    footer.appendChild(okBtn);

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(footer);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    function finish(result) {
      backdrop.classList.add('hidden');
      const resolve = activeConfirmResolve;
      activeConfirmResolve = null;
      if (confirmLastFocus && typeof confirmLastFocus.focus === 'function') {
        confirmLastFocus.focus();
      }
      confirmLastFocus = null;
      if (typeof resolve === 'function') resolve(result);
    }

    closeBtn.addEventListener('click', () => finish(false));
    cancelBtn.addEventListener('click', () => finish(false));
    okBtn.addEventListener('click', () => finish(true));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish(false);
    });

    backdrop._finishConfirm = finish;
    return backdrop;
  }

  /**
   * Show an accessible, theme-aware confirmation modal
   */
  function showConfirm({
    title = 'Bekræft handling',
    message = 'Er du sikker?',
    confirmLabel = 'Bekræft',
    cancelLabel = 'Annuller',
    danger = false
  } = {}) {
    if (activeConfirmResolve) {
      const existing = document.getElementById('fsConfirmModal');
      if (existing && existing._finishConfirm) existing._finishConfirm(false);
    }

    const backdrop = ensureConfirmModal();
    const titleEl = document.getElementById('fsConfirmTitle');
    const msgEl = document.getElementById('fsConfirmMessage');
    const cancelBtn = document.getElementById('fsConfirmCancel');
    const okBtn = document.getElementById('fsConfirmOk');

    titleEl.textContent = title;
    msgEl.textContent = message;
    cancelBtn.textContent = cancelLabel;
    okBtn.textContent = confirmLabel;

    okBtn.classList.toggle('fs-btn-danger', !!danger);
    okBtn.classList.toggle('fs-btn-primary', !danger);

    confirmLastFocus = document.activeElement;
    backdrop.classList.remove('hidden');

    return new Promise((resolve) => {
      activeConfirmResolve = resolve;
      setTimeout(() => okBtn.focus(), 10);
    });
  }

  function formatDocDate(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return d.toLocaleDateString('da-DK', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ' ' + d.toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function countWords(doc) {
    const combined = `${doc.title || ''} ${doc.body || ''}`.trim();
    if (!combined) return 0;
    return combined.split(/\s+/).filter(Boolean).length;
  }

  /**
   * Initialize the slide-over Local Document Archive Drawer
   */
  function initDocumentsDrawer({
    triggerBtnId = 'btnDocsDrawer',
    getFields,
    setFields,
    onDocumentChanged,
    showToast
  } = {}) {
    const Storage = window.MDCore.Storage;
    if (!Storage) return null;

    let drawerBackdrop = document.getElementById('fsDocsDrawer');
    if (!drawerBackdrop) {
      drawerBackdrop = document.createElement('div');
      drawerBackdrop.id = 'fsDocsDrawer';
      drawerBackdrop.className = 'fs-drawer-backdrop hidden';
      drawerBackdrop.setAttribute('role', 'dialog');
      drawerBackdrop.setAttribute('aria-modal', 'true');
      drawerBackdrop.setAttribute('aria-label', 'Dokumentarkiv');

      const panel = document.createElement('aside');
      panel.className = 'fs-drawer-panel';

      const header = document.createElement('div');
      header.className = 'fs-drawer-header';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'fs-drawer-title-wrap';
      const heading = document.createElement('h2');
      heading.textContent = 'Dokumenter';
      const countBadge = document.createElement('span');
      countBadge.id = 'fsDocsCount';
      countBadge.className = 'fs-docs-count';
      titleWrap.appendChild(heading);
      titleWrap.appendChild(countBadge);

      const headerActions = document.createElement('div');
      headerActions.className = 'fs-drawer-header-actions';

      const newBtn = document.createElement('button');
      newBtn.type = 'button';
      newBtn.id = 'fsBtnNewDoc';
      newBtn.className = 'fs-btn fs-btn-primary fs-btn-sm';
      newBtn.textContent = '+ Nyt dokument';

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.id = 'fsBtnCloseDocs';
      closeBtn.className = 'fs-modal-close';
      closeBtn.setAttribute('aria-label', 'Luk dokumentarkiv');
      closeBtn.textContent = '×';

      headerActions.appendChild(newBtn);
      headerActions.appendChild(closeBtn);
      header.appendChild(titleWrap);
      header.appendChild(headerActions);

      const searchWrap = document.createElement('div');
      searchWrap.className = 'fs-drawer-search';
      const searchInput = document.createElement('input');
      searchInput.type = 'search';
      searchInput.id = 'fsDocsSearch';
      searchInput.placeholder = 'Søg i dokumenter...';
      searchInput.setAttribute('aria-label', 'Søg i dokumenter');
      searchWrap.appendChild(searchInput);

      const listEl = document.createElement('div');
      listEl.id = 'fsDocsList';
      listEl.className = 'fs-docs-list';
      listEl.setAttribute('role', 'list');

      panel.appendChild(header);
      panel.appendChild(searchWrap);
      panel.appendChild(listEl);
      drawerBackdrop.appendChild(panel);
      document.body.appendChild(drawerBackdrop);
    }

    const searchInput = document.getElementById('fsDocsSearch');
    const listEl = document.getElementById('fsDocsList');
    const countBadge = document.getElementById('fsDocsCount');
    const newBtn = document.getElementById('fsBtnNewDoc');
    const closeBtn = document.getElementById('fsBtnCloseDocs');
    const triggerBtn = document.getElementById(triggerBtnId);
    let lastFocus = null;

    function persistCurrentFields() {
      if (typeof getFields === 'function') {
        const data = getFields();
        if (data) Storage.saveDraft(data);
      }
    }

    function syncCountBadges() {
      const total = Storage.listDocuments().length;
      countBadge.textContent = String(total);
      document.querySelectorAll('.js-docs-count').forEach((el) => {
        el.textContent = String(total);
      });
    }

    function renderList() {
      const docs = Storage.listDocuments();
      const activeId = Storage.getActiveDocumentId();
      const query = (searchInput.value || '').trim().toLowerCase();

      syncCountBadges();

      const filtered = query
        ? docs.filter(d =>
            (d.title || '').toLowerCase().includes(query) ||
            (d.categories || '').toLowerCase().includes(query) ||
            (d.body || '').toLowerCase().includes(query)
          )
        : docs;

      listEl.textContent = '';

      if (filtered.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'fs-docs-empty';
        empty.textContent = 'Ingen dokumenter matcher din søgning.';
        listEl.appendChild(empty);
        return;
      }

      filtered.forEach((doc) => {
        const isActive = doc.id === activeId;
        const item = document.createElement('div');
        item.className = 'fs-doc-item' + (isActive ? ' active' : '');
        item.setAttribute('role', 'listitem');

        const mainBtn = document.createElement('button');
        mainBtn.type = 'button';
        mainBtn.className = 'fs-doc-select';
        mainBtn.setAttribute('aria-current', isActive ? 'true' : 'false');

        const titleRow = document.createElement('div');
        titleRow.className = 'fs-doc-title-row';

        const titleSpan = document.createElement('span');
        titleSpan.className = 'fs-doc-title';
        titleSpan.textContent = (doc.title || '').trim() || 'Unavngivet dokument';
        titleRow.appendChild(titleSpan);

        if (isActive) {
          const activeTag = document.createElement('span');
          activeTag.className = 'fs-doc-active-badge';
          activeTag.textContent = 'Aktiv';
          titleRow.appendChild(activeTag);
        }

        const metaRow = document.createElement('div');
        metaRow.className = 'fs-doc-meta';
        metaRow.textContent = `${countWords(doc)} ord • ${formatDocDate(doc.updatedAt)}`;

        mainBtn.appendChild(titleRow);
        mainBtn.appendChild(metaRow);

        mainBtn.addEventListener('click', () => {
          if (!isActive) {
            persistCurrentFields();
            const switched = Storage.switchDocument(doc.id);
            if (switched && typeof setFields === 'function') {
              setFields(switched);
            }
            if (typeof onDocumentChanged === 'function') {
              onDocumentChanged();
            }
            if (typeof showToast === 'function') {
              showToast(`Skiftede til "${(switched && switched.title) ? switched.title : 'Unavngivet dokument'}"`, 'file-text');
            }
          }
          closeDrawer();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'fs-doc-delete';
        delBtn.setAttribute('aria-label', `Slet dokument ${(doc.title || 'Unavngivet dokument')}`);
        delBtn.setAttribute('title', 'Slet dokument');
        delBtn.textContent = '✕';

        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const label = (doc.title || '').trim() || 'Unavngivet dokument';
          const ok = await showConfirm({
            title: 'Slet dokument',
            message: `Er du sikker på, at du vil slette "${label}"? Handlingen kan ikke fortrydes.`,
            confirmLabel: 'Slet',
            cancelLabel: 'Annuller',
            danger: true
          });
          if (!ok) return;

          const nextActive = Storage.deleteDocument(doc.id);
          if (isActive && nextActive && typeof setFields === 'function') {
            setFields(nextActive);
          }
          if (typeof onDocumentChanged === 'function') {
            onDocumentChanged();
          }
          if (typeof showToast === 'function') {
            showToast('Dokument slettet', 'trash-2');
          }
          renderList();
        });

        item.appendChild(mainBtn);
        item.appendChild(delBtn);
        listEl.appendChild(item);
      });
    }

    function openDrawer() {
      persistCurrentFields();
      lastFocus = document.activeElement;
      searchInput.value = '';
      renderList();
      drawerBackdrop.classList.remove('hidden');
      setTimeout(() => searchInput.focus(), 10);
    }

    function closeDrawer() {
      drawerBackdrop.classList.add('hidden');
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus();
      }
      lastFocus = null;
    }

    function createNewDocument(closeAfter = true) {
      persistCurrentFields();
      const created = Storage.createDocument({ title: '', categories: '', body: '' });
      if (typeof setFields === 'function') {
        setFields(created);
      }
      if (typeof onDocumentChanged === 'function') {
        onDocumentChanged();
      }
      syncCountBadges();
      if (closeAfter) closeDrawer();
      const titleEl = document.getElementById('docTitle');
      if (titleEl) titleEl.focus();
      if (typeof showToast === 'function') {
        showToast('Nyt dokument oprettet', 'file-plus');
      }
    }

    document.querySelectorAll(`#${triggerBtnId}, [data-open-docs]`).forEach((btn) => {
      btn.addEventListener('click', openDrawer);
    });
    const quickNewBtn = document.getElementById('btnNewDocQuick');
    if (quickNewBtn) {
      quickNewBtn.addEventListener('click', () => createNewDocument(false));
    }
    closeBtn.addEventListener('click', closeDrawer);
    drawerBackdrop.addEventListener('click', (e) => {
      if (e.target === drawerBackdrop) closeDrawer();
    });
    searchInput.addEventListener('input', renderList);

    newBtn.addEventListener('click', () => createNewDocument(true));

    syncCountBadges();

    return {
      open: openDrawer,
      close: closeDrawer,
      refresh: renderList
    };
  }

  // Global Escape handler for Confirm Modal & Docs Drawer
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const confirmModal = document.getElementById('fsConfirmModal');
    if (confirmModal && !confirmModal.classList.contains('hidden')) {
      e.stopImmediatePropagation();
      if (confirmModal._finishConfirm) confirmModal._finishConfirm(false);
      return;
    }
    const docsDrawer = document.getElementById('fsDocsDrawer');
    if (docsDrawer && !docsDrawer.classList.contains('hidden')) {
      e.stopImmediatePropagation();
      docsDrawer.classList.add('hidden');
    }
  }, true);

  window.MDCore.UI = {
    showConfirm,
    initDocumentsDrawer
  };
})();
