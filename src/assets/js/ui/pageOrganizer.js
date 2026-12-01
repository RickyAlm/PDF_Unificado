import { renderPageImage } from '../pdf/pdfRenderer.js';
import { hideLoading, showLoading } from './loading.js';

const THUMBNAIL_WIDTH = 180;
const PREVIEW_WIDTH = 1100;

export function initPageOrganizer(organizeBtn, modalElement, organizerGrid, applyBtn, resetBtn, handlers) {
  const bootstrapModal = new bootstrap.Modal(modalElement);
  const previewModalElement = document.getElementById('pagePreviewModal');
  const previewModal = new bootstrap.Modal(previewModalElement);
  const previewImage = document.getElementById('pagePreviewImage');
  const previewTitle = document.getElementById('pagePreviewTitle');
  const previewPrevBtn = document.getElementById('pagePreviewPrevBtn');
  const previewNextBtn = document.getElementById('pagePreviewNextBtn');
  const thumbnailCache = new Map();
  const previewCache = new Map();
  let workingPages = [];
  let initialPagesSnapshot = [];
  let previewPageId = null;

  function updateApplyState() {
    applyBtn.disabled = workingPages.length === 0;
  }

  if (window.Sortable) {
    new window.Sortable(organizerGrid, {
      animation: 0,
      swapThreshold: 0.74,
      invertSwap: true,
      invertedSwapThreshold: 0.82,
      fallbackTolerance: 3,
      forceFallback: true,
      fallbackOnBody: true,
      fallbackClass: 'organizer-fallback-shadow',
      scroll: false,
      scrollSensitivity: 180,
      scrollSpeed: 40,
      bubbleScroll: true,
      emptyInsertThreshold: 20,
      dragoverBubble: true,
      chosenClass: 'organizer-chosen',
      dragClass: 'organizer-dragging',
      ghostClass: 'organizer-ghost',
      onEnd(evt) {
        const moved = workingPages[evt.oldIndex];
        workingPages.splice(evt.oldIndex, 1);
        workingPages.splice(evt.newIndex, 0, moved);
        refreshGridOrderLabels();
      }
    });
  }

  organizeBtn.addEventListener('click', async () => {
    await showLoading('Preparando as páginas…');

    try {
      workingPages = handlers.getOrganizerPages().map(page => ({ ...page }));
      initialPagesSnapshot = workingPages.map(page => ({ ...page }));
      await renderGrid(organizerGrid, workingPages, thumbnailCache);
      updateApplyState();
      hideLoading();
      bootstrapModal.show();
    } catch (error) {
      hideLoading();
      console.error('Erro ao abrir organizador de paginas:', error);
      showThemedSwal({
        icon: 'error',
        title: 'Não foi possível abrir as páginas',
        text: 'Tente de novo em alguns instantes.'
      });
    }
  });

  resetBtn.addEventListener('click', async () => {
    if (initialPagesSnapshot.length === 0) {
      return;
    }

    workingPages = initialPagesSnapshot.map(page => ({ ...page }));
    await renderGrid(organizerGrid, workingPages, thumbnailCache);
    updateApplyState();
  });

  organizerGrid.addEventListener('click', async (event) => {
    const removeBtn = event.target.closest('.organizer-remove-btn');
    if (removeBtn) {
      const pageId = Number.parseInt(removeBtn.dataset.id, 10);
      const pageIndex = workingPages.findIndex(page => page.id === pageId);

      if (pageIndex < 0) {
        return;
      }

      const [removedPage] = workingPages.splice(pageIndex, 1);

      if (previewPageId === removedPage.id) {
        previewModal.hide();
      }

      await renderGrid(organizerGrid, workingPages, thumbnailCache);
      updateApplyState();

      if (workingPages.length === 0) {
        showThemedSwal({
          icon: 'info',
          title: 'Todas as páginas foram removidas',
          text: 'Clique em Desfazer alterações para recuperá-las.'
        });
      }

      return;
    }

    const expandBtn = event.target.closest('.organizer-expand-btn');
    if (!expandBtn) {
      return;
    }

    const pageId = Number.parseInt(expandBtn.dataset.id, 10);
    await openPreview(pageId);
  });

  applyBtn.addEventListener('click', () => {
    if (workingPages.length === 0) {
      showThemedSwal({
        icon: 'warning',
        title: 'Nenhuma página selecionada',
        text: 'Mantenha pelo menos uma página ou clique em Desfazer alterações.'
      });
      return;
    }

    const orderedIds = workingPages.map(page => page.id);
    handlers.applyPageOrder(orderedIds);
    bootstrapModal.hide();
  });

  modalElement.addEventListener('hidden.bs.modal', () => {
    workingPages = [];
    initialPagesSnapshot = [];
    previewPageId = null;
    updateApplyState();
    organizerGrid.innerHTML = '';
  });

  previewModalElement.addEventListener('hidden.bs.modal', () => {
    previewPageId = null;
    previewImage.src = '';
  });

  previewPrevBtn.addEventListener('click', async () => {
    await movePreview(-1);
  });

  previewNextBtn.addEventListener('click', async () => {
    await movePreview(1);
  });

  async function movePreview(direction) {
    if (previewPageId === null || workingPages.length === 0) {
      return;
    }

    const currentIndex = workingPages.findIndex(page => page.id === previewPageId);
    if (currentIndex < 0) {
      return;
    }

    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= workingPages.length) {
      return;
    }

    await openPreview(workingPages[nextIndex].id);
  }

  async function openPreview(pageId) {
    const pageIndex = workingPages.findIndex(page => page.id === pageId);
    if (pageIndex < 0) {
      return;
    }

    const page = workingPages[pageIndex];
    previewPageId = page.id;
    previewTitle.textContent = `${page.fileLabel} · página ${page.sourcePageIndex + 1}`;
    previewImage.alt = previewTitle.textContent;

    previewPrevBtn.disabled = pageIndex === 0;
    previewNextBtn.disabled = pageIndex === workingPages.length - 1;

    const cacheKey = page.id;
    if (previewCache.has(cacheKey)) {
      previewImage.src = previewCache.get(cacheKey);
      previewModal.show();
      return;
    }

    previewImage.src = '';

    try {
      const previewData = await renderPageImage(page.fileRef, page.sourcePageIndex, PREVIEW_WIDTH);
      previewCache.set(cacheKey, previewData);
      previewImage.src = previewData;
      previewModal.show();
    } catch (error) {
      console.error('Erro ao abrir preview da pagina:', error);
      showThemedSwal({
        icon: 'error',
        title: 'Não foi possível ampliar a página',
        text: 'Tente de novo em alguns instantes.'
      });
    }
  }

  function refreshGridOrderLabels() {
    organizerGrid.querySelectorAll('.organizer-order-badge').forEach((badge, index) => {
      badge.textContent = `Página ${index + 1}`;
    });
  }
}

async function renderGrid(container, pages, thumbnailCache) {
  container.innerHTML = '';

  for (const [index, page] of pages.entries()) {
    const card = document.createElement('article');
    card.className = 'organizer-card';
    card.dataset.id = page.id;

    const thumb = document.createElement('div');
    thumb.className = 'organizer-thumb';

    const expandBtn = document.createElement('button');
    expandBtn.type = 'button';
    expandBtn.className = 'organizer-expand-btn';
    expandBtn.dataset.id = String(page.id);
    expandBtn.innerHTML = '<i class="fas fa-expand"></i>';
    expandBtn.setAttribute('aria-label', 'Ampliar página');
    thumb.appendChild(expandBtn);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'organizer-remove-btn';
    removeBtn.dataset.id = String(page.id);
    removeBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
    removeBtn.setAttribute('aria-label', 'Remover página');
    thumb.appendChild(removeBtn);

    const img = document.createElement('img');
    img.alt = `${page.fileLabel}, página ${page.sourcePageIndex + 1}`;
    img.loading = 'lazy';
    img.className = 'organizer-thumb-image';
    thumb.appendChild(img);

    const meta = document.createElement('div');
    meta.className = 'organizer-meta';
    meta.innerHTML = `
      <span class="organizer-order-badge">Página ${index + 1}</span>
      <span class="organizer-page-source"></span>
      <span class="organizer-page-index">Página original: ${page.sourcePageIndex + 1}</span>
    `;
    meta.querySelector('.organizer-page-source').textContent = page.fileLabel;
    meta.querySelector('.organizer-page-source').title = page.fileLabel;

    card.appendChild(thumb);
    card.appendChild(meta);
    container.appendChild(card);

    try {
      const cacheKey = page.id;
      if (thumbnailCache.has(cacheKey)) {
        img.src = thumbnailCache.get(cacheKey);
        continue;
      }

      const thumbnail = await renderPageImage(page.fileRef, page.sourcePageIndex, THUMBNAIL_WIDTH);
      thumbnailCache.set(cacheKey, thumbnail);
      img.src = thumbnail;
    } catch {
      img.alt = 'Miniatura indisponível';
    }
  }
}
