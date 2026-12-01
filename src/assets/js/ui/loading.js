/**
 * loading.js
 * Tela de carregamento única do app. Enquanto ela está aberta, a página fica
 * inerte: não recebe clique, foco nem arquivos arrastados.
 */

let previousFocus = null;

export function showLoading(message) {
  const site = document.getElementById('site');

  if (!site.inert) {
    previousFocus = document.activeElement;
  }

  document.getElementById('globalLoadingMessage').textContent = message;
  document.getElementById('globalLoadingOverlay').classList.remove('d-none');
  document.body.classList.add('loading-locked');
  site.inert = true;

  // Dá tempo de a tela aparecer antes de um processamento pesado
  return new Promise(resolve => setTimeout(resolve, 50));
}

export function hideLoading() {
  document.getElementById('globalLoadingOverlay').classList.add('d-none');
  document.body.classList.remove('loading-locked');
  document.getElementById('site').inert = false;

  if (previousFocus?.isConnected) {
    previousFocus.focus({ preventScroll: true });
  }

  previousFocus = null;
}

export function isLoading() {
  return document.body.classList.contains('loading-locked');
}
