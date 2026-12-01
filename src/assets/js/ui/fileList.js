/**
 * fileList.js
 * Lista de arquivos com miniatura, usada pelas duas ferramentas.
 * A ordem muda arrastando ou pelos botões, que também funcionam no teclado.
 */

export function createFileList(container, { icon, getDetails, getThumbnail, onMove, onRemove }) {
  const liveStatus = document.getElementById('liveStatus');
  let files = [];

  function render(nextFiles) {
    files = [...nextFiles];
    container.replaceChildren(...files.map(createCard));
  }

  function createCard(file, index) {
    const card = document.createElement('li');
    card.className = 'file-card';

    // Só o HTML fixo entra aqui. O nome do arquivo é inserido como texto, nunca como HTML.
    card.innerHTML = `
      <span class="file-card-thumb">
        <i class="fas ${icon}" aria-hidden="true"></i>
        <img alt="" draggable="false" hidden>
        <span class="file-card-position">${index + 1}</span>
      </span>
      <span class="file-card-info">
        <span class="file-card-name"></span>
        <span class="file-card-details"></span>
      </span>
      <span class="file-card-actions">
        <button type="button" class="icon-btn file-card-move" data-move="-1"><i class="fas fa-chevron-up" aria-hidden="true"></i></button>
        <button type="button" class="icon-btn file-card-move" data-move="1"><i class="fas fa-chevron-down" aria-hidden="true"></i></button>
        <button type="button" class="icon-btn icon-btn-danger" data-remove><i class="fas fa-trash-alt" aria-hidden="true"></i></button>
      </span>
    `;

    const name = card.querySelector('.file-card-name');
    name.textContent = file.name;
    name.title = file.name;
    card.querySelector('.file-card-details').textContent = getDetails(file);

    const [moveBefore, moveAfter] = card.querySelectorAll('[data-move]');
    setLabel(moveBefore, `Mover ${file.name} para antes`, 'Mover para antes');
    setLabel(moveAfter, `Mover ${file.name} para depois`, 'Mover para depois');
    setLabel(card.querySelector('[data-remove]'), `Remover ${file.name}`, 'Remover');
    moveBefore.disabled = index === 0;
    moveAfter.disabled = index === files.length - 1;

    showThumbnail(card, file);
    return card;
  }

  function setLabel(button, label, tooltip) {
    button.setAttribute('aria-label', label);
    button.title = tooltip;
  }

  async function showThumbnail(card, file) {
    try {
      const image = card.querySelector('img');
      image.onload = () => {
        image.hidden = false;
      };
      image.src = await getThumbnail(file);
    } catch (error) {
      // Sem miniatura, o ícone do tipo de arquivo continua visível
      console.warn(`Não foi possível gerar a miniatura de ${file.name}:`, error);
    }
  }

  container.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) {
      return;
    }

    const index = [...container.children].indexOf(button.closest('.file-card'));
    const { name } = files[index];

    if ('remove' in button.dataset) {
      onRemove(index);
      liveStatus.textContent = `${name} removido da lista.`;
      const nextCard = container.children[Math.min(index, container.children.length - 1)];
      nextCard?.querySelector('[data-remove]').focus();
      return;
    }

    const newIndex = index + Number(button.dataset.move);
    onMove(index, newIndex);
    liveStatus.textContent = `${name} agora está na posição ${newIndex + 1} de ${files.length}.`;

    // A lista foi redesenhada: devolve o foco ao arquivo movido
    const movedCard = container.children[newIndex];
    const sameButton = movedCard.querySelector(`[data-move="${button.dataset.move}"]`);
    (sameButton.disabled ? movedCard.querySelector('[data-move]:not(:disabled)') : sameButton)?.focus();
  });

  if (window.Sortable) {
    new window.Sortable(container, {
      animation: 150,
      ghostClass: 'sortable-ghost',
      filter: 'button',
      preventOnFilter: false,
      // No celular, é preciso segurar o cartão. Assim, a página ainda pode ser rolada.
      delay: 180,
      delayOnTouchOnly: true,
      onEnd({ oldIndex, newIndex }) {
        if (oldIndex !== newIndex) {
          onMove(oldIndex, newIndex);
        }
      }
    });
  } else {
    console.warn('Sortable não foi carregado. Use os botões para mudar a ordem dos arquivos.');
  }

  return { render };
}

export function moveItem(items, oldIndex, newIndex) {
  const [item] = items.splice(oldIndex, 1);
  items.splice(newIndex, 0, item);
}
