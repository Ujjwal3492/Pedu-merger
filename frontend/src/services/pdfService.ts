import { PDFDocument } from 'pdf-lib';

export interface FilePageData {
  isSectionHeader?: boolean;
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
 * Calculates page ranges for the given PDFs and groups them by folder (section).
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
  
  // Pre-fetch all PDF page counts to keep logic clean
  const pageCounts: Record<string, number> = {};
  let pdfIndex = 1;
  const totalPdfs = files.filter(f => !f.isSectionDivider && f.name?.toLowerCase().endsWith('.pdf')).length;

  for (const f of files) {
    if (f.isSectionDivider) continue;
    if (!f.name?.toLowerCase().endsWith('.pdf')) continue;
    
    onProgress(`Analyzing PDF ${pdfIndex++} of ${totalPdfs}: ${f.name}...`);
    try {
      const fileBytes = await f.fileObj.arrayBuffer();
      const pdf = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
      pageCounts[f.id] = pdf.getPageCount();
    } catch (err) {
      console.error(`Failed to read page count for ${f.name}`, err);
      pageCounts[f.id] = 1; // Fallback
    }
  }

  let currentPageOffset = indexPageCount + 1;
  let sectionCounter = 0; // Starts at 0, first explicit section makes it 1. Or we auto-increment if files appear before any section.
  let fileCounter = 1;
  let currentSectionTitle = 'General';
  let hasEmittedSectionHeader = false;

  for (let i = 0; i < files.length; i++) {
    const item = files[i];

    if (item.isSectionDivider) {
      sectionCounter++;
      fileCounter = 1;
      currentSectionTitle = item.title || 'Untitled Section';
      hasEmittedSectionHeader = true;

      fileRows.push({
        isSectionHeader: true,
        clause: `${sectionCounter}.0`,
        itemDetails: currentSectionTitle, // Partitions the PDF names
        itemMake: currentSectionTitle, // Strictly under item supplier
        mtcNo: '',
        pageNumber: `${currentPageOffset}`, // Separator page number
        aesl: '',
        remarks: ''
      });

      currentPageOffset += 1; // Increment offset for the separator page
    } else if (item.name?.toLowerCase().endsWith('.pdf')) {
      // If we see files before any section divider, we create an implicit section 1.0
      if (!hasEmittedSectionHeader) {
        sectionCounter = 1;
        hasEmittedSectionHeader = true;
        currentSectionTitle = item.folder || 'General';

        fileRows.push({
          isSectionHeader: true,
          clause: `${sectionCounter}.0`,
          itemDetails: currentSectionTitle, // Partitions the PDF names
          itemMake: currentSectionTitle, // Strictly under item supplier
          mtcNo: '',
          pageNumber: `${currentPageOffset}`, // Separator page number
          aesl: '',
          remarks: ''
        });
        currentPageOffset += 1;
      }

      const count = pageCounts[item.id] || 1;
      const startPage = currentPageOffset;
      const endPage = currentPageOffset + count - 1;
      const rangeStr = startPage === endPage ? `${startPage}` : `${startPage}-${endPage}`;
      
      fileRows.push({
        clause: `${sectionCounter}.${fileCounter++}`,
        itemDetails: item.name.replace(/\.[^/.]+$/, ""), // remove extension
        itemMake: currentSectionTitle,
        mtcNo: '',
        pageNumber: rangeStr,
        aesl: 'Y',
        remarks: '',
        originalFile: item
      });
      
      currentPageOffset += count;
    }
  }
  
  onProgress('');
  return fileRows;
};
