/**
 * fileManagement.js
 * Guarda os PDFs escolhidos e a ordem das páginas do arquivo final.
 */

import { releaseDocument } from '../pdf/pdfRenderer.js';
import { discardThumbnails, prefetchThumbnails, prioritizeThumbnail, requestThumbnail } from '../pdf/thumbnailQueue.js';
import { formatFileSize, pluralize } from '../utils/index.js';
import { createFileList, moveItem } from './fileList.js';
import { hideLoading, showLoading } from './loading.js';

const ACCEPTED_PDF_TYPES = ['application/pdf'];

export function initFileManagement(pdfInput, fileNames, mergeBtn, workspace) {
  let filesArray = [];
  let pagesArray = [];
  let pageIdCounter = 0;
  const originalPageCounts = new WeakMap();
  const organizePagesBtn = document.getElementById('organizePagesBtn');
  const filesSummary = document.getElementById('filesSummary');
  const customOrderNote = document.getElementById('customOrderNote');
  const mergeBtnLabel = document.getElementById('mergeBtnLabel');

  const fileList = createFileList(fileNames, {
    icon: 'fa-file-pdf',
    getDetails,
    getThumbnail,
    onMove: moveFile,
    onRemove: removeFile
  });

  function getDetails(file) {
    const total = originalPageCounts.get(file);
    const selected = pagesArray.filter(page => page.fileRef === file).length;
    const pages = selected === total
      ? pluralize(total, 'página', 'páginas')
      : `${selected} de ${pluralize(total, 'página', 'páginas')}`;

    return `${pages} · ${formatFileSize(file.size)}`;
  }

  function getThumbnail(file) {
    const thumbnail = requestThumbnail(file, 0);
    prioritizeThumbnail(file, 0);
    return thumbnail;
  }

  function releaseFile(file) {
    discardThumbnails(file);
    releaseDocument(file);
  }

  // Verdadeiro quando o organizador deixou as páginas fora da ordem dos arquivos
  function hasCustomOrder() {
    return pagesArray.some((page, index) => {
      const previous = pagesArray[index - 1];
      return previous && (page.sourceFileIndex < previous.sourceFileIndex
        || (page.sourceFileIndex === previous.sourceFileIndex && page.sourcePageIndex < previous.sourcePageIndex));
    });
  }

  function update() {
    fileList.render(filesArray);
    filesSummary.textContent = `${pluralize(filesArray.length, 'arquivo', 'arquivos')} · ${pluralize(pagesArray.length, 'página', 'páginas')}`;
    mergeBtnLabel.textContent = filesArray.length > 1 ? `Juntar ${filesArray.length} PDFs` : 'Gerar PDF';
    customOrderNote.hidden = !hasCustomOrder();
    mergeBtn.disabled = pagesArray.length === 0;
    organizePagesBtn.disabled = pagesArray.length === 0;
    workspace.showFiles(filesArray.length > 0);
  }

  function moveFile(oldIndex, newIndex) {
    moveItem(filesArray, oldIndex, newIndex);
    pagesArray = filesArray.flatMap((file, fileIndex) =>
      pagesArray
        .filter(page => page.fileRef === file)
        .map(page => ({ ...page, sourceFileIndex: fileIndex }))
    );
    update();
  }

  function removeFile(index) {
    const [removedFile] = filesArray.splice(index, 1);
    pagesArray = pagesArray
      .filter(page => page.fileRef !== removedFile)
      .map(page => ({
        ...page,
        sourceFileIndex: filesArray.indexOf(page.fileRef)
      }));

    releaseFile(removedFile);
    update();
  }

  function clearFiles() {
    filesArray.forEach(releaseFile);
    filesArray = [];
    pagesArray = [];
    update();
  }

  async function addFiles(files) {
    const incomingFiles = Array.from(files);
    const validFiles = incomingFiles.filter(isValidPdf);
    const rejectedCount = incomingFiles.length - validFiles.length;
    const unreadableFiles = [];

    if (validFiles.length > 0) {
      await showLoading(validFiles.length === 1 ? 'Abrindo seu PDF…' : 'Abrindo seus PDFs…');

      for (const file of validFiles) {
        try {
          await addFile(file);
        } catch (error) {
          console.error('Erro ao carregar PDF:', error);
          unreadableFiles.push(file.name);
        }
      }

      update();
      hideLoading();
    }

    showAddErrors(rejectedCount, unreadableFiles);
  }

  // O arquivo e suas páginas só entram na lista depois que a leitura dá certo
  async function addFile(file) {
    const pdfDoc = await PDFLib.PDFDocument.load(await file.arrayBuffer());
    const pageCount = pdfDoc.getPageCount();
    const sourceFileIndex = filesArray.length;

    filesArray.push(file);
    originalPageCounts.set(file, pageCount);

    for (let sourcePageIndex = 0; sourcePageIndex < pageCount; sourcePageIndex++) {
      pagesArray.push({
        id: pageIdCounter++,
        sourceFileIndex,
        sourcePageIndex,
        fileLabel: file.name,
        fileRef: file
      });
    }

    // Adianta as miniaturas para o organizador já abrir com elas prontas
    prefetchThumbnails(file, pageCount);
  }

  function showAddErrors(rejectedCount, unreadableFiles) {
    const messages = [];

    if (rejectedCount > 0) {
      messages.push(`${pluralize(rejectedCount, 'arquivo não é PDF e foi ignorado', 'arquivos não são PDF e foram ignorados')}.`);
    }

    if (unreadableFiles.length > 0) {
      messages.push(`Não foi possível abrir: ${unreadableFiles.join(', ')}. Verifique se há arquivos corrompidos ou protegidos por senha.`);
    }

    if (messages.length > 0) {
      showThemedSwal({
        icon: 'warning',
        title: 'Alguns arquivos não foram adicionados',
        text: messages.join(' ')
      });
    }
  }

  function isValidPdf(file) {
    return ACCEPTED_PDF_TYPES.includes(file.type) || file.name.toLowerCase().endsWith('.pdf');
  }

  pdfInput.addEventListener('change', () => {
    addFiles(pdfInput.files);
    // Permite escolher o mesmo arquivo de novo
    pdfInput.value = '';
  });

  workspace.onClear(clearFiles);

  return {
    addFiles,
    getFiles: () => filesArray,
    getPages: () => pagesArray.map(({ sourceFileIndex, sourcePageIndex, fileLabel }) => ({ sourceFileIndex, sourcePageIndex, fileLabel })),
    getOrganizerPages: () => pagesArray.map(page => ({ ...page })),
    applyPageOrder: (orderedIds) => {
      const orderMap = new Map(pagesArray.map(page => [page.id, page]));
      pagesArray = orderedIds.map(id => orderMap.get(id)).filter(Boolean);
      update();
    }
  };
}
