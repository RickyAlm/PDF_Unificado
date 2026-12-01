import {
  addCustomDate,
  addPageNumbers,
  addPersonalCustomDate,
  addPersonalCustomVersion,
  addPersonalPageNumbers,
  getProcessingSettings,
  loadOverlayFont,
  loadPersonalFont,
  OVERLAY_STYLES
} from '../ui/pagination.js';
import { hideLoading, showLoading } from '../ui/loading.js';
import { validateFileName, formatFileName } from '../utils/index.js';

export function initPDFMerger(getFiles, getPages, mergeBtn, workspace) {
  mergeBtn.addEventListener('click', async () => {
    const inputFiles = getFiles();
    const selectedPages = getPages();
    const pdfNameInput = document.getElementById('pdfName');
    const settings = getProcessingSettings();

    if (!validateFileName(pdfNameInput.value.trim())) {
      showInvalidNameAlert();
      return;
    }

    const pdfName = formatFileName(pdfNameInput.value.trim());

    if (inputFiles.length < 1 || selectedPages.length < 1) {
      showNoFilesAlert();
      return;
    }

    if (settings.skipPaginationError) {
      showInvalidPageListAlert('Páginas sem numeração inválidas', settings.skipPaginationError);
      return;
    }

    if (settings.skipCustomDateError) {
      showInvalidPageListAlert('Páginas sem data inválidas', settings.skipCustomDateError);
      return;
    }

    if (settings.skipCustomVersionError) {
      showInvalidPageListAlert('Páginas sem versão inválidas', settings.skipCustomVersionError);
      return;
    }

    try {
      await showLoading('Juntando seus PDFs…');

      const { mergedPdfBytes, totalPages } = await processPDFs(
        inputFiles,
        selectedPages,
        settings
      );

      hideLoading();
      workspace.showResult({ bytes: mergedPdfBytes, fileName: pdfName, pageCount: totalPages });
    } catch (error) {
      hideLoading();
      handleMergeError(error);
    }
  });

  async function processPDFs(files, selectedPages, settings) {
    const mergedPdf = await PDFLib.PDFDocument.create();
    let currentPageNumber = 0;
    const totalPages = selectedPages.length;
    const sourceDocCache = new Map();
    const skipPages = settings.skipPaginationPages;
    // Páginas puladas não entram na contagem: o total considera só as que serão numeradas
    let numberedPageCount = 0;
    const numberedTotal = Array.from({ length: totalPages }, (_, index) => index + 1)
      .filter(pageNumber => !skipPages.has(pageNumber)).length;

    const font = await loadOverlayFont(mergedPdf);
    const usePersonalPagination = settings.shouldPaginate && settings.overlayStyle === OVERLAY_STYLES.PERSONAL;
    const usePersonalDate = settings.shouldApplyCustomDate && settings.overlayStyle === OVERLAY_STYLES.PERSONAL;
    const usePersonalFont = usePersonalPagination || usePersonalDate || settings.shouldApplyCustomVersion;
    const personalFont = usePersonalFont ? await loadPersonalFont(mergedPdf) : null;

    for (const pageRef of selectedPages) {
      const { sourceFileIndex, sourcePageIndex } = pageRef;
      const sourceFile = files[sourceFileIndex];

      if (!sourceFile) {
        continue;
      }

      if (!sourceDocCache.has(sourceFileIndex)) {
        const arrayBuffer = await sourceFile.arrayBuffer();
        const pdfDoc = await PDFLib.PDFDocument.load(arrayBuffer);
        sourceDocCache.set(sourceFileIndex, pdfDoc);
      }

      const sourceDoc = sourceDocCache.get(sourceFileIndex);
      const copiedPages = await mergedPdf.copyPages(sourceDoc, [sourcePageIndex]);

      if (copiedPages.length === 0) {
        continue;
      }

      currentPageNumber++;
      const newPage = mergedPdf.addPage(copiedPages[0]);

      if (settings.shouldPaginate && !skipPages.has(currentPageNumber)) {
        numberedPageCount++;
        if (usePersonalPagination) {
          addPersonalPageNumbers(newPage, numberedPageCount, numberedTotal, personalFont);
        } else {
          addPageNumbers(newPage, numberedPageCount, numberedTotal, font);
        }
      }

      if (settings.shouldApplyCustomDate && !settings.skipCustomDatePages.has(currentPageNumber)) {
        if (usePersonalDate) {
          addPersonalCustomDate(newPage, settings.customDate, personalFont);
        } else {
          addCustomDate(newPage, settings.customDate, font);
        }
      }

      if (settings.shouldApplyCustomVersion && !settings.skipCustomVersionPages.has(currentPageNumber)) {
        addPersonalCustomVersion(newPage, settings.customVersion, personalFont);
      }
    }

    const mergedPdfBytes = await mergedPdf.save();
    return { mergedPdfBytes, totalPages };
  }

  function showInvalidNameAlert() {
    showThemedSwal({
      icon: 'error',
      title: 'Nome de arquivo inválido',
      text: 'O nome não pode conter: / \\ : * ? " < > |'
    });
  }

  function showInvalidPageListAlert(title, message) {
    showThemedSwal({
      icon: 'error',
      title,
      text: `${message} Use números e intervalos separados por vírgula, como 1, 5, 8-10.`
    });
  }

  function showNoFilesAlert() {
    showThemedSwal({
      icon: 'warning',
      title: 'Nenhum PDF selecionado',
      text: 'Adicione pelo menos um PDF para continuar.'
    });
  }

  function handleMergeError(error) {
    console.error('Erro ao unificar PDFs:', error);
    showThemedSwal({
      icon: 'error',
      title: 'Não foi possível gerar o PDF',
      text: 'Verifique se todos os arquivos são PDFs válidos e tente de novo.'
    });
  }
}
