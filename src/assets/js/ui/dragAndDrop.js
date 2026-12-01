/**
 * dragAndDrop.js
 * Aceita arquivos soltos em qualquer lugar da página.
 */

import { isLoading } from './loading.js';

export function initPageDrop(overlay, { getMessage, onDrop }) {
  const message = overlay.querySelector('[data-drop-message]');

  // Ignora o que não é arquivo, como um cartão sendo reordenado
  const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  const isBlocked = () => isLoading() || document.body.classList.contains('modal-open') || Swal.isVisible();
  const toggleOverlay = (visible) => overlay.classList.toggle('visible', visible);

  window.addEventListener('dragenter', (event) => {
    if (hasFiles(event) && !isBlocked()) {
      message.textContent = getMessage();
      toggleOverlay(true);
    }
  });

  window.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) {
      return;
    }

    // Sem isto, o navegador abriria o arquivo e sairia da página
    event.preventDefault();
    event.dataTransfer.dropEffect = isBlocked() ? 'none' : 'copy';
  });

  window.addEventListener('dragleave', (event) => {
    // relatedTarget vazio: o cursor saiu da janela
    if (!event.relatedTarget) {
      toggleOverlay(false);
    }
  });

  window.addEventListener('drop', (event) => {
    toggleOverlay(false);

    if (!hasFiles(event)) {
      return;
    }

    event.preventDefault();

    if (!isBlocked() && event.dataTransfer.files.length > 0) {
      onDrop(event.dataTransfer.files);
    }
  });
}
