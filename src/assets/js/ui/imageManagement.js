/**
 * imageManagement.js
 * Guarda as imagens escolhidas e a ordem delas no PDF.
 */

import { formatFileSize, pluralize } from '../utils/index.js';
import { createFileList, moveItem } from './fileList.js';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

export function initImageManagement(imageInput, imageFileNames, convertBtn, workspace) {
  let imagesArray = [];
  const thumbnails = new Map();
  const imagesSummary = document.getElementById('imagesSummary');

  const fileList = createFileList(imageFileNames, {
    icon: 'fa-image',
    getDetails: (file) => `${getFileExtensionLabel(file)} · ${formatFileSize(file.size)}`,
    getThumbnail,
    onMove: (oldIndex, newIndex) => {
      moveItem(imagesArray, oldIndex, newIndex);
      update();
    },
    onRemove: (index) => {
      const [removedImage] = imagesArray.splice(index, 1);
      releaseThumbnail(removedImage);
      update();
    }
  });

  function getThumbnail(file) {
    if (!thumbnails.has(file)) {
      thumbnails.set(file, URL.createObjectURL(file));
    }

    return thumbnails.get(file);
  }

  function releaseThumbnail(file) {
    URL.revokeObjectURL(thumbnails.get(file));
    thumbnails.delete(file);
  }

  function update() {
    fileList.render(imagesArray);
    imagesSummary.textContent = pluralize(imagesArray.length, 'imagem', 'imagens');
    convertBtn.disabled = imagesArray.length === 0;
    workspace.showFiles(imagesArray.length > 0);
  }

  function addImages(files) {
    const incomingFiles = Array.from(files);
    const validImages = incomingFiles.filter(isValidImage);
    const rejectedCount = incomingFiles.length - validImages.length;

    if (validImages.length > 0) {
      imagesArray.push(...validImages);
      update();
    }

    if (rejectedCount > 0) {
      showThemedSwal({
        icon: 'warning',
        title: 'Alguns arquivos não foram adicionados',
        text: `${pluralize(rejectedCount, 'arquivo foi ignorado', 'arquivos foram ignorados')}. Use imagens JPG, PNG ou WEBP.`
      });
    }
  }

  function isValidImage(file) {
    const fileName = file.name.toLowerCase();
    return ACCEPTED_TYPES.includes(file.type) || ACCEPTED_EXTENSIONS.some(ext => fileName.endsWith(ext));
  }

  function getFileExtensionLabel(file) {
    return file.name.includes('.') ? file.name.split('.').pop().toUpperCase() : 'Imagem';
  }

  imageInput.addEventListener('change', () => {
    addImages(imageInput.files);
    // Permite escolher a mesma imagem de novo
    imageInput.value = '';
  });

  workspace.onClear(() => {
    imagesArray.forEach(releaseThumbnail);
    imagesArray = [];
    update();
  });

  return {
    addImages,
    getImages: () => imagesArray
  };
}
