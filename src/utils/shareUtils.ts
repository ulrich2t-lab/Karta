export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildWhatsAppTextUrl(message: string, phone?: string): string {
  const digits = phone ? phone.replace(/[^\d]/g, '') : '';
  const encoded = encodeURIComponent(message);
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export async function shareImageOnWhatsApp(params: {
  blob: Blob;
  filename: string;
  title: string;
  message: string;
  phone?: string;
}): Promise<'web_share' | 'download_and_link'> {
  const { blob, filename, title, message, phone } = params;
  const mime = blob.type || 'image/png';
  const file = new File([blob], filename, { type: mime });

  // Sur téléphone : API Web Share avec pièce jointe réelle
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    try {
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title,
          text: message,
          files: [file],
        });
        return 'web_share';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'web_share';
      }
      // Repli si le navigateur bloque finalement le partage de fichier
    }
  }

  // Sinon : téléchargement du visuel + ouverture d'un lien WhatsApp avec message prêt
  downloadBlob(blob, filename);
  const waUrl = buildWhatsAppTextUrl(message, phone);
  const anchor = document.createElement('a');
  anchor.href = waUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return 'download_and_link';
}
