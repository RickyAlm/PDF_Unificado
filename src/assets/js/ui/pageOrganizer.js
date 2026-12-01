import { renderPageImage } from '../pdf/pdfRenderer.js';
import {
  deprioritizeThumbnail,
  getReadyThumbnail,
  prioritizeThumbnail,
  requestThumbnail
} from '../pdf/thumbnailQueue.js';

// Começa a desenhar um pouco antes de a página aparecer na tela
const PRELOAD_MARGIN = '300px 0px';
const PREVIEW_WIDTH = 1100;

export function initPageOrganizer(organizeBtn, modalElement, organizerGrid, applyBtn, resetBtn, handlers) {
  const bootstrapModal = new bootstrap.Modal(modalElement);
  const previewModalElement = document.getElementById('pagePreviewModal');
  const previewModal = new bootstrap.Modal(previewModalElement);
  const previewImage = document.getElementById('pagePreviewImage');
  const previewTitle = document.getElementById('pagePreviewTitle');
  const previewPrevBtn = document.getElementById('pagePreviewPrevBtn');
  const previewNextBtn = document.getElementById('pagePreviewNextBtn');
  const cardsById = new Map();
  const previewCache = new Map();
  let workingPages = [];
  let initialPagesSnapshot = [];
  let previewPageId = null;

  // A posição na tela só define a prioridade. Cada cartão recebe a miniatura assim que ela fica pronta.
  const visibilityObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      const page = initialPagesSnapshot.find(({ id }) => id === Number(target.dataset.id));

      if (!page) {
        return;
      }

      const updatePriority = isIntersecting ? prioritizeThumbnail : deprioritizeThumbnail;
      updatePriority(page.fileRef, page.sourcePageIndex);
    });
  }, { root: modalElement.querySelector('.modal-body'), rootMargin: PRELOAD_MARGIN });

  // Mostra as páginas na ordem atual, reaproveitando os cartões já criados
  function renderGrid() {
    organizerGrid.replaceChildren(...workingPages.map(page => cardsById.get(page.id)));
    updateGridState();
  }

  function updateGridState() {
    applyBtn.disabled = workingPages.length === 0;
    refreshGridOrderLabels();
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

  organizeBtn.addEventListener('click', () => {
    initialPagesSnapshot = handlers.getOrganizerPages();
    workingPages = [...initialPagesSnapshot];
    workingPages.forEach(page => cardsById.set(page.id, createCard(page)));
    renderGrid();
    cardsById.forEach(card => visibilityObserver.observe(card));
    bootstrapModal.show();
  });

  resetBtn.addEventListener('click', () => {
    if (initialPagesSnapshot.length === 0) {
      return;
    }

    workingPages = [...initialPagesSnapshot];
    renderGrid();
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

      cardsById.get(pageId).remove();
      updateGridState();

      // Permite remover várias páginas seguidas pelo teclado
      const nextCard = organizerGrid.children[Math.min(pageIndex, workingPages.length - 1)];
      nextCard?.querySelector('.organizer-remove-btn').focus({ preventScroll: true });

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
    visibilityObserver.disconnect();
    initialPagesSnapshot.forEach(page => deprioritizeThumbnail(page.fileRef, page.sourcePageIndex));
    workingPages = [];
    initialPagesSnapshot = [];
    previewPageId = null;
    cardsById.clear();
    previewCache.clear();
    organizerGrid.replaceChildren();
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

      // Enquanto esta página era desenhada, a pessoa abriu outra ou fechou a tela
      if (previewPageId !== page.id) {
        return;
      }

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

function createCard(page) {
  const card = document.createElement('article');
  card.className = 'organizer-card';
  card.dataset.id = page.id;

  // Só o HTML fixo entra aqui. O nome do arquivo é inserido como texto, nunca como HTML.
  card.innerHTML = `
    <div class="organizer-thumb is-loading">
      <button type="button" class="organizer-expand-btn" data-id="${page.id}" aria-label="Ampliar página"><i class="fas fa-expand" aria-hidden="true"></i></button>
      <button type="button" class="organizer-remove-btn" data-id="${page.id}" aria-label="Remover página"><i class="fas fa-trash-alt" aria-hidden="true"></i></button>
      <img class="organizer-thumb-image" draggable="false" hidden>
    </div>
    <div class="organizer-meta">
      <span class="organizer-order-badge"></span>
      <span class="organizer-page-source"></span>
      <span class="organizer-page-index">Página original: ${page.sourcePageIndex + 1}</span>
    </div>
  `;

  const source = card.querySelector('.organizer-page-source');
  source.textContent = page.fileLabel;
  source.title = page.fileLabel;
  card.querySelector('img').alt = `${page.fileLabel}, página ${page.sourcePageIndex + 1}`;

  const readyThumbnail = getReadyThumbnail(page.fileRef, page.sourcePageIndex);
  if (readyThumbnail) {
    setThumbnail(card, readyThumbnail);
  } else {
    showThumbnailWhenReady(card, page);
  }

  return card;
}

async function showThumbnailWhenReady(card, page) {
  try {
    setThumbnail(card, await requestThumbnail(page.fileRef, page.sourcePageIndex));
  } catch (error) {
    console.warn('Não foi possível gerar a miniatura da página:', error);
    card.querySelector('.organizer-thumb').classList.replace('is-loading', 'is-unavailable');
  }
}

function setThumbnail(card, source) {
  const image = card.querySelector('img');
  image.src = source;
  image.hidden = false;
  card.querySelector('.organizer-thumb').classList.remove('is-loading');
}
