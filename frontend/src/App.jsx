import React, { useState, useEffect, useRef } from 'react';
import { 
  DndContext, 
  DragOverlay, 
  closestCorners, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors 
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { get, set } from 'idb-keyval';
import { handleDataTransfer, handleFileInput } from './utils/fileUtils';
import { calculatePageRanges } from './services/pdfService';
import { FolderView } from './components/FolderView';
import { MergeBoard } from './components/MergeBoard';
import { IndexConfigPanel } from './components/IndexConfigPanel';
import { UploadCloud } from 'lucide-react';

function App() {
  const [sourceFiles, setSourceFiles] = useState([]);
  const [mergedFiles, setMergedFiles] = useState([]);
  const [mergeHistory, setMergeHistory] = useState([]);
  const [metadata, setMetadata] = useState({
    sqpNo: "SQP No. TRN/QA/E/SQP/303",
    woDate: "W.O. No.  BHT11547/01                        Date: 13-05-2026",
    customer: "Customer :  ADANI",
    rating: "Rating : 500 MVA, 765 kV, 1-Phase Transformer"
  });
  const [indexOffset, setIndexOffset] = useState(1);
  const [previewRows, setPreviewRows] = useState([]);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isDraggingOverApp, setIsDraggingOverApp] = useState(false);
  const [activeDragItem, setActiveDragItem] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Load state from IndexedDB on mount
  useEffect(() => {
    const loadState = async () => {
      try {
        const storedSource = await get('sourceFiles');
        const storedMerged = await get('mergedFiles');
        const storedHistory = await get('mergeHistory');
        const storedMetadata = await get('metadata');
        const storedIndexOffset = await get('indexOffset');
        
        if (storedSource) setSourceFiles(storedSource);
        if (storedMerged) setMergedFiles(storedMerged);
        if (storedHistory) setMergeHistory(storedHistory);
        if (storedMetadata) setMetadata(storedMetadata);
        if (storedIndexOffset !== undefined) setIndexOffset(storedIndexOffset);
      } catch (err) {
        console.error('Failed to load state from IndexedDB', err);
      } finally {
        setIsLoaded(true);
      }
    };
    loadState();
  }, []);

  // Save state to IndexedDB on changes
  useEffect(() => {
    if (!isLoaded) return;
    
    const saveState = async () => {
      try {
        await set('sourceFiles', sourceFiles);
        await set('mergedFiles', mergedFiles);
        await set('mergeHistory', mergeHistory);
        await set('metadata', metadata);
        await set('indexOffset', indexOffset);
      } catch (err) {
        console.error('Failed to save state to IndexedDB', err);
      }
    };
    
    // Debounce the save slightly
    const timeoutId = setTimeout(saveState, 500);
    return () => clearTimeout(timeoutId);
  }, [sourceFiles, mergedFiles, mergeHistory, metadata, indexOffset, isLoaded]);

  const handlePreviewIndex = async () => {
    const rows = await calculatePageRanges(mergedFiles, indexOffset);
    setPreviewRows(rows);
    setIsPreviewModalOpen(true);
  };

  // Handle native file dropping to load folders
  useEffect(() => {
    const handleDragOver = (e) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.types.includes('Files')) {
        setIsDraggingOverApp(true);
      }
    };

    const handleDragLeave = (e) => {
      e.preventDefault();
      if (!e.relatedTarget || e.relatedTarget.nodeName === 'HTML') {
        setIsDraggingOverApp(false);
      }
    };

    const handleDrop = async (e) => {
      e.preventDefault();
      setIsDraggingOverApp(false);
      
      if (e.dataTransfer && e.dataTransfer.items) {
        const files = await handleDataTransfer(e.dataTransfer);
        if (files.length > 0) {
          setSourceFiles(prev => {
            const newFiles = files.filter(f => !prev.some(p => p.name === f.name && p.folder === f.folder));
            return [...prev, ...newFiles];
          });
        }
      }
    };

    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, []);

  // Process files selected via the webkitdirectory hidden input
  const handleFilesSelected = (fileList) => {
    const files = handleFileInput(fileList);
    if (files.length > 0) {
      setSourceFiles(prev => {
        const newFiles = files.filter(f => !prev.some(p => p.name === f.name && p.folder === f.folder));
        return [...prev, ...newFiles];
      });
    }
  };

  const handleRemoveFolder = (folderName) => {
    setSourceFiles(prev => prev.filter(f => f.folder !== folderName));
    setMergedFiles(prev => prev.filter(f => f.folder !== folderName));
  };

  const handleAddAllToMerge = (folderFiles) => {
    if (!folderFiles || folderFiles.length === 0) return;
    const folderName = folderFiles[0].folder;

    setMergedFiles(prev => {
      const existing = new Set(prev.map(f => f.id));
      const newOnes = folderFiles.filter(f => !existing.has(f.id));
      if (newOnes.length === 0) return prev;

      const newSection = {
        id: crypto.randomUUID(),
        isSectionDivider: true,
        title: folderName || 'New Section'
      };

      return [...prev, newSection, ...newOnes];
    });
  };

  const handleDragStart = (event) => {
    setActiveDragItem(event.active.data.current?.file);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveDragItem(null);
    if (!over) return;

    const activeFile = active.data.current?.file;
    const source = active.data.current?.source;

    if (source === 'folder' && (over.id === 'merge-board-droppable' || over.data.current?.source === 'merged')) {
      if (!mergedFiles.some(f => f.id === activeFile.id)) {
        setMergedFiles(prev => [...prev, activeFile]);
      }
      return;
    }

    if (source === 'merged' && over.data.current?.source === 'merged') {
      if (active.id !== over.id) {
        setMergedFiles((items) => {
          const oldIndex = items.findIndex(item => item.id === active.id);
          const newIndex = items.findIndex(item => item.id === over.id);
          return arrayMove(items, oldIndex, newIndex);
        });
      }
    }
  };

  if (!isLoaded) {
    return null; // Don't render until state is loaded from IndexedDB
  }

  return (
    <>
      <div
        className={`drop-overlay ${isDraggingOverApp ? 'active' : ''}`}
        style={{ display: isDraggingOverApp ? 'flex' : 'none' }}
      >
        <UploadCloud size={64} style={{ color: 'var(--accent-primary)', marginBottom: '1rem' }} />
        <h2 className="font-bold" style={{ fontSize: '1.5rem' }}>
          <span className="text-gradient">Drop Folders Here</span>
        </h2>
        <p className="text-subtle" style={{ marginTop: '0.5rem' }}>
          Drop one or multiple folders — files will be categorized automatically
        </p>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="dashboard-layout">
          <div className="glass-panel p-6" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <h1 className="font-bold" style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
              <span className="text-gradient">Source Folders</span>
            </h1>
            <FolderView 
              files={sourceFiles} 
              onRemoveFolder={handleRemoveFolder}
              onAddAllToMerge={handleAddAllToMerge}
              onFilesSelected={handleFilesSelected}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <IndexConfigPanel 
              metadata={metadata} 
              setMetadata={setMetadata} 
              indexOffset={indexOffset} 
              setIndexOffset={setIndexOffset} 
              onPreviewIndex={handlePreviewIndex}
              mergedFiles={mergedFiles}
            />
            
            <MergeBoard 
              files={mergedFiles} 
              setFiles={setMergedFiles} 
              sourceFiles={sourceFiles} 
              mergeHistory={mergeHistory}
              setMergeHistory={setMergeHistory}
              metadata={metadata}
              indexOffset={indexOffset}
            />
          </div>
        </div>

        {/* Simple Preview Modal */}
        {isPreviewModalOpen && (
          <div className="modal-backdrop" onClick={() => setIsPreviewModalOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="glass-panel p-6" onClick={(e) => e.stopPropagation()} style={{ width: '90%', maxWidth: '800px', maxHeight: '80vh', overflowY: 'auto' }}>
              <h2 className="font-bold text-xl mb-4">Index Preview</h2>
              <div className="mb-4 text-sm text-subtle">
                <p><strong>Customer:</strong> {metadata.customer}</p>
                <p><strong>Rating:</strong> {metadata.rating}</p>
                <p><strong>Details:</strong> {metadata.sqpNo} | {metadata.woDate}</p>
              </div>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-light)' }}>
                    <th className="py-2">Clause</th>
                    <th className="py-2">Item Details</th>
                    <th className="py-2">Item Make</th>
                    <th className="py-2">MTC No</th>
                    <th className="py-2">Page No</th>
                    <th className="py-2">AESL</th>
                    <th className="py-2">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td className="py-2 text-sm">{row.clause}</td>
                      <td className="py-2 text-sm">{row.itemDetails}</td>
                      <td className="py-2 text-sm text-subtle">{row.itemMake}</td>
                      <td className="py-2 text-sm text-subtle">{row.mtcNo}</td>
                      <td className="py-2 text-sm font-medium">{row.pageNumber}</td>
                      <td className="py-2 text-sm text-subtle">{row.aesl}</td>
                      <td className="py-2 text-sm text-subtle">{row.remarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-6 flex justify-end">
                <button className="btn-secondary" onClick={() => setIsPreviewModalOpen(false)}>Close Preview</button>
              </div>
            </div>
          </div>
        )}

        <DragOverlay>
          {activeDragItem ? (
            <div className="file-item glass-card" style={{ opacity: 0.85, transform: 'scale(1.03)' }}>
              <span className="font-medium">{activeDragItem.name}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  );
}

export default App;
