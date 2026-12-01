/**
 * pdfRenderer.js
 * Transforma páginas de PDF em imagens (miniaturas e visualização ampliada).
 * O pdf.js só é baixado quando a primeira página precisa ser desenhada.
 */

const PDFJS_BASE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.5.136';

let pdfjsPromise = null;
const documents = new WeakMap();

function loadPdfjs() {
  pdfjsPromise ??= import(`${PDFJS_BASE_URL}/pdf.min.mjs`).then(pdfjsLib => {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE_URL}/pdf.worker.min.mjs`;
    return pdfjsLib;
  });

  return pdfjsPromise;
}

async function openDocument(file) {
  const [pdfjsLib, data] = await Promise.all([loadPdfjs(), file.arrayBuffer()]);
  return await pdfjsLib.getDocument({ data }).promise;
}

function getDocument(file) {
  if (!documents.has(file)) {
    const documentPromise = openDocument(file);
    documentPromise.catch(() => documents.delete(file));
    documents.set(file, documentPromise);
  }

  return documents.get(file);
}

export async function renderPageImage(file, pageIndex, targetWidth) {
  const pdf = await getDocument(file);
  const page = await pdf.getPage(pageIndex + 1);
  const scale = targetWidth / page.getViewport({ scale: 1 }).width;
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;

  return canvas.toDataURL('image/png');
}

// Libera a memória usada pelo pdf.js quando o arquivo sai da lista
export async function releaseDocument(file) {
  const documentPromise = documents.get(file);
  documents.delete(file);

  try {
    await (await documentPromise)?.destroy();
  } catch (error) {
    console.warn('Não foi possível liberar o PDF da memória:', error);
  }
}
