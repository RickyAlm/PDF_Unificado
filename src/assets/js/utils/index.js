export function validateFileName(name) {
  const invalidChars = ['/', '\\', ':', '*', '?', '"', '<', '>', '|'];
  return !invalidChars.some(char => name.includes(char));
}

export function formatFileName(name) {
  if (!name) return "pdf_unificado.pdf";
  if (!name.toLowerCase().endsWith('.pdf')) return name + '.pdf';
  return name;
}

export function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatFileSize(bytes) {
  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) {
    return `${Math.max(1, Math.round(kilobytes))} KB`;
  }

  return `${(kilobytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}
