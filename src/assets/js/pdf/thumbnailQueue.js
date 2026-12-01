/**
 * thumbnailQueue.js
 * Fila única de miniaturas das páginas. O que está na tela é desenhado primeiro;
 * o resto é adiantado em segundo plano, sem atrasar o que a pessoa está vendo.
 */

import { isLoading } from '../ui/loading.js';
import { renderPageImage } from './pdfRenderer.js';

const THUMBNAIL_WIDTH = 240;
// O segundo lugar fica livre para o que aparecer na tela. Desenhar mais páginas
// ao mesmo tempo não reduz o tempo total.
const MAX_RUNNING = 2;
const MAX_RUNNING_IN_BACKGROUND = 1;
const RETRY_DELAY = 300;

// Arquivo -> Map(índice da página -> tarefa). Some da memória junto com o arquivo.
const jobsByFile = new WeakMap();
const urgentJobs = new Set();
const backgroundJobs = new Set();
let runningCount = 0;
let retryTimer = null;

function getJob(file, pageIndex) {
  if (!jobsByFile.has(file)) {
    jobsByFile.set(file, new Map());
  }

  const fileJobs = jobsByFile.get(file);
  if (!fileJobs.has(pageIndex)) {
    const job = { file, pageIndex, image: null };
    job.promise = new Promise((resolve, reject) => {
      Object.assign(job, { resolve, reject });
    });
    // Quem pediu a miniatura trata a falha. No segundo plano, ninguém está esperando.
    job.promise.catch(() => {});
    fileJobs.set(pageIndex, job);
    backgroundJobs.add(job);
  }

  return fileJobs.get(pageIndex);
}

function takeNextJob() {
  const queue = urgentJobs.size > 0 ? urgentJobs : backgroundJobs;
  const [job] = queue;

  if (!job || runningCount >= (queue === urgentJobs ? MAX_RUNNING : MAX_RUNNING_IN_BACKGROUND)) {
    return null;
  }

  // Não disputa o processador enquanto o app abre arquivos ou gera o PDF
  if (isLoading()) {
    retryTimer ??= setTimeout(() => {
      retryTimer = null;
      runQueue();
    }, RETRY_DELAY);
    return null;
  }

  queue.delete(job);
  return job;
}

function runQueue() {
  for (let job = takeNextJob(); job; job = takeNextJob()) {
    run(job);
  }
}

async function run(job) {
  runningCount++;

  try {
    job.image = await renderPageImage(job.file, job.pageIndex, THUMBNAIL_WIDTH);
    job.resolve(job.image);
  } catch (error) {
    // Sai do cache para poder ser desenhada de novo em outro pedido
    jobsByFile.get(job.file)?.delete(job.pageIndex);
    job.reject(error);
  } finally {
    runningCount--;
    runQueue();
  }
}

// Miniatura que já está pronta ou null
export function getReadyThumbnail(file, pageIndex) {
  return jobsByFile.get(file)?.get(pageIndex)?.image ?? null;
}

// Pede uma miniatura sem passar na frente das outras
export function requestThumbnail(file, pageIndex) {
  const { promise } = getJob(file, pageIndex);
  runQueue();
  return promise;
}

// A página está na tela: passa na frente
export function prioritizeThumbnail(file, pageIndex) {
  const job = jobsByFile.get(file)?.get(pageIndex);

  if (backgroundJobs.delete(job)) {
    urgentJobs.add(job);
    runQueue();
  }
}

// A página saiu da tela: continua na fila, mas sem prioridade
export function deprioritizeThumbnail(file, pageIndex) {
  const job = jobsByFile.get(file)?.get(pageIndex);

  if (urgentJobs.delete(job)) {
    backgroundJobs.add(job);
  }
}

export function prefetchThumbnails(file, pageCount) {
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    requestThumbnail(file, pageIndex);
  }
}

export function discardThumbnails(file) {
  jobsByFile.get(file)?.forEach(job => {
    urgentJobs.delete(job);
    backgroundJobs.delete(job);
  });
  jobsByFile.delete(file);
}
