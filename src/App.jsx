import { useState, useEffect } from 'react';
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
import { FolderView } from './components/FolderView';
import { MergeBoard } from './components/MergeBoard';
import { Dashboard } from './components/Dashboard';
import { RestructureBoard } from './components/RestructureBoard';
import { UploadCloud, ArrowLeft } from 'lucide-react';
import { Routes, Route, Link } from 'react-router-dom';

function App() {
  const [sourceFiles, setSourceFiles] = useState([]);
  const [mergedFiles, setMergedFiles] = useState([]);
  const [mergeHistory, setMergeHistory] = useState([]);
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
        
        if (storedSource) setSourceFiles(storedSource);
        if (storedMerged) setMergedFiles(storedMerged);
        if (storedHistory) setMergeHistory(storedHistory);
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
      } catch (err) {
        console.error('Failed to save state to IndexedDB', err);
      }
    };
    
    // Debounce the save slightly
    const timeoutId = setTimeout(saveState, 500);
    return () => clearTimeout(timeoutId);
  }, [sourceFiles, mergedFiles, mergeHistory, isLoaded]);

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
    setMergedFiles(prev => {
      const existing = new Set(prev.map(f => f.id));
      const newOnes = folderFiles.filter(f => !existing.has(f.id));
      return [...prev, ...newOnes];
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

      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/merge" element={
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%' }}>
            <Link 
              to="/"
              className="btn-back-red" 
            >
              <ArrowLeft size={18} />
              Back
            </Link>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <div className="dashboard-layout" style={{ height: 'calc(100vh - 100px)' }}>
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

                <MergeBoard 
                  files={mergedFiles} 
                  setFiles={setMergedFiles} 
                  sourceFiles={sourceFiles} 
                  mergeHistory={mergeHistory}
                  setMergeHistory={setMergeHistory}
                />
              </div>

              <DragOverlay>
                {activeDragItem ? (
                  <div className="file-item glass-card" style={{ opacity: 0.85, transform: 'scale(1.03)' }}>
                    <span className="font-medium">{activeDragItem.name}</span>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        } />
        
        <Route path="/restructure" element={
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%' }}>
            <Link 
              to="/"
              className="btn-back-red" 
            >
              <ArrowLeft size={18} />
              Back
            </Link>
            <RestructureBoard />
          </div>
        } />
      </Routes>
    </>
  );
}

export default App;
