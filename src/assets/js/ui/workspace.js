/**
 * workspace.js
 * Controla as três telas de cada ferramenta: vazia, edição e resultado.
 * Não conhece a lógica de PDF nem de imagem.
 */

import { previewPDF } from '../pdf/pdfViewer.js';
import { formatFileSize, pluralize } from '../utils/index.js';

export const VIEWS = {
  EMPTY: 'empty',
  EDIT: 'edit',
  RESULT: 'result'
};

export function createWorkspace(root) {
  const views = root.querySelectorAll('[data-view]');
  const resultTitle = root.querySelector('[data-result-title]');
  const resultName = root.querySelector('[data-result-name]');
  const resultDetails = root.querySelector('[data-result-details]');
  let result = null;
  let clearFiles = () => {};

  function show(viewName) {
    if (viewName !== VIEWS.RESULT) {
      result = null;
    }

    root.dataset.state = viewName;
    views.forEach(view => {
      view.hidden = view.dataset.view !== viewName;
    });
  }

  function showResult({ bytes, fileName, pageCount }) {
    result = { bytes, fileName, downloaded: false };
    resultName.textContent = fileName;
    resultDetails.textContent = `${pluralize(pageCount, 'página', 'páginas')} · ${formatFileSize(bytes.length)}`;
    show(VIEWS.RESULT);
    root.scrollIntoView({ block: 'start' });
    resultTitle.focus({ preventScroll: true });
  }

  async function confirmClear(text) {
    const { isConfirmed } = await showThemedSwal({
      icon: 'question',
      title: 'Começar de novo?',
      text,
      showCancelButton: true,
      confirmButtonText: 'Limpar tudo',
      cancelButtonText: 'Cancelar'
    });

    return isConfirmed;
  }

  const actions = {
    add: () => root.querySelector('input[type="file"]').click(),
    clear: async () => {
      if (await confirmClear('Todos os arquivos serão removidos da lista. Os originais continuam no seu dispositivo.')) {
        clearFiles();
      }
    },
    download: () => {
      download(result.bytes, result.fileName, 'application/pdf');
      result.downloaded = true;
    },
    preview: () => previewPDF(result.bytes),
    edit: () => show(VIEWS.EDIT),
    restart: async () => {
      if (result.downloaded || await confirmClear('Você ainda não baixou o PDF. Ele e a lista de arquivos serão descartados.')) {
        clearFiles();
      }
    }
  };

  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (button) {
      actions[button.dataset.action]?.();
    }
  });

  show(VIEWS.EMPTY);

  return {
    showResult,
    showFiles: (hasFiles) => show(hasFiles ? VIEWS.EDIT : VIEWS.EMPTY),
    onClear: (callback) => {
      clearFiles = callback;
    }
  };
}
