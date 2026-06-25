import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Converts an XLSX ArrayBuffer to a PDF ArrayBuffer entirely in the browser.
 * Uses ExcelJS to parse the spreadsheet and jsPDF + jspdf-autotable to render it.
 * 
 * @param xlsxBuffer - The XLSX file as an ArrayBuffer
 * @returns ArrayBuffer containing the generated PDF
 */
export const convertXlsxToPdfLocal = async (xlsxBuffer) => {
  // 1. Parse the XLSX with ExcelJS
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(xlsxBuffer);
  const worksheet = workbook.worksheets[0];

  if (!worksheet) {
    throw new Error('No worksheet found in the Excel file');
  }

  // 2. Extract all rows as arrays of cell values
  const allRows = [];
  const mergedCells = [];

  // Collect merged cell info
  if (worksheet._merges) {
    for (const key in worksheet._merges) {
      mergedCells.push(worksheet._merges[key]);
    }
  }

  worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const rowData = [];
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      // Get display value
      let value = cell.value;
      if (value && typeof value === 'object') {
        if (value.result !== undefined) value = value.result;
        else if (value.text) value = value.text;
        else if (value.richText) value = value.richText.map(r => r.text).join('');
        else value = String(value);
      }
      rowData[colNumber - 1] = value != null ? String(value) : '';
    });
    allRows.push({ rowNumber, data: rowData });
  });

  if (allRows.length === 0) {
    throw new Error('The Excel file appears to be empty');
  }

  // 3. Determine max column count
  const maxCols = allRows.reduce((max, row) => Math.max(max, row.data.length), 0);

  // Pad all rows to have the same number of columns
  allRows.forEach(row => {
    while (row.data.length < maxCols) {
      row.data.push('');
    }
  });

  // 4. Separate header rows (rows before the data table) from table rows
  // We'll treat the first few rows as header/metadata and the rest as table data
  // Heuristic: find the first row that looks like a table header (has multiple non-empty cells)
  let headerEndIndex = 0;
  for (let i = 0; i < Math.min(allRows.length, 10); i++) {
    const nonEmpty = allRows[i].data.filter(v => v && v.trim()).length;
    if (nonEmpty >= 3) {
      headerEndIndex = i;
      break;
    }
  }

  // 5. Create PDF in landscape for wider tables
  const doc = new jsPDF({
    orientation: maxCols > 5 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // 6. Render metadata rows at the top
  let yPos = 15;
  doc.setFontSize(9);
  doc.setTextColor(40, 40, 40);

  for (let i = 0; i < headerEndIndex; i++) {
    const text = allRows[i].data.filter(v => v && v.trim()).join('     ');
    if (text.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.text(text, 14, yPos);
      yPos += 5;
    }
  }

  if (headerEndIndex > 0) {
    yPos += 3;
  }

  // 7. Render the table using autotable
  const tableHead = headerEndIndex < allRows.length 
    ? [allRows[headerEndIndex].data]
    : [];
  
  const tableBody = allRows
    .slice(headerEndIndex + 1)
    .map(row => row.data)
    .filter(row => row.some(cell => cell && cell.trim())); // Skip fully empty rows

  autoTable(doc, {
    startY: yPos,
    head: tableHead,
    body: tableBody,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      lineColor: [80, 80, 80],
      lineWidth: 0.25,
      textColor: [30, 30, 30],
      font: 'helvetica',
    },
    headStyles: {
      fillColor: [41, 65, 122],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
    },
    bodyStyles: {
      valign: 'middle',
    },
    alternateRowStyles: {
      fillColor: [240, 243, 248],
    },
    margin: { left: 14, right: 14 },
    tableWidth: 'auto',
  });

  // 8. Convert to ArrayBuffer
  const pdfOutput = doc.output('arraybuffer');
  return pdfOutput;
};
