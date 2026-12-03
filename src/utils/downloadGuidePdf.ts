const PRESENTATION_PDF_URL = '/assets/Presentasi_Tirta_Kamulyan.pdf';
const PRESENTATION_PDF_FILENAME = 'Presentasi_Tirta_Kamulyan.pdf';

export async function downloadPresentationPdf(): Promise<void> {
  const response = await fetch(PRESENTATION_PDF_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Gagal mengunduh file PDF (${response.status})`);
  }

  const blob = await response.blob();
  const header = await blob.slice(0, 4).text();
  if (header !== '%PDF') {
    throw new Error('File yang diterima bukan dokumen PDF yang valid.');
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = PRESENTATION_PDF_FILENAME;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1500);
}
