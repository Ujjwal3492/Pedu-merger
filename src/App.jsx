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
import { UploadCloud, ArrowLeft, FolderOpen, Layers } from 'lucide-react';
import { Routes, Route, Link } from 'react-router-dom';

function App() {
  const [sourceFiles, setSourceFiles] = useState([]);
  const [mergedFiles, setMergedFiles] = useState([]);
  const [mergeHistory, setMergeHistory] = useState([]);
  const [isDraggingOverApp, setIsDraggingOverApp] = useState(false);
  const [activeDragItem, setActiveDragItem] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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

    const timeoutId = setTimeout(saveState, 500);
    return () => clearTimeout(timeoutId);
  }, [sourceFiles, mergedFiles, mergeHistory, isLoaded]);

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
        setMergedFiles(items => {
          const oldIndex = items.findIndex(item => item.id === active.id);
          const newIndex = items.findIndex(item => item.id === over.id);
          return arrayMove(items, oldIndex, newIndex);
        });
      }
    }
  };

  if (!isLoaded) return null;

  return (
    <>
      <div className={`drop-overlay ${isDraggingOverApp ? 'active' : ''}`} style={{ display: isDraggingOverApp ? 'flex' : 'none' }}>
        <UploadCloud size={64} style={{ color: 'var(--accent-primary)', marginBottom: '1rem' }} />
        <h2 className="font-bold" style={{ fontSize: '1.5rem' }}>Drop Folders Here</h2>
        <p className="text-subtle" style={{ marginTop: '0.5rem' }}>Drop one or multiple folders and files will be categorized automatically.</p>
      </div>

      <Routes>
        <Route path="/" element={<Dashboard />} />

        <Route path="/merge" element={
          <div className="workspace-shell">
            <header className="workspace-topbar">
              <Link to="/" className="btn-back-red">
                <ArrowLeft size={18} />
                Back
              </Link>
              <div className="workspace-title">
                <FolderOpen size={20} />
                <div>
                  <h1>Merge PDF</h1>
                  <p>Load folders, arrange PDFs, then export one file.</p>
                </div>
              </div>
            </header>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
              <div className="merge-workspace-layout">
                <section className="source-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Source Folders</h2>
                      <p>Browse or drop folders, then drag files into the output list.</p>
                    </div>
                  </div>
                  <FolderView
                    files={sourceFiles.filter(sf => !mergedFiles.some(mf => mf.id === sf.id))}
                    onRemoveFolder={handleRemoveFolder}
                    onAddAllToMerge={handleAddAllToMerge}
                    onFilesSelected={handleFilesSelected}
                  />
                </section>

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
                  <div className="drag-preview-chip">
                    <span>{activeDragItem.name}</span>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        } />

        <Route path="/restructure" element={
          <div className="workspace-shell restructure-route-shell">
            <header className="workspace-topbar">
              <Link to="/" className="btn-back-red">
                <ArrowLeft size={18} />
                Back
              </Link>
              <div className="workspace-title">
                <Layers size={20} />
                <div>
                  <h1>Restructure PDF</h1>
                  <p>Use the visual page board to reorder and inject pages.</p>
                </div>
              </div>
            </header>
            <RestructureBoard />
          </div>
        } />
      </Routes>
    </>
  );
}

export default App;
