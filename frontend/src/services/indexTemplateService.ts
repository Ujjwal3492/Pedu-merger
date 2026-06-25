import ExcelJS from 'exceljs';
import { templateMapping } from '../config/templateMapping';
import type { FilePageData } from './pdfService';

export interface TemplateMetadata {
  sqpNo?: string;
  woDate?: string;
  customer?: string;
  rating?: string;
}

/**
 * Fetches the local Excel template.
 */
export const loadTemplate = async (): Promise<ExcelJS.Workbook> => {
  const response = await fetch(templateMapping.templateUrl);
  if (!response.ok) {
    throw new Error('Failed to load the Excel template.');
  }
  const arrayBuffer = await response.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);
  return workbook;
};

/**
 * Injects metadata and rows into the Excel workbook based on predefined mappings.
 */
export const populateTemplate = (
  workbook: ExcelJS.Workbook, 
  metadata: TemplateMetadata, 
  rows: FilePageData[]
) => {
  const worksheet = workbook.worksheets[0]; // Assume first sheet
  if (!worksheet) throw new Error('No worksheet found in template');

  // Populate metadata cells
  if (metadata.sqpNo) worksheet.getCell(templateMapping.projectDetails.sqpNoCell).value = metadata.sqpNo;
  if (metadata.woDate) worksheet.getCell(templateMapping.projectDetails.woDateCell).value = metadata.woDate;
  if (metadata.customer) worksheet.getCell(templateMapping.projectDetails.customerCell).value = metadata.customer;
  if (metadata.rating) worksheet.getCell(templateMapping.projectDetails.ratingCell).value = metadata.rating;

  const startRowIndex = templateMapping.table.startRow;

  // Programmatic styles
  const borderStyle: Partial<ExcelJS.Borders> = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' }
  };
  const fontStyleRegular: Partial<ExcelJS.Font> = { name: 'Arial', size: 11 };
  const fontStyleBold: Partial<ExcelJS.Font> = { name: 'Arial', size: 12, bold: true };
  const fillStyleHeader: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBEBEB' } }; // Light gray for headers

  // Populate dynamic rows
  rows.forEach((data, index) => {
    const rowIndex = startRowIndex + index;
    const row = worksheet.getRow(rowIndex);

    if (data.isSectionHeader) {
      // Put folder name strictly under itemMake
      row.getCell(templateMapping.table.columns.clause).value = data.clause;
      row.getCell(templateMapping.table.columns.itemDetails).value = data.itemDetails; // Print section title to partition PDF names
      row.getCell(templateMapping.table.columns.itemMake).value = data.itemMake; // Folder Name
      row.getCell(templateMapping.table.columns.mtcNo).value = '';
      row.getCell(templateMapping.table.columns.pageNumber).value = data.pageNumber; // Separator page
      row.getCell(templateMapping.table.columns.aesl).value = '';
      row.getCell(templateMapping.table.columns.remarks).value = '';
    } else {
      // Standard file row
      row.getCell(templateMapping.table.columns.clause).value = data.clause;
      row.getCell(templateMapping.table.columns.itemDetails).value = data.itemDetails;
      row.getCell(templateMapping.table.columns.itemMake).value = data.itemMake;
      row.getCell(templateMapping.table.columns.mtcNo).value = data.mtcNo;
      row.getCell(templateMapping.table.columns.pageNumber).value = data.pageNumber;
      row.getCell(templateMapping.table.columns.aesl).value = data.aesl;
      row.getCell(templateMapping.table.columns.remarks).value = data.remarks;
    }

    // Apply styles
    const columns = [
      templateMapping.table.columns.clause,
      templateMapping.table.columns.itemDetails,
      templateMapping.table.columns.itemMake,
      templateMapping.table.columns.mtcNo,
      templateMapping.table.columns.pageNumber,
      templateMapping.table.columns.aesl,
      templateMapping.table.columns.remarks
    ];

    columns.forEach(col => {
      const cell = row.getCell(col);
      cell.border = borderStyle;
      
      if (data.isSectionHeader) {
        cell.font = fontStyleBold;
        cell.fill = fillStyleHeader;
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      } else {
        cell.font = fontStyleRegular;
        // Center most columns except itemDetails and itemMake which are left-aligned
        const isLeftAligned = col === templateMapping.table.columns.itemDetails || col === templateMapping.table.columns.itemMake;
        cell.alignment = { vertical: 'middle', horizontal: isLeftAligned ? 'left' : 'center', wrapText: true };
      }
    });
    
    // Set explicit row height based on type
    row.height = data.isSectionHeader ? 40 : 50;
    
    row.commit();
  });

  // Footer & Pagination Logic
  if (!worksheet.pageSetup) worksheet.pageSetup = {};
  
  // Repeat row 6 at the top of every new page
  worksheet.pageSetup.printTitlesRow = '6:6';

  // Append Footer
  const footerStartRow = startRowIndex + rows.length + 2; // Leave 1 empty row

  worksheet.getCell(`B${footerStartRow}`).value = "Prepared by:";
  worksheet.getCell(`B${footerStartRow}`).font = fontStyleBold;
  worksheet.getCell(`B${footerStartRow + 1}`).value = "Name:";
  worksheet.getCell(`B${footerStartRow + 1}`).font = fontStyleRegular;
  worksheet.getCell(`B${footerStartRow + 2}`).value = "Designation:";
  worksheet.getCell(`B${footerStartRow + 2}`).font = fontStyleRegular;
  worksheet.getCell(`B${footerStartRow + 3}`).value = "Sign & Date:";
  worksheet.getCell(`B${footerStartRow + 3}`).font = fontStyleRegular;

  // Use Column E for Reviewed by to space it out cleanly
  worksheet.getCell(`E${footerStartRow}`).value = "Reviewed by:";
  worksheet.getCell(`E${footerStartRow}`).font = fontStyleBold;
  worksheet.getCell(`E${footerStartRow + 1}`).value = "Name:";
  worksheet.getCell(`E${footerStartRow + 1}`).font = fontStyleRegular;
  worksheet.getCell(`E${footerStartRow + 2}`).value = "Designation:";
  worksheet.getCell(`E${footerStartRow + 2}`).font = fontStyleRegular;
  worksheet.getCell(`E${footerStartRow + 3}`).value = "Sign & Date:";
  worksheet.getCell(`E${footerStartRow + 3}`).font = fontStyleRegular;

  // Set Print Area so that any trailing blank pages are totally ignored
  worksheet.pageSetup.printArea = `A1:G${footerStartRow + 3}`;
};

/**
 * Triggers a browser download of the populated workbook.
 */
export const exportWorkbook = async (workbook: ExcelJS.Workbook, filename: string = 'Generated_Index.xlsx') => {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
