import { initPageDrop } from '../ui/dragAndDrop.js';
import { initFileManagement } from '../ui/fileManagement.js';
import { initPagination } from '../ui/pagination.js';
import { initPDFMerger } from '../pdf/pdfMerger.js';
import { initModeSelector } from '../ui/modeSelector.js';
import { initImageConverter } from '../image/imageToPdf.js';
import { initPageOrganizer } from '../ui/pageOrganizer.js';
import { createWorkspace } from '../ui/workspace.js';

(() => {
  initPagination();

  // ─── Juntar PDFs ────────────────────────────────────────────────────────
  const mergeBtn = document.getElementById('mergeBtn');
  const mergeWorkspace = createWorkspace(document.getElementById('mergeTool'));
  const { addFiles, getFiles, getPages, getOrganizerPages, applyPageOrder } = initFileManagement(
    document.getElementById('pdfInput'),
    document.getElementById('fileNames'),
    mergeBtn,
    mergeWorkspace
  );

  initPDFMerger(getFiles, getPages, mergeBtn, mergeWorkspace);
  initPageOrganizer(
    document.getElementById('organizePagesBtn'),
    document.getElementById('pageOrganizerModal'),
    document.getElementById('organizerGrid'),
    document.getElementById('applyPageOrderBtn'),
    document.getElementById('resetPageOrderBtn'),
    { getOrganizerPages, applyPageOrder }
  );

  // ─── Imagens para PDF ───────────────────────────────────────────────────
  const { addImages } = initImageConverter(
    document.getElementById('imageInput'),
    document.getElementById('imageFileNames'),
    document.getElementById('convertBtn'),
    createWorkspace(document.getElementById('imageTool'))
  );

  // ─── Navegação e arquivos soltos na página ──────────────────────────────
  const { isMergeActive } = initModeSelector();

  initPageDrop(document.getElementById('dropOverlay'), {
    getMessage: () => isMergeActive() ? 'Solte seus PDFs aqui' : 'Solte suas imagens aqui',
    onDrop: (files) => isMergeActive() ? addFiles(files) : addImages(files)
  });
})();
