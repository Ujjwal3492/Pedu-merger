import ExcelJS from 'exceljs';
import fs from 'fs';

async function inspectTemplate() {
  const buffer = fs.readFileSync('Standardized_Index (2) (1).xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const ws = workbook.worksheets[0];
  
  // Key rows content and styles
  console.log('\n=== ALL ROWS ===');
  for (let r = 1; r <= 15; r++) {
    const row = ws.getRow(r);
    const values = [];
    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      let val = cell.value;
      if (val && typeof val === 'object' && val.richText) {
        val = val.richText.map(rt => rt.text).join('');
      }
      values.push(val != null ? String(val) : '');
    }
    console.log(`Row ${r} (h=${row.height}): ${JSON.stringify(values)}`);
  }
}

inspectTemplate().catch(console.error);
