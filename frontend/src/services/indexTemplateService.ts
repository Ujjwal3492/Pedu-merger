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
  const baseRow = worksheet.getRow(startRowIndex);

  // Populate dynamic rows
  rows.forEach((data, index) => {
    const rowIndex = startRowIndex + index;
    const row = worksheet.getRow(rowIndex);

    // Apply data
    row.getCell(templateMapping.table.columns.clause).value = data.clause;
    row.getCell(templateMapping.table.columns.itemDetails).value = data.itemDetails;
    row.getCell(templateMapping.table.columns.itemMake).value = data.itemMake;
    row.getCell(templateMapping.table.columns.mtcNo).value = data.mtcNo;
    row.getCell(templateMapping.table.columns.pageNumber).value = data.pageNumber;
    row.getCell(templateMapping.table.columns.aesl).value = data.aesl;
    row.getCell(templateMapping.table.columns.remarks).value = data.remarks;

    // Duplicate styles from the base row to ensure visual identity is preserved
    row.getCell(templateMapping.table.columns.clause).style = baseRow.getCell(templateMapping.table.columns.clause).style;
    row.getCell(templateMapping.table.columns.itemDetails).style = baseRow.getCell(templateMapping.table.columns.itemDetails).style;
    row.getCell(templateMapping.table.columns.itemMake).style = baseRow.getCell(templateMapping.table.columns.itemMake).style;
    row.getCell(templateMapping.table.columns.mtcNo).style = baseRow.getCell(templateMapping.table.columns.mtcNo).style;
    row.getCell(templateMapping.table.columns.pageNumber).style = baseRow.getCell(templateMapping.table.columns.pageNumber).style;
    row.getCell(templateMapping.table.columns.aesl).style = baseRow.getCell(templateMapping.table.columns.aesl).style;
    row.getCell(templateMapping.table.columns.remarks).style = baseRow.getCell(templateMapping.table.columns.remarks).style;
    
    // Preserve row height
    row.height = baseRow.height;
    
    row.commit();
  });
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
