/// <reference types="vite/client" />

const LOCAL_WORKER_URL = 'http://localhost:8787/api/convert';
// Replace with the user's actual deployed worker URL if known, or configurable via env
const PROD_WORKER_URL = 'https://surya-pdf-worker.ujjwal-3492.workers.dev/api/convert'; 

/**
 * Sends a populated XLSX file buffer to the Cloudflare Worker to convert to PDF.
 * Returns the PDF file as an ArrayBuffer.
 * 
 * @param xlsxBuffer - The populated Excel sheet ArrayBuffer.
 * @param customWorkerUrl - Optional override for the worker URL.
 * @returns ArrayBuffer containing the converted PDF.
 */
export const convertXlsxToPdf = async (xlsxBuffer: ArrayBuffer, customWorkerUrl?: string): Promise<ArrayBuffer> => {
  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  let workerUrl = customWorkerUrl || (isLocalhost ? LOCAL_WORKER_URL : PROD_WORKER_URL);

  // If Vite's VITE_WORKER_URL environment variable is provided, use it
  if (import.meta.env.VITE_WORKER_URL) {
    const baseUrl = import.meta.env.VITE_WORKER_URL.endsWith('/') 
      ? import.meta.env.VITE_WORKER_URL.slice(0, -1) 
      : import.meta.env.VITE_WORKER_URL;
    workerUrl = `${baseUrl}/api/convert`;
  }

  const formData = new FormData();
  const fileBlob = new Blob([xlsxBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  formData.append('file', fileBlob, 'index.xlsx');

  let response: Response;
  try {
    response = await fetch(workerUrl, {
      method: 'POST',
      body: formData,
    });
  } catch (networkErr: any) {
    throw new Error(
      `Cannot reach the Worker at ${workerUrl}. ` +
      `Make sure the Cloudflare Worker dev server is running (npm run dev --workspace=worker). ` +
      `Details: ${networkErr?.message || networkErr}`
    );
  }

  if (!response.ok) {
    let errMsg = response.statusText;
    try {
      const errJson = await response.json();
      errMsg = errJson.error || errJson.details || JSON.stringify(errJson);
    } catch {
      try {
        const text = await response.text();
        if (text) errMsg = text;
      } catch {}
    }
    throw new Error(`Worker PDF conversion failed (${response.status}): ${errMsg}`);
  }

  return await response.arrayBuffer();
};
