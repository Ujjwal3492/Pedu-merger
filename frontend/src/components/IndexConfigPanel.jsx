import React, { useState } from 'react';
import { FileSpreadsheet, Eye, Download, Settings } from 'lucide-react';
import { loadTemplate, populateTemplate, exportWorkbook } from '../services/indexTemplateService';
import { calculatePageRanges } from '../services/pdfService';

export const IndexConfigPanel = ({ metadata, setMetadata, indexOffset, setIndexOffset, onPreviewIndex, mergedFiles }) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleDownload = async () => {
    if (mergedFiles.length === 0) {
      alert("Please add some PDF files first!");
      return;
    }
    
    setIsGenerating(true);
    try {
      const rows = await calculatePageRanges(mergedFiles, indexOffset);
      const workbook = await loadTemplate();
      populateTemplate(workbook, metadata, rows);
      await exportWorkbook(workbook, 'Standardized_Index.xlsx');
    } catch (err) {
      console.error(err);
      alert('Failed to generate template: ' + err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const updateMetadata = (field, value) => {
    setMetadata(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="glass-panel p-6" style={{ marginBottom: '1rem' }}>
      <div className="flex justify-between items-center" style={{ marginBottom: '1rem' }}>
        <h2 className="font-bold flex items-center gap-2" style={{ fontSize: '1.25rem' }}>
          <FileSpreadsheet size={20} className="text-accent" />
          <span>Index Configuration</span>
        </h2>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
        <div>
          <label className="text-subtle text-xs uppercase font-bold tracking-wider mb-1 block">Customer</label>
          <input
            type="text"
            className="serial-input w-full"
            placeholder="Customer : ADANI"
            value={metadata.customer || ''}
            onChange={(e) => updateMetadata('customer', e.target.value)}
          />
        </div>
        <div>
          <label className="text-subtle text-xs uppercase font-bold tracking-wider mb-1 block">Rating</label>
          <input
            type="text"
            className="serial-input w-full"
            placeholder="Rating : 500 MVA..."
            value={metadata.rating || ''}
            onChange={(e) => updateMetadata('rating', e.target.value)}
          />
        </div>
        <div>
          <label className="text-subtle text-xs uppercase font-bold tracking-wider mb-1 block">W.O. No & Date</label>
          <input
            type="text"
            className="serial-input w-full"
            placeholder="W.O. No. BHT11547/01 Date: 13-05-2026"
            value={metadata.woDate || ''}
            onChange={(e) => updateMetadata('woDate', e.target.value)}
          />
        </div>
        <div>
          <label className="text-subtle text-xs uppercase font-bold tracking-wider mb-1 block">SQP No</label>
          <input
            type="text"
            className="serial-input w-full"
            placeholder="SQP No. TRN/QA/E/SQP/303"
            value={metadata.sqpNo || ''}
            onChange={(e) => updateMetadata('sqpNo', e.target.value)}
          />
        </div>
        <div>
          <label className="text-subtle text-xs uppercase font-bold tracking-wider mb-1 block">Index Page Offset</label>
          <input
            type="number"
            min="1"
            className="serial-input w-full"
            value={indexOffset}
            onChange={(e) => setIndexOffset(parseInt(e.target.value) || 1)}
            title="Estimated number of pages the Index will take, used to offset the PDF page ranges."
          />
        </div>
      </div>

      <div className="flex gap-3 justify-end mt-4 pt-4" style={{ borderTop: '1px solid var(--border-light)' }}>
        <button 
          onClick={onPreviewIndex} 
          className="btn-secondary flex items-center gap-2" 
          style={{ fontSize: '0.8125rem' }}
        >
          <Eye size={14} />
          Preview Populated Data
        </button>
        <button 
          onClick={handleDownload} 
          disabled={isGenerating || mergedFiles.length === 0}
          className="btn-primary flex items-center gap-2" 
          style={{ fontSize: '0.8125rem' }}
        >
          <Download size={14} />
          {isGenerating ? 'Generating...' : 'Download Filled Template'}
        </button>
      </div>
    </div>
  );
};
