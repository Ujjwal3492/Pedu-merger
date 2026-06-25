import ExcelJS from 'exceljs';
import fs from 'fs';

async function extractLogo() {
  const buffer = fs.readFileSync('public/templates/index-template.xlsx');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  
  const media = workbook.model.media;
  if (media && media.length > 0) {
    for (const m of media) {
      console.log(`Found: ${m.name}.${m.extension} (${m.buffer.byteLength} bytes)`);
      // Check first bytes to detect actual format
      const buf = Buffer.from(m.buffer);
      const header = buf.slice(0, 8).toString('hex');
      console.log(`First 8 bytes (hex): ${header}`);
      
      // PNG starts with 89504e47
      if (header.startsWith('89504e47')) {
        console.log('Detected: PNG format');
        fs.writeFileSync('public/templates/logo.png', buf);
        console.log('Saved as public/templates/logo.png');
      }
      // JPEG starts with ffd8ff
      else if (header.startsWith('ffd8ff')) {
        console.log('Detected: JPEG format');
        fs.writeFileSync('public/templates/logo.jpg', buf);
        console.log('Saved as public/templates/logo.jpg');
      }
      // EMF starts with 01000000
      else if (header.startsWith('01000000')) {
        console.log('Detected: EMF format (Windows Enhanced Metafile)');
        fs.writeFileSync('template_logo.emf', buf);
        console.log('EMF cannot be used in jsPDF directly.');
        console.log('The logo will need to be provided as PNG/JPG.');
      }
      else {
        console.log('Unknown format. Saving raw bytes...');
        fs.writeFileSync(`template_logo_raw.${m.extension}`, buf);
      }
    }
  }
}

extractLogo().catch(console.error);
