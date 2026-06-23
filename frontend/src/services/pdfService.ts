import { PDFDocument } from 'pdf-lib';

export interface FilePageData {
  clause: string;
  itemDetails: string;
  itemMake: string;
  mtcNo: string;
  pageNumber: string;
  aesl: string;
  remarks: string;
  originalFile?: any;
}

/**
 * Calculates page ranges for the given PDFs.
 * 
 * @param files - Array of file objects from the application state.
 * @param indexPageCount - How many pages the Excel index is estimated to take.
 * @param onProgress - Callback for progress updates.
 * @returns Array of row objects for the index table.
 */
export const calculatePageRanges = async (
  files: any[], 
  indexPageCount: number = 1,
  onProgress: (msg: string) => void = () => {}
): Promise<FilePageData[]> => {
  const fileRows: FilePageData[] = [];
  const filePageCounts: { file: any, count: number }[] = [];
  
  const pdfFiles = files.filter(f => f.name.toLowerCase().endsWith('.pdf'));

  // First pass: Get page counts for all files
  for (let i = 0; i < pdfFiles.length; i++) {
    const f = pdfFiles[i];
    onProgress(`Analyzing PDF ${i + 1} of ${pdfFiles.length}: ${f.name}...`);
    try {
      const fileBytes = await f.fileObj.arrayBuffer();
      const pdf = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
      const count = pdf.getPageCount();
      filePageCounts.push({ file: f, count });
    } catch (err) {
      console.error(`Failed to read page count for ${f.name}`, err);
      // Fallback or skip
      filePageCounts.push({ file: f, count: 1 });
    }
  }
  
  // Second pass: Calculate ranges
  let currentPageOffset = indexPageCount + 1;
  let clauseCounter = 1;

  for (const item of filePageCounts) {
    const startPage = currentPageOffset;
    const endPage = currentPageOffset + item.count - 1;
    const rangeStr = startPage === endPage ? `${startPage}` : `${startPage}-${endPage}`;
    
    fileRows.push({
      clause: `1.${clauseCounter++}`,
      itemDetails: item.file.name.replace(/\.[^/.]+$/, ""), // remove extension
      itemMake: item.file.folder || '',
      mtcNo: '',
      pageNumber: rangeStr,
      aesl: 'Y',
      remarks: '',
      originalFile: item.file
    });
    
    currentPageOffset += item.count;
  }
  
  onProgress('');
  return fileRows;
};
