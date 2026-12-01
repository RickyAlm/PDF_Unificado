/**
 * modeSelector.js
 * Alterna entre as ferramentas. Cada uma tem endereço (#...) e título próprios,
 * então dá para compartilhar o link e usar o botão Voltar do navegador.
 */

const DEFAULT_TOOL = 'juntar-pdf';

const TOOLS = {
  'juntar-pdf': { sectionId: 'mergeTool', title: 'Juntar PDF grátis | PDF Unificado' },
  'imagens-para-pdf': { sectionId: 'imageTool', title: 'Imagens para PDF grátis | PDF Unificado' }
};

export function initModeSelector() {
  const links = document.querySelectorAll('[data-tool-link]');
  let activeTool = DEFAULT_TOOL;

  function activate(tool) {
    activeTool = tool;
    document.title = TOOLS[tool].title;

    Object.entries(TOOLS).forEach(([name, { sectionId }]) => {
      document.getElementById(sectionId).hidden = name !== tool;
    });

    document.querySelectorAll('.tool-switch [data-tool-link]').forEach(link => {
      if (link.hash === `#${tool}`) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function syncWithAddress() {
    const tool = window.location.hash.slice(1) || DEFAULT_TOOL;

    // Links internos, como #duvidas, não trocam a ferramenta
    if (tool in TOOLS) {
      activate(tool);
    }
  }

  links.forEach(link => {
    link.addEventListener('click', () => window.scrollTo({ top: 0 }));
  });

  window.addEventListener('hashchange', syncWithAddress);
  activate(DEFAULT_TOOL);
  syncWithAddress();

  return {
    isMergeActive: () => activeTool === DEFAULT_TOOL
  };
}
