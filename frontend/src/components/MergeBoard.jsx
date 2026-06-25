import React, { useState, useRef, useEffect } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  FileText, GripVertical, Trash2, FolderPlus,
  Combine, Search, CheckCircle, AlertCircle, History, ChevronDown
} from 'lucide-react';
import { MergeWizardModal } from './MergeWizardModal';

const SortableMergedItem = ({ file, index, onRemove, onTitleChange }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: file.id,
    data: { file, source: 'merged' }
  });

  const combinedStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 999 : 1,
  };

  if (file.isSectionDivider) {
    return (
      <div ref={setNodeRef} style={combinedStyle} className="section-divider glass-card">
        <div {...attributes} {...listeners} style={{ display: 'flex', alignItems: 'center', cursor: 'grab', padding: '0.25rem' }}>
          <GripVertical className="file-item-icon" size={16} />
        </div>
        <div className="section-divider-content" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span className="badge" style={{ background: 'var(--accent-primary)', color: 'white' }}>Section</span>
          <input 
            type="text" 
            value={file.title} 
            onChange={(e) => onTitleChange(file.id, e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="section-title-input"
            placeholder="Section Name"
            style={{ 
              background: 'rgba(255,255,255,0.1)', border: '1px solid var(--border-light)', 
              color: 'var(--text-primary)', padding: '4px 8px', borderRadius: '4px', flex: 1,
              fontWeight: 'bold'
            }}
          />
        </div>
        <button className="btn-icon" onClick={() => onRemove(file.id)} style={{ color: 'var(--danger)', marginLeft: '8px' }}>
          <Trash2 size={16} />
        </button>
      </div>
    );
  }

  return (
    <div ref={setNodeRef} style={combinedStyle} className="file-item glass-card">
      <span className="serial-index">{index + 1}</span>
      <div {...attributes} {...listeners} style={{ display: 'flex', alignItems: 'center', cursor: 'grab', padding: '0.25rem' }}>
        <GripVertical className="file-item-icon" size={16} />
      </div>
      <FileText size={18} className="text-subtle" />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
        <span className="font-medium" style={{ textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {file.name}
        </span>
        <span className="text-subtle" style={{ fontSize: '0.75rem' }}>From: {file.folder}</span>
      </div>
      
      <button className="btn-icon" onClick={() => onRemove(file.id)} style={{ color: 'var(--danger)' }}>
        <Trash2 size={16} />
      </button>
    </div>
  );
};

export const MergeBoard = ({ files, setFiles, sourceFiles, mergeHistory = [], setMergeHistory, metadata, indexOffset }) => {
  const [searchInput, setSearchInput] = useState('');
  const [inputStatus, setInputStatus] = useState(null); // null | 'success' | 'error' | 'duplicate'
  const [statusMessage, setStatusMessage] = useState('');
  const [isMergeWizardOpen, setIsMergeWizardOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const inputRef = useRef(null);
  const statusTimeoutRef = useRef(null);

  const { setNodeRef, isOver } = useDroppable({
    id: 'merge-board-droppable'
  });

  const matchingFiles = searchInput.trim()
    ? sourceFiles.filter(f => f.name.toLowerCase().includes(searchInput.trim().toLowerCase()))
    : [];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;

    if (matchingFiles.length === 0) {
      showStatus('error', `No file found matching "${searchInput}"`);
      return;
    }

    let addedCount = 0;
    const newFiles = [];
    for (const match of matchingFiles) {
      if (!files.some(f => f.id === match.id)) {
        newFiles.push(match);
        addedCount++;
      }
    }

    if (addedCount === 0) {
      showStatus('duplicate', `Matched file(s) already added`);
    } else {
      setFiles(prev => [...prev, ...newFiles]);
      showStatus('success', `Added ${addedCount} file${addedCount > 1 ? 's' : ''}`);
    }

    setSearchInput('');
    inputRef.current?.focus();
  };

  const showStatus = (type, message) => {
    if (statusTimeoutRef.current) clearTimeout(statusTimeoutRef.current);
    setInputStatus(type);
    setStatusMessage(message);
    statusTimeoutRef.current = setTimeout(() => {
      setInputStatus(null);
      setStatusMessage('');
    }, 2500);
  };

  useEffect(() => {
    return () => {
      if (statusTimeoutRef.current) clearTimeout(statusTimeoutRef.current);
    };
  }, []);

  const handleRestoreHistory = (entry) => {
    const restoredFiles = [];
    let missingCount = 0;

    for (const name of entry.files) {
      const found = sourceFiles.find(f => f.name === name);
      if (found) {
        // Prevent duplicating if same file name appears multiple times in history,
        // or just add it (pdf-lib can merge same file twice).
        // Best to give it a unique ID for the sortable context to not break.
        restoredFiles.push({ ...found, id: crypto.randomUUID() });
      } else {
        missingCount++;
      }
    }

    setFiles(restoredFiles);
    
    if (missingCount > 0) {
      showStatus('error', `Restored, but ${missingCount} file(s) are missing from source`);
    } else {
      showStatus('success', 'Restored previous merge state');
    }
    
    setShowHistory(false);
  };

  const handleRemove = (id) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const handleClear = () => {
    setFiles([]);
  };

  const handleAddSection = () => {
    const newSection = {
      id: crypto.randomUUID(),
      isSectionDivider: true,
      title: 'New Section'
    };
    setFiles(prev => [...prev, newSection]);
    showStatus('success', 'Added Section');
  };

  const handleTitleChange = (id, newTitle) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, title: newTitle } : f));
  };

  const handleOpenMergeWizard = () => {
    if (files.length === 0) return;
    const pdfFiles = files.filter(f => f.name?.toLowerCase().endsWith('.pdf'));
    if (pdfFiles.length === 0) {
      showStatus('error', 'No PDF files in the merged list');
      return;
    }
    setIsMergeWizardOpen(true);
  };

  const statusColor = inputStatus === 'success' ? 'var(--success)' 
    : inputStatus === 'duplicate' ? 'var(--warning, #f59e0b)' 
    : inputStatus === 'error' ? 'var(--danger)' 
    : 'transparent';

  return (
    <div className="merged-board glass-panel p-6">
      {/* Header */}
      <div className="flex justify-between items-center" style={{ marginBottom: '1rem', position: 'relative' }}>
        <div>
          <h2 className="font-bold" style={{ fontSize: '1.5rem' }}>
            <span className="text-gradient">Merged Output</span>
          </h2>
          <p className="text-subtle" style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
            {files.length} file{files.length !== 1 ? 's' : ''} ready
          </p>
        </div>
        
        <div className="flex gap-2" style={{ flexWrap: 'wrap', justifyContent: 'flex-end', position: 'relative' }}>
          <button 
            className="btn-primary flex items-center gap-2" 
            onClick={() => setShowHistory(!showHistory)} 
            style={{ background: showHistory ? 'rgba(255,255,255,0.1)' : 'transparent', border: '1px solid var(--border-light)', fontSize: '0.8125rem' }}
          >
            <History size={15} />
            History
            <ChevronDown size={14} style={{ transform: showHistory ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}/>
          </button>
          
          <button 
            className="btn-primary flex items-center gap-2" 
            onClick={handleAddSection}
            style={{ background: 'transparent', border: '1px solid var(--accent-primary)', color: 'var(--accent-primary)', fontSize: '0.8125rem' }}
          >
            <FolderPlus size={15} />
            Add Section
          </button>

          {files.length > 0 && (
            <button 
              className="btn-primary" 
              onClick={handleClear} 
              style={{ background: 'transparent', border: '1px solid var(--danger)', color: 'var(--danger)', fontSize: '0.8125rem' }}
            >
              Clear
            </button>
          )}

          {/* History Dropdown */}
          {showHistory && (
            <div className="history-dropdown">
              <h3 className="history-title">Past Merges</h3>
              {mergeHistory.length === 0 ? (
                <p className="text-subtle" style={{ padding: '1rem', textAlign: 'center', fontSize: '0.8125rem' }}>No history yet.</p>
              ) : (
                <div className="history-list">
                  {mergeHistory.map(entry => (
                    <div key={entry.id} className="history-item" onClick={() => handleRestoreHistory(entry)} style={{ cursor: 'pointer' }} title="Click to restore these files to the board">
                      <div className="history-item-header">
                        <span className="history-date">{new Date(entry.timestamp).toLocaleString()}</span>
                        <span className="badge">{entry.files.length} items</span>
                      </div>
                      <div className="history-files">
                        {entry.files.map((name, i) => (
                          <div key={i} className="history-file-name">
                            <FileText size={12} style={{ color: 'var(--text-secondary)' }} />
                            <span>{name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* File Name Search Input */}
      <form onSubmit={handleSearchSubmit} className="serial-input-wrapper">
        <div className="serial-input-container">
          <Search size={18} className="serial-input-icon" />
          <input
            ref={inputRef}
            type="text"
            className="serial-input"
            placeholder="Enter full file name to add..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          {searchInput && matchingFiles.length > 0 && (
            <span className="serial-match-hint">
              {matchingFiles.length} match{matchingFiles.length !== 1 ? 'es' : ''}
            </span>
          )}
          <button type="submit" className="serial-submit-btn" disabled={!searchInput.trim()}>
            Add
          </button>
        </div>

        {/* Matching preview dropdown */}
        {searchInput.trim() && matchingFiles.length > 0 && (
          <div className="serial-preview-dropdown">
            {matchingFiles.map(f => (
              <div key={f.id} className="serial-preview-item" onClick={() => {
                 if (!files.some(existing => existing.id === f.id)) {
                   setFiles(prev => [...prev, f]);
                   showStatus('success', 'Added file');
                 } else {
                   showStatus('duplicate', 'Already added');
                 }
                 setSearchInput('');
              }}>
                <FileText size={14} style={{ flexShrink: 0, color: 'var(--accent-primary)' }} />
                <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}>{f.name}</span>
                <span className="text-subtle" style={{ fontSize: '0.7rem' }}>{f.folder}</span>
              </div>
            ))}
          </div>
        )}

        {/* Status message */}
        {inputStatus && (
          <div className="serial-status" style={{ color: statusColor }}>
            {inputStatus === 'success' ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
            <span>{statusMessage}</span>
          </div>
        )}
      </form>

      {/* Sortable File List */}
      <div 
        ref={setNodeRef} 
        className="merged-list"
        style={{
          border: isOver ? '2px dashed var(--accent-primary)' : '2px dashed transparent',
          borderRadius: '8px',
          padding: '0.5rem',
          transition: 'all 0.2s ease',
          background: isOver ? 'rgba(59, 130, 246, 0.05)' : 'transparent',
          marginTop: '0.5rem',
        }}
      >
        {files.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-subtle" style={{ padding: '3rem 1rem', textAlign: 'center' }}>
            <Combine size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
            <p style={{ fontSize: '0.9375rem' }}>Drag files here or type a file name above</p>
          </div>
        ) : (
          <SortableContext items={files.map(f => f.id)} strategy={verticalListSortingStrategy}>
            {files.map((file, index) => (
              <SortableMergedItem key={file.id} file={file} index={index} onRemove={handleRemove} onTitleChange={handleTitleChange} />
            ))}
          </SortableContext>
        )}
      </div>

      {/* Merge PDF Button */}
      {files.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <button 
            className="btn-merge-pdf"
            onClick={handleOpenMergeWizard}
          >
            <Combine size={18} />
            <span>Merge PDFs &amp; Download</span>
          </button>
        </div>
      )}

      {/* Merge Wizard Modal */}
      <MergeWizardModal
        isOpen={isMergeWizardOpen}
        onClose={() => setIsMergeWizardOpen(false)}
        files={files}
        metadata={metadata}
        indexOffset={indexOffset}
        mergeHistory={mergeHistory}
        setMergeHistory={setMergeHistory}
      />
    </div>
  );
};
