/**
 * imageToPdf.js
 * Converte um array de imagens (JPG, PNG, WEBP) em um único PDF.
 * Uma imagem por página. Dimensão da página = dimensão da imagem.
 *
 * Estratégia de normalização:
 *   Toda imagem passa pelo canvas antes de ser incorporada ao pdf-lib.
 *   Isso resolve:
 *     - PNG com canal alfa (seria preto no pdf-lib sem fundo)
 *     - WEBP (pdf-lib não suporta embedWebp nativamente)
 *     - JPEG com perfis de cor exóticos (ICC profiles)
 *   Saída padronizada: JPEG 92% de qualidade.
 */

import { initImageManagement } from '../ui/imageManagement.js';
import { validateFileName, formatFileName } from '../utils/index.js';
import { hideLoading, showLoading } from '../ui/loading.js';
import {
  addCustomDate,
  addPersonalCustomDate,
  addPersonalCustomVersion,
  getProcessingSettings,
  loadOverlayFont,
  loadPersonalFont,
  OVERLAY_STYLES
} from '../ui/pagination.js';

export function initImageConverter(imageInput, imageFileNames, convertBtn, workspace) {
  // Inicializa o gerenciador de lista e obtém acesso ao array interno
  const { addImages, getImages } = initImageManagement(imageInput, imageFileNames, convertBtn, workspace);

  convertBtn.addEventListener('click', async () => {
    const images = getImages();
    const pdfNameInput = document.getElementById('convertPdfName');
    const rawName = pdfNameInput.value.trim();

    if (!validateFileName(rawName)) {
      showThemedSwal({
        icon: 'error',
        title: 'Nome de arquivo inválido',
        text: 'O nome não pode conter: / \\ : * ? " < > |'
      });
      return;
    }

    if (images.length === 0) {
      showThemedSwal({
        icon: 'warning',
        title: 'Nenhuma imagem selecionada',
        text: 'Adicione pelo menos uma imagem para continuar.'
      });
      return;
    }

    const pdfName = formatFileName(rawName || 'imagens_convertidas');
    const settings = getProcessingSettings();

    if (settings.skipCustomDateError) {
      showThemedSwal({
        icon: 'error',
        title: 'Páginas sem data inválidas',
        text: `${settings.skipCustomDateError} Use números e intervalos separados por vírgula, como 1, 5, 8-10.`
      });
      return;
    }

    if (settings.skipCustomVersionError) {
      showThemedSwal({
        icon: 'error',
        title: 'Páginas sem versão inválidas',
        text: `${settings.skipCustomVersionError} Use números e intervalos separados por vírgula, como 1, 5, 8-10.`
      });
      return;
    }

    try {
      await showLoading('Criando seu PDF…');

      const pdfBytes = await buildPdfFromImages(images, settings);

      hideLoading();
      workspace.showResult({ bytes: pdfBytes, fileName: pdfName, pageCount: images.length });
    } catch (error) {
      hideLoading();
      handleConvertError(error);
    }
  });

  // ─── Construção do PDF ────────────────────────────────────────────────────

  async function buildPdfFromImages(images, settings) {
    const pdfDoc = await PDFLib.PDFDocument.create();
    const usePersonalDate = settings.overlayStyle === OVERLAY_STYLES.PERSONAL;
    const font = (settings.shouldApplyCustomDate || settings.shouldApplyCustomVersion)
      ? await (usePersonalDate ? loadPersonalFont(pdfDoc) : loadOverlayFont(pdfDoc))
      : null;
    const drawDate = usePersonalDate ? addPersonalCustomDate : addCustomDate;

    for (const [index, file] of images.entries()) {
      const { jpegBytes, width, height } = await normalizeToJpeg(file);

      const embeddedImg = await pdfDoc.embedJpg(jpegBytes);

      // Página com as dimensões exatas da imagem (preserva aspecto)
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width,
        height
      });

      if (settings.shouldApplyCustomDate && font && !settings.skipCustomDatePages.has(index + 1)) {
        drawDate(page, settings.customDate, font);
      }

      if (settings.shouldApplyCustomVersion && font && !settings.skipCustomVersionPages.has(index + 1)) {
        addPersonalCustomVersion(page, settings.customVersion, font);
      }
    }

    return await pdfDoc.save();
  }

  // ─── Normalização via canvas ──────────────────────────────────────────────

  /**
   * Converte qualquer imagem suportada para JPEG via canvas.
   * Retorna: { jpegBytes: Uint8Array, width: number, height: number }
   */
  async function normalizeToJpeg(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;

          const ctx = canvas.getContext('2d');

          // Fundo branco para imagens com transparência (PNG, WEBP com alfa)
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0);

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error(`Falha ao processar: ${file.name}`));
                return;
              }
              blob.arrayBuffer().then((buffer) => {
                URL.revokeObjectURL(objectUrl);
                resolve({
                  jpegBytes: new Uint8Array(buffer),
                  width: canvas.width,
                  height: canvas.height
                });
              });
            },
            'image/jpeg',
            0.92
          );
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          reject(err);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`Não foi possível carregar: ${file.name}`));
      };

      img.src = objectUrl;
    });
  }

  // ─── Alertas ─────────────────────────────────────────────────────────────

  function handleConvertError(error) {
    console.error('Erro ao converter imagens:', error);
    showThemedSwal({
      icon: 'error',
      title: 'Não foi possível criar o PDF',
      text: error.message || 'Verifique se todos os arquivos são imagens válidas (JPG, PNG ou WEBP).'
    });
  }

  return { addImages };
}
