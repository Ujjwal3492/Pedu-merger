import React, { useState, useEffect, useRef } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  X, Download, Upload, FileSpreadsheet, CheckCircle2,
  ChevronRight, Loader2, Combine, AlertCircle, ArrowLeft
} from 'lucide-react';
import { loadTemplate, populateTemplate } from '../services/indexTemplateService';
import { calculatePageRanges } from '../services/pdfService';
import { convertXlsxToPdf } from '../services/workerService';

const STEPS = [
  { label: 'Review Template', icon: FileSpreadsheet },
  { label: 'Choose Source', icon: Upload },
  { label: 'Merge & Download', icon: Combine },
];

export const MergeWizardModal = ({ isOpen, onClose, files, metadata, indexOffset, mergeHistory, setMergeHistory }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [previewRows, setPreviewRows] = useState([]);
  const [xlsxBuffer, setXlsxBuffer] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  // Step 2 state
  const [indexSource, setIndexSource] = useState('generated'); // 'generated' | 'custom'
  const [customXlsxBuffer, setCustomXlsxBuffer] = useState(null);
  const [customFileName, setCustomFileName] = useState('');
  const fileInputRef = useRef(null);

  // Step 3 state
  const [isMerging, setIsMerging] = useState(false);
  const [mergeProgress, setMergeProgress] = useState('');
  const [mergeError, setMergeError] = useState('');
  const [mergeSuccess, setMergeSuccess] = useState(false);

  // Generate XLSX when modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentStep(0);
      setIndexSource('generated');
      setCustomXlsxBuffer(null);
      setCustomFileName('');
      setMergeError('');
      setMergeSuccess(false);
      setMergeProgress('');
      generateXlsx();
    }
  }, [isOpen]);

  const generateXlsx = async () => {
    setIsGenerating(true);
    setGenerateError('');
    try {
      const rows = await calculatePageRanges(files, indexOffset);
      setPreviewRows(rows);
      const workbook = await loadTemplate();
      populateTemplate(workbook, metadata, rows);
      const buffer = await workbook.xlsx.writeBuffer();
      setXlsxBuffer(buffer);
    } catch (err) {
      console.error('Failed to generate XLSX:', err);
      setGenerateError(err.message || 'Failed to generate template');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadXlsx = () => {
    if (!xlsxBuffer) return;
    const blob = new Blob([xlsxBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Standardized_Index.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCustomFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCustomXlsxBuffer(reader.result);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDropCustomFile = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer?.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith('.xlsx')) return;
    setCustomFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCustomXlsxBuffer(reader.result);
    };
    reader.readAsArrayBuffer(file);
  };

  const getActiveXlsxBuffer = () => {
    if (indexSource === 'custom' && customXlsxBuffer) {
      return customXlsxBuffer;
    }
    return xlsxBuffer;
  };

  const canProceedToMerge = () => {
    if (indexSource === 'generated') return !!xlsxBuffer;
    if (indexSource === 'custom') return !!customXlsxBuffer;
    return false;
  };

  const handleMerge = async () => {
    const activeBuffer = getActiveXlsxBuffer();
    if (!activeBuffer) return;

    const pdfFiles = files.filter(f => f.name?.toLowerCase().endsWith('.pdf'));
    if (pdfFiles.length === 0) {
      setMergeError('No PDF files in the merged list');
      return;
    }

    setIsMerging(true);
    setMergeError('');
    setMergeSuccess(false);

    try {
      // Convert XLSX to PDF via worker
      setMergeProgress('Converting index to PDF...');
      const indexPdfBuffer = await convertXlsxToPdf(activeBuffer);

      // Merge PDFs
      setMergeProgress('Creating merged document...');
      const mergedPdf = await PDFDocument.create();

      // Add index pages first
      const indexPdfDoc = await PDFDocument.load(indexPdfBuffer, { ignoreEncryption: true });
      const copiedIndexPages = await mergedPdf.copyPages(indexPdfDoc, indexPdfDoc.getPageIndices());
      copiedIndexPages.forEach((page) => mergedPdf.addPage(page));

      // Add user PDFs & Section Headers
      const helveticaFont = await mergedPdf.embedFont(StandardFonts.HelveticaBold);

      for (let i = 0; i < previewRows.length; i++) {
        const row = previewRows[i];
        
        if (row.isSectionHeader) {
          setMergeProgress(`Creating separator for section: ${row.itemMake}...`);
          // A4 page size
          const page = mergedPdf.addPage([595.28, 841.89]);
          const { width, height } = page.getSize();
          const text = `Section: ${row.itemMake}`;
          const textWidth = helveticaFont.widthOfTextAtSize(text, 24);
          
          page.drawText(text, {
            x: (width - textWidth) / 2,
            y: height / 2,
            size: 24,
            font: helveticaFont,
            color: rgb(0, 0, 0),
          });
        } else if (row.originalFile) {
          setMergeProgress(`Merging file: ${row.itemDetails}...`);
          try {
            const fileBytes = await row.originalFile.fileObj.arrayBuffer();
            const pdf = await PDFDocument.load(fileBytes, { ignoreEncryption: true });
            const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            copiedPages.forEach((page) => mergedPdf.addPage(page));
          } catch (err) {
            console.error(`Error merging ${row.itemDetails}:`, err);
          }
        }
      }

      setMergeProgress('Saving final document...');
      const mergedBytes = await mergedPdf.save();
      const blob = new Blob([mergedBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = 'merged-output.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Save to merge history
      if (setMergeHistory) {
        setMergeHistory(prev => [
          {
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            files: pdfFiles.map(f => f.name)
          },
          ...prev
        ]);
      }

      setMergeSuccess(true);
      setMergeProgress('');
    } catch (err) {
      console.error('Merge error:', err);
      setMergeError(err.message || 'Failed to merge PDFs');
      setMergeProgress('');
    } finally {
      setIsMerging(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="wizard-backdrop" onClick={onClose}>
      <div className="wizard-modal glass-panel" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="wizard-header">
          <h2 className="font-bold" style={{ fontSize: '1.25rem' }}>
            <span className="text-gradient">Merge Wizard</span>
          </h2>
          <button className="btn-icon" onClick={onClose} style={{ color: 'var(--text-secondary)' }}>
            <X size={20} />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="wizard-steps">
          {STEPS.map((step, idx) => {
            const StepIcon = step.icon;
            const isActive = idx === currentStep;
            const isCompleted = idx < currentStep;
            return (
              <React.Fragment key={idx}>
                <div className={`wizard-step ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}>
                  <div className="wizard-step-circle">
                    {isCompleted ? <CheckCircle2 size={18} /> : <StepIcon size={16} />}
                  </div>
                  <span className="wizard-step-label">{step.label}</span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className={`wizard-step-connector ${isCompleted ? 'completed' : ''}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="wizard-content">
          {/* ====== STEP 1: Review Template ====== */}
          {currentStep === 0 && (
            <div className="wizard-step-content">
              {isGenerating ? (
                <div className="wizard-loading">
                  <Loader2 size={32} className="spin-icon" style={{ color: 'var(--accent-primary)' }} />
                  <p className="text-subtle">Generating index template...</p>
                </div>
              ) : generateError ? (
                <div className="wizard-error">
                  <AlertCircle size={32} style={{ color: 'var(--danger)' }} />
                  <p style={{ color: 'var(--danger)' }}>{generateError}</p>
                  <button className="btn-primary" onClick={generateXlsx} style={{ marginTop: '1rem' }}>
                    Retry
                  </button>
                </div>
              ) : (
                <>
                  <div className="wizard-preview-header">
                    <div>
                      <h3 className="font-semibold" style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>Index Preview</h3>
                      <p className="text-subtle" style={{ fontSize: '0.8125rem' }}>
                        {previewRows.length} entries • Review the data below, then download to verify in Excel
                      </p>
                    </div>
                    <button
                      className="wizard-download-btn"
                      onClick={handleDownloadXlsx}
                      disabled={!xlsxBuffer}
                    >
                      <Download size={15} />
                      Download XLSX
                    </button>
                  </div>

                  {/* Metadata summary */}
                  <div className="wizard-meta-summary">
                    <div className="wizard-meta-item">
                      <span className="text-subtle">Customer</span>
                      <span className="font-medium">{metadata.customer || '—'}</span>
                    </div>
                    <div className="wizard-meta-item">
                      <span className="text-subtle">Rating</span>
                      <span className="font-medium">{metadata.rating || '—'}</span>
                    </div>
                    <div className="wizard-meta-item">
                      <span className="text-subtle">W.O. / Date</span>
                      <span className="font-medium">{metadata.woDate || '—'}</span>
                    </div>
                    <div className="wizard-meta-item">
                      <span className="text-subtle">SQP No</span>
                      <span className="font-medium">{metadata.sqpNo || '—'}</span>
                    </div>
                  </div>

                  {/* Preview table */}
                  <div className="wizard-table-wrap">
                    <table className="wizard-table">
                      <thead>
                        <tr>
                          <th>Clause</th>
                          <th>Item Details</th>
                          <th>Item Make</th>
                          <th>MTC No</th>
                          <th>Page No</th>
                          <th>AESL</th>
                          <th>Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, idx) => (
                          <tr key={idx}>
                            <td>{row.clause}</td>
                            <td>{row.itemDetails}</td>
                            <td className="text-subtle">{row.itemMake}</td>
                            <td className="text-subtle">{row.mtcNo}</td>
                            <td className="font-medium">{row.pageNumber}</td>
                            <td className="text-subtle">{row.aesl}</td>
                            <td className="text-subtle">{row.remarks}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ====== STEP 2: Choose Source ====== */}
          {currentStep === 1 && (
            <div className="wizard-step-content">
              <h3 className="font-semibold" style={{ fontSize: '1rem', marginBottom: '0.25rem' }}>Choose Index Source</h3>
              <p className="text-subtle" style={{ fontSize: '0.8125rem', marginBottom: '1.5rem' }}>
                Use the auto-generated template or upload a custom XLSX file you've edited
              </p>

              <div className="wizard-choices">
                {/* Option 1: Use Generated */}
                <div
                  className={`wizard-choice-card ${indexSource === 'generated' ? 'selected' : ''}`}
                  onClick={() => setIndexSource('generated')}
                >
                  <div className="wizard-choice-radio">
                    <div className="wizard-radio-dot" />
                  </div>
                  <div className="wizard-choice-body">
                    <div className="wizard-choice-icon">
                      <FileSpreadsheet size={24} />
                    </div>
                    <div>
                      <h4 className="font-semibold" style={{ fontSize: '0.9375rem' }}>Use Generated Template</h4>
                      <p className="text-subtle" style={{ fontSize: '0.8125rem', marginTop: '0.25rem' }}>
                        Use the auto-generated index from Step 1 as-is
                      </p>
                    </div>
                  </div>
                  {indexSource === 'generated' && (
                    <div className="wizard-choice-check">
                      <CheckCircle2 size={18} />
                    </div>
                  )}
                </div>

                {/* Option 2: Upload Custom */}
                <div
                  className={`wizard-choice-card ${indexSource === 'custom' ? 'selected' : ''}`}
                  onClick={() => {
                    setIndexSource('custom');
                    if (!customXlsxBuffer) {
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <div className="wizard-choice-radio">
                    <div className="wizard-radio-dot" />
                  </div>
                  <div className="wizard-choice-body">
                    <div className="wizard-choice-icon upload-icon">
                      <Upload size={24} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <h4 className="font-semibold" style={{ fontSize: '0.9375rem' }}>Upload Custom XLSX</h4>
                      <p className="text-subtle" style={{ fontSize: '0.8125rem', marginTop: '0.25rem' }}>
                        Upload a manually edited or entirely different Excel file
                      </p>
                    </div>
                  </div>
                  {indexSource === 'custom' && customXlsxBuffer && (
                    <div className="wizard-choice-check">
                      <CheckCircle2 size={18} />
                    </div>
                  )}
                </div>

                {/* File upload drop zone (visible when custom is selected) */}
                {indexSource === 'custom' && (
                  <div
                    className="wizard-upload-zone"
                    onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                    onDrop={handleDropCustomFile}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {customXlsxBuffer ? (
                      <div className="wizard-upload-success">
                        <CheckCircle2 size={20} style={{ color: 'var(--success)' }} />
                        <span className="font-medium">{customFileName}</span>
                        <button
                          className="btn-icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCustomXlsxBuffer(null);
                            setCustomFileName('');
                          }}
                          style={{ color: 'var(--danger)', marginLeft: 'auto' }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <Upload size={24} style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem' }} />
                        <p className="font-medium" style={{ fontSize: '0.875rem' }}>
                          Drop your .xlsx file here or click to browse
                        </p>
                        <p className="text-subtle" style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>
                          Only .xlsx files are accepted
                        </p>
                      </>
                    )}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx"
                  style={{ display: 'none' }}
                  onChange={handleCustomFileUpload}
                />
              </div>
            </div>
          )}

          {/* ====== STEP 3: Merge & Download ====== */}
          {currentStep === 2 && (
            <div className="wizard-step-content">
              {mergeSuccess ? (
                <div className="wizard-success">
                  <div className="wizard-success-icon">
                    <CheckCircle2 size={48} />
                  </div>
                  <h3 className="font-bold" style={{ fontSize: '1.25rem', marginTop: '1rem' }}>
                    Merge Complete!
                  </h3>
                  <p className="text-subtle" style={{ marginTop: '0.5rem', fontSize: '0.9375rem' }}>
                    Your merged PDF has been downloaded successfully.
                  </p>
                  <button className="btn-primary" onClick={onClose} style={{ marginTop: '1.5rem', padding: '0.625rem 2rem' }}>
                    Close
                  </button>
                </div>
              ) : mergeError ? (
                <div className="wizard-error">
                  <AlertCircle size={40} style={{ color: 'var(--danger)' }} />
                  <h3 className="font-semibold" style={{ fontSize: '1rem', marginTop: '0.75rem', color: 'var(--danger)' }}>
                    Merge Failed
                  </h3>
                  <p className="text-subtle" style={{ marginTop: '0.5rem', fontSize: '0.875rem', maxWidth: '400px', textAlign: 'center' }}>
                    {mergeError}
                  </p>
                  <div className="flex gap-2" style={{ marginTop: '1.5rem' }}>
                    <button className="btn-secondary" onClick={() => { setMergeError(''); setCurrentStep(1); }}>
                      <ArrowLeft size={14} /> Go Back
                    </button>
                    <button className="btn-primary" onClick={() => { setMergeError(''); handleMerge(); }}>
                      Retry
                    </button>
                  </div>
                </div>
              ) : (
                <div className="wizard-processing">
                  <div className="wizard-processing-spinner">
                    <Loader2 size={48} className="spin-icon" />
                  </div>
                  <h3 className="font-semibold" style={{ fontSize: '1.125rem', marginTop: '1rem' }}>
                    {mergeProgress || 'Starting merge...'}
                  </h3>
                  <p className="text-subtle" style={{ marginTop: '0.5rem', fontSize: '0.8125rem' }}>
                    Please don't close this window
                  </p>
                  <div className="wizard-progress-bar">
                    <div className="wizard-progress-bar-fill" />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        {!(currentStep === 2 && (mergeSuccess || isMerging)) && (
          <div className="wizard-footer">
            <div>
              {currentStep > 0 && currentStep < 2 && (
                <button
                  className="wizard-nav-btn back"
                  onClick={() => setCurrentStep(prev => prev - 1)}
                >
                  <ArrowLeft size={15} />
                  Back
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button className="wizard-nav-btn cancel" onClick={onClose}>
                Cancel
              </button>
              {currentStep === 0 && (
                <button
                  className="wizard-nav-btn next"
                  onClick={() => setCurrentStep(1)}
                  disabled={!xlsxBuffer || isGenerating}
                >
                  Next
                  <ChevronRight size={15} />
                </button>
              )}
              {currentStep === 1 && (
                <button
                  className="wizard-nav-btn merge"
                  onClick={() => { setCurrentStep(2); handleMerge(); }}
                  disabled={!canProceedToMerge()}
                >
                  <Combine size={15} />
                  Merge & Download
                </button>
              )}
              {currentStep === 2 && mergeError && (
                <button
                  className="wizard-nav-btn next"
                  onClick={() => { setMergeError(''); handleMerge(); }}
                >
                  Retry
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
