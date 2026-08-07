import { useState, useRef, useEffect } from 'react';
import { 
  DndContext, 
  DragOverlay, 
  closestCorners, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  useDroppable,
  defaultDropAnimationSideEffects
} from '@dnd-kit/core';
import { 
  SortableContext, 
  useSortable, 
  arrayMove, 
  rectSortingStrategy,
  sortableKeyboardCoordinates
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { UploadCloud, FilePlus, Layers, File, X, Loader2, Trash2, RotateCw } from 'lucide-react';
import { PDFDocument, degrees } from 'pdf-lib';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// Sortable Item Component
const SortableItem = ({ item, onPreview, onDelete }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: item
  });

  const [isInView, setIsInView] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { rootMargin: '300px' }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const setRefs = (node) => {
    setNodeRef(node);
    containerRef.current = node;
  };

  const sourceStyle = item.sourceColor ? { '--source-color': item.sourceColor } : {};
  const style = {
    ...sourceStyle,
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 999 : 1,
  };

  if (item.type === 'preparedPdf') {
    return (
      <div 
        ref={setRefs} 
        {...attributes} 
        {...listeners} 
        className="glass-card restructure-page-card" 
        data-page-id={item.id}
        style={{ ...style, height: '180px', width: '130px', background: 'rgba(59, 130, 246, 0.05)', border: '2px dashed var(--source-color, var(--accent-primary))' }}
      >
        <div className="restructure-page-thumbnail">
          {isInView ? (
            <Document file={item.previewUrl}>
              <Page pageNumber={1} width={110} renderTextLayer={false} renderAnnotationLayer={false} />
            </Document>
          ) : (
            <div style={{ width: 110, height: 155, background: 'rgba(0,0,0,0.05)' }}></div>
          )}
          <div className="restructure-page-overlay"></div>
        </div>
        <span className="restructure-page-title font-bold" title={item.filename}>
          {item.filename}
        </span>
        <span className="restructure-page-count text-subtle">{item.pageCount} pages</span>
        <div className="restructure-page-corner-badge source-badge" title={`PDF ${item.sourceNumber}: drag to insert`}>
          {item.sourceNumber ?? <Layers size={12} />}
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={setRefs} 
      {...attributes} 
      {...listeners} 
      onClick={() => onPreview(item)}
      className="glass-card restructure-page-card" 
      data-page-id={item.id}
      style={{ ...style, height: '180px', width: '130px', background: item.parentPdf === 'Base PDF' ? undefined : 'rgba(59, 130, 246, 0.05)', border: item.parentPdf === 'Base PDF' ? undefined : '2px dashed var(--source-color, var(--accent-primary))' }}
    >
      <div className="restructure-page-thumbnail">
        {isInView ? (
          <Document file={item.previewUrl}>
            <Page pageNumber={item.originalPageNumber} width={110} renderTextLayer={false} renderAnnotationLayer={false} rotate={item.rotation || 0} />
          </Document>
        ) : (
          <div style={{ width: 110, height: 155, background: 'rgba(0,0,0,0.05)' }}></div>
        )}

        {/* Translucent Overlay */}
        <div className="restructure-page-overlay"></div>
        
        {/* Badge */}
        <div className="restructure-preview-badge">
          Click to Preview
        </div>
        
        {/* Delete Button */}
        {onDelete && (
          <button 
            className="delete-page-btn"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.id);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            title="Remove page"
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>
      <span className="restructure-page-title font-bold" title={`${item.parentPdf} - Pg ${item.originalPageNumber}`}>
        {item.parentPdf === 'Base PDF' ? `Page ${item.originalPageNumber}` : `${item.parentPdf} (Pg ${item.originalPageNumber})`}
      </span>
      {item.parentPdf !== 'Base PDF' && (
        <div className="restructure-page-corner-badge source-badge" title={`Inserted from PDF ${item.sourceNumber ?? ''}`}>
          {item.sourceNumber ?? <Layers size={12} />}
        </div>
      )}
    </div>
  );
};

// Droppable Container wrapper
const DroppableContainer = ({ id, items, strategy, className, style, children }) => {
  const { setNodeRef } = useDroppable({ id });
  return (
    <SortableContext id={id} items={items} strategy={strategy}>
      <div ref={setNodeRef} className={className} style={style}>
        {children}
      </div>
    </SortableContext>
  );
};

// Full Size Preview Modal Component
const PagePreviewModal = ({ item, onClose, onRotate }) => {
  if (!item) return null;

  return (
    <div 
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem'
      }} 
      onClick={onClose}
    >
      <div 
        style={{
          position: 'relative',
          maxHeight: '90vh',
          maxWidth: '90vw',
          overflow: 'auto',
          backgroundColor: '#fff',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
        }} 
        onClick={e => e.stopPropagation()}
      >
        <button 
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            backgroundColor: 'rgba(0,0,0,0.5)',
            color: '#fff',
            border: 'none',
            borderRadius: '50%',
            padding: '0.5rem',
            cursor: 'pointer',
            zIndex: 10
          }}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        {item.type === 'page' && (
          <button 
            style={{
              position: 'absolute',
              bottom: '2rem',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: 'var(--accent-primary, #8b5cf6)',
              backgroundImage: 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)',
              color: '#fff',
              border: 'none',
              borderRadius: '24px',
              padding: '0.75rem 1.5rem',
              cursor: 'pointer',
              zIndex: 10,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 10px 25px -5px rgba(139, 92, 246, 0.5)',
              fontWeight: 'bold',
              transition: 'transform 0.2s, box-shadow 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateX(-50%) scale(1.05)';
              e.currentTarget.style.boxShadow = '0 15px 30px -5px rgba(139, 92, 246, 0.6)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateX(-50%) scale(1)';
              e.currentTarget.style.boxShadow = '0 10px 25px -5px rgba(139, 92, 246, 0.5)';
            }}
            onClick={(e) => {
              e.stopPropagation();
              onRotate(item.id);
            }}
          >
            <RotateCw size={20} /> Rotate
          </button>
        )}
        <Document 
          file={item.previewUrl} 
          loading={
            <div style={{ padding: '5rem', color: '#000', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ animation: 'spin 1s linear infinite', marginBottom: '1rem' }}><Loader2 size={32} /></div>
              Loading full size preview...
            </div>
          }
        >
          <Page pageNumber={item.originalPageNumber} width={window.innerWidth * 0.6} rotate={item.rotation || 0} />
        </Document>
      </div>
    </div>
  );
};

export const RestructureBoard = () => {
  const [basePdf, setBasePdf] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [preparationPdfs, setPreparationPdfs] = useState([]);
  const [pages, setPages] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  
  const handleRotatePage = (id) => {
    setPages(prev => prev.map(p => {
      if (p.id === id) {
        const updated = { ...p, rotation: ((p.rotation || 0) + 90) % 360 };
        setPreviewItem(currentPreview => currentPreview?.id === id ? updated : currentPreview);
        return updated;
      }
      return p;
    }));
  };

  const handleDeletePage = (id) => {
    setPages(prev => prev.filter(p => p.id !== id));
  };
  
  const fileInputRef = useRef(null);
  const addPdfInputRef = useRef(null);
  const activeDragRef = useRef(null);
  const nextSourceNumberRef = useRef(1);

  const sourceColors = [
    '#3b82f6',
    '#10b981',
    '#f59e0b',
    '#ec4899',
    '#8b5cf6',
    '#06b6d4',
    '#ef4444',
    '#84cc16'
  ];

  const createId = (prefix) => `${prefix}-${crypto.randomUUID()}`;

  const createPageItemsFromPreparedPdf = (preparedPdf) => {
    const sourcePdfId = createId('inj');
    return Array.from({ length: preparedPdf.pageCount }, (_, index) => ({
      id: createId('page'),
      type: 'page',
      sourcePdfId,
      originalPageNumber: index + 1,
      parentPdf: preparedPdf.filename,
      fileObject: preparedPdf.file,
      previewUrl: preparedPdf.previewUrl,
      sourceNumber: preparedPdf.sourceNumber,
      sourceColor: preparedPdf.sourceColor
    }));
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Load Base PDF
  const handleBasePdfUpload = async (file) => {
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) return;
    
    setIsLoading(true);
    try {
      const previewUrl = URL.createObjectURL(file);
      const pdf = await pdfjs.getDocument(previewUrl).promise;
      const pageCount = pdf.numPages;
      
      const sourcePdfId = createId('base');
      const pages = [];
      for (let i = 1; i <= pageCount; i++) {
        pages.push({
          id: createId('page'),
          sourcePdfId,
          type: 'page',
          originalPageNumber: i,
          parentPdf: 'Base PDF',
          fileObject: file,
          previewUrl
        });
      }

      setBasePdf({ name: file.name, file, pageCount, previewUrl });
      setPages(pages);
    } catch (err) {
      console.error('Failed to load PDF', err);
      alert('Failed to load PDF. Please ensure it is a valid PDF file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDropBase = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleBasePdfUpload(e.dataTransfer.files[0]);
    }
  };

  // Add Injectable PDFs
  const handleAddInjectable = async (files) => {
    const validFiles = Array.from(files).filter(f => f.name.toLowerCase().endsWith('.pdf'));
    if (validFiles.length === 0) return;
    
    setIsLoading(true);
    try {
      const newPdfs = [];
      for (const file of validFiles) {
        // Yield to the event loop
        await new Promise(resolve => setTimeout(resolve, 10));

        const previewUrl = URL.createObjectURL(file);
        const pdf = await pdfjs.getDocument(previewUrl).promise;
        const pageCount = pdf.numPages;
        
        const sourceNumber = nextSourceNumberRef.current;
        nextSourceNumberRef.current += 1;
        const sourceColor = sourceColors[(sourceNumber - 1) % sourceColors.length];

        newPdfs.push({
          id: createId('prep'),
          type: 'preparedPdf',
          file: file,
          previewUrl,
          sourceNumber,
          sourceColor,
          filename: file.name,
          pageCount: pageCount
        });
      }
      
      setPreparationPdfs(prev => [...prev, ...newPdfs]);
    } catch (err) {
      console.error('Failed to load injected PDF', err);
      alert('Failed to load injected PDF.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDropInjectable = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      handleAddInjectable(e.dataTransfer.files);
    }
  };

  const findContainer = (id) => {
    if (id === 'left') return 'left';
    if (id === 'pages') return 'pages';
    if (preparationPdfs.some(p => p?.id === id)) return 'left';
    if (pages.some(p => p?.id === id)) return 'pages';
    return null;
  };

  const handleDragStart = (event) => {
    setActiveId(event.active.id);
    const container = findContainer(event.active.id);
    const item = container === 'left'
      ? preparationPdfs.find(p => p.id === event.active.id)
      : pages.find(p => p.id === event.active.id);

    activeDragRef.current = { container, item };
  };

  const handleDragOver = (event) => {
    const { active, over } = event;
    if (!over) return;
    
    const activeContainer = findContainer(active.id);
    const overContainer = findContainer(over.id);
    
    // We only care if we cross containers or sort within pages
    if (!activeContainer || !overContainer || activeContainer === overContainer) return;

    const originalItem = activeDragRef.current?.item;
    const isPreparedPdf = originalItem?.type === 'preparedPdf';

    if (activeContainer === 'left' && overContainer === 'pages' && isPreparedPdf) {
      setPreparationPdfs(prev => prev.filter(p => p.id !== active.id));
      setPages(prev => {
        const overIndex = over.id === 'pages' ? prev.length : prev.findIndex(p => p.id === over.id);
        const newIndex = overIndex >= 0 ? overIndex : prev.length;
        const next = [...prev];
        if (!next.some(item => item.id === originalItem.id)) {
          next.splice(newIndex, 0, originalItem);
        }
        return next;
      });
    } else if (activeContainer === 'pages' && overContainer === 'pages' && isPreparedPdf) {
      setPages(prev => {
        const oldIndex = prev.findIndex(p => p.id === originalItem.id);
        const newIndex = over.id === 'pages' ? prev.length - 1 : prev.findIndex(p => p.id === over.id);

        if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return prev;
        return arrayMove(prev, oldIndex, newIndex);
      });
    } else if (activeContainer === 'pages' && overContainer === 'left' && isPreparedPdf) {
      setPages(prev => prev.filter(p => p.id !== active.id));
      setPreparationPdfs(prev => {
        if (prev.some(p => p.id === originalItem.id)) return prev;
        const next = [...prev];
        next.push(originalItem);
        return next;
      });
    }
  };

  const getVisualInsertIndex = (event, transientId, fallbackIndex) => {
    const activeRect = event.active.rect.current.translated || event.active.rect.current.initial;
    const pageCards = Array.from(document.querySelectorAll('.restructure-pages-scroll [data-page-id]'))
      .filter(node => node.dataset.pageId !== transientId);

    if (!activeRect || pageCards.length === 0) return fallbackIndex;

    const centerX = activeRect.left + activeRect.width / 2;
    const centerY = activeRect.top + activeRect.height / 2;

    for (let index = 0; index < pageCards.length; index++) {
      const rect = pageCards[index].getBoundingClientRect();

      if (centerY < rect.top) return index;
      if (centerY <= rect.bottom && centerX < rect.left + rect.width / 2) return index;
    }

    return pageCards.length;
  };

  const handleDragEnd = async (event) => {
    const { active, over } = event;
    const originalItem = activeDragRef.current?.item;
    setActiveId(null);
    activeDragRef.current = null;
    
    if (!originalItem) return;

    const activeContainer = findContainer(active.id);
    const overContainer = over ? findContainer(over.id) : null;

    if (originalItem.type === 'preparedPdf') {
      // If dropped explicitly back on the left side, revert it
      if (overContainer === 'left') {
        setPages(prev => prev.filter(p => p.id !== originalItem.id));
        setPreparationPdfs(prev => prev.some(p => p.id === originalItem.id) ? prev : [...prev, originalItem]);
      } else {
        // If dropped ANYWHERE else (even if they missed the dropzone), assume they want to insert it
        setIsLoading(true);
        try {
          const newPages = createPageItemsFromPreparedPdf(originalItem);

          setPages(prev => {
            const withoutTransient = prev.filter(p => p.id !== originalItem.id);
            const transientIndex = prev.findIndex(p => p.id === originalItem.id);
            const overIndex = over ? withoutTransient.findIndex(p => p.id === over.id) : -1;
            const fallbackIndex = transientIndex !== -1
              ? transientIndex
              : (over?.id === 'pages' || overIndex === -1)
                ? withoutTransient.length
                : overIndex;
            
            let insertIndex;
            try {
              insertIndex = getVisualInsertIndex(event, originalItem.id, fallbackIndex);
            } catch (e) {
              insertIndex = fallbackIndex;
            }

            const next = [...withoutTransient];
            next.splice(Math.max(0, Math.min(insertIndex, next.length)), 0, ...newPages);
            return next;
          });
          setPreparationPdfs(prev => prev.filter(p => p.id !== originalItem.id));
        } catch (err) {
          console.error('Extraction failed', err);
          setPages(prev => prev.filter(p => p.id !== originalItem.id));
          setPreparationPdfs(prev => prev.some(p => p.id === originalItem.id) ? prev : [...prev, originalItem]);
        } finally {
          setIsLoading(false);
        }
      }
      return;
    }

    if (!over) return;

    if (activeContainer === 'pages' && overContainer === 'pages' && active.id !== over.id) {
      setPages(prev => {
        const oldIndex = prev.findIndex(i => i.id === active.id);
        let newIndex = prev.findIndex(i => i.id === over.id);
        if (over.id === 'pages') newIndex = prev.length - 1;
        if (oldIndex !== -1 && newIndex !== -1) {
          return arrayMove(prev, oldIndex, newIndex);
        }
        return prev;
      });
    }
  };

  const handleDragCancel = () => {
    const originalItem = activeDragRef.current?.item;
    setActiveId(null);
    activeDragRef.current = null;
    
    if (originalItem?.type === 'preparedPdf') {
      setPages(prev => prev.filter(p => p.id !== originalItem.id));
      setPreparationPdfs(prev => prev.some(p => p.id === originalItem.id) ? prev : [...prev, originalItem]);
    }
  };

  const handleFinalize = async () => {
    if (!basePdf || pages.length === 0) return;
    setIsLoading(true);
    try {
      const mergedPdf = await PDFDocument.create();
      
      const validPages = pages.filter(item => item?.type === 'page' && item.fileObject);

      // Group requested pages by source document
      const pagesBySource = {};
      for (const item of validPages) {
        if (!pagesBySource[item.sourcePdfId]) {
          pagesBySource[item.sourcePdfId] = {
            bytes: item.fileBytes ? item.fileBytes.slice(0) : await item.fileObject.arrayBuffer(),
            indices: []
          };
        }
        pagesBySource[item.sourcePdfId].indices.push(item.originalPageNumber - 1);
      }

      // Batch load and copy pages per source document
      const copiedPagesQueue = {};
      for (const sourceId in pagesBySource) {
        // Yield to event loop to allow UI updates
        await new Promise(resolve => setTimeout(resolve, 50));
        
        const sourceData = pagesBySource[sourceId];
        const sourceDoc = await PDFDocument.load(sourceData.bytes);
        
        // Yield again before copying
        await new Promise(resolve => setTimeout(resolve, 50));
        const copiedPages = await mergedPdf.copyPages(sourceDoc, sourceData.indices);
        copiedPagesQueue[sourceId] = copiedPages;
      }

      // Assemble the final PDF in the correct order
      const indexTracker = {};
      for (const item of validPages) {
        if (indexTracker[item.sourcePdfId] === undefined) {
          indexTracker[item.sourcePdfId] = 0;
        }
        
        // Yield occasionally
        if (indexTracker[item.sourcePdfId] % 50 === 0) {
           await new Promise(resolve => setTimeout(resolve, 5));
        }

        const copiedPage = copiedPagesQueue[item.sourcePdfId][indexTracker[item.sourcePdfId]++];
        
        if (item.rotation) {
          const currentRotation = copiedPage.getRotation().angle;
          copiedPage.setRotation(degrees((currentRotation + item.rotation) % 360));
        }
        mergedPdf.addPage(copiedPage);
      }
      
      const pdfBytes = await mergedPdf.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `restructured-${basePdf.name}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
    } catch (err) {
      console.error('Error finalizing PDF:', err);
      alert('Failed to finalize PDF. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const activeItem = activeId 
    ? [...preparationPdfs, ...pages].find(i => i.id === activeId) 
    : null;

  // Initial Upload Screen
  if (!basePdf) {
    return (
      <div 
        className="glass-panel flex flex-col items-center justify-center p-8" 
        style={{ minHeight: '60vh', border: '2px dashed var(--accent-primary)', transition: 'all 0.3s' }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropBase}
      >
        <UploadCloud size={80} style={{ color: 'var(--accent-primary)', marginBottom: '2rem' }} />
        <h2 className="font-bold text-center" style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>
          <span className="text-gradient">Drag Base PDF Here</span>
        </h2>
        <p className="text-subtle text-center text-lg mb-8">
          Upload the master document you want to restructure and inject files into.
        </p>
        <input 
          type="file" 
          accept=".pdf" 
          ref={fileInputRef}
          style={{ display: 'none' }}
          onChange={(e) => handleBasePdfUpload(e.target.files[0])}
        />
        <button 
          className="btn-primary" 
          style={{ fontSize: '1.2rem', padding: '1rem 2.5rem' }}
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
        >
          {isLoading ? 'Loading PDF...' : 'Browse Files'}
        </button>
      </div>
    );
  }

  // Split View
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div style={{ display: 'flex', gap: '1.5rem', height: 'calc(100vh - 120px)' }}>
        
        {/* Left Panel: 30% */}
        <div className="glass-panel flex flex-col" style={{ width: '30%', overflow: 'hidden' }}>
          <div className="p-4 border-b border-[rgba(255,255,255,0.1)]">
            <h3 className="font-bold text-lg mb-2 flex items-center gap-2">
              <Layers size={18} style={{ color: 'var(--accent-primary)' }} />
              Preparation Box
            </h3>
            <p className="text-subtle text-sm mb-4">Drag these PDFs into the document on the right to insert their pages.</p>
            
            <input 
              type="file" 
              accept=".pdf" 
              multiple 
              ref={addPdfInputRef}
              style={{ display: 'none' }}
              onChange={(e) => {
                handleAddInjectable(e.target.files);
                e.target.value = '';
              }}
            />
            
            <div 
              className="upload-zone"
              style={{ padding: '1.5rem 1rem', border: '1px dashed var(--border-light)', borderRadius: '8px', textAlign: 'center', cursor: 'pointer', background: 'rgba(255,255,255,0.02)' }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropInjectable}
              onClick={() => addPdfInputRef.current?.click()}
            >
              <FilePlus size={24} className="mx-auto mb-2 text-subtle" />
              <span className="text-sm font-medium">Click or Drop PDFs here</span>
            </div>
          </div>

          <DroppableContainer 
            id="left" 
            items={preparationPdfs.map(i => i.id)} 
            strategy={rectSortingStrategy}
            className="flex-1 overflow-y-auto p-4 flex flex-wrap content-start justify-center gap-4"
          >
            {preparationPdfs.length === 0 ? (
              <div className="text-subtle text-center mt-10 text-sm">No PDFs prepared yet.</div>
            ) : (
              preparationPdfs.map(item => <SortableItem key={item.id} item={item} onPreview={setPreviewItem} />)
            )}
          </DroppableContainer>
        </div>

        {/* Right Panel: 70% */}
        <div className="glass-panel flex flex-col restructure-document-panel" style={{ width: '70%' }}>
          <div className="p-4 border-b border-[rgba(255,255,255,0.1)] flex justify-between items-center">
            <div>
              <h3 className="font-bold text-xl flex items-center gap-2">
                <File size={20} style={{ color: '#8b5cf6' }} />
                {basePdf.name}
              </h3>
              <p className="text-subtle text-sm mt-1">{basePdf.pageCount} Pages</p>
            </div>
            <button 
              className="btn-primary flex items-center gap-2"
              style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)' }}
              onClick={handleFinalize}
              disabled={isLoading || pages.length === 0}
            >
              {isLoading ? <><Loader2 size={18} className="animate-spin" /> Processing...</> : 'Finalize & Download'}
            </button>
          </div>

          <DroppableContainer 
            id="pages" 
            items={pages.map(i => i.id)} 
            strategy={rectSortingStrategy}
            className="restructure-pages-scroll p-6" 
          >
            {pages.map(item => (
              <SortableItem key={item.id} item={item} onPreview={setPreviewItem} onDelete={handleDeletePage} />
            ))}
          </DroppableContainer>
        </div>

      </div>

      <DragOverlay dropAnimation={defaultDropAnimationSideEffects({ duration: 250 })}>
        {activeItem ? <SortableItem item={activeItem} onPreview={setPreviewItem} /> : null}
      </DragOverlay>

      {/* Full Size Preview Modal */}
      {previewItem && (
        <PagePreviewModal 
          item={previewItem} 
          onClose={() => setPreviewItem(null)}
          onRotate={handleRotatePage}
        />
      )}
    </DndContext>
  );
};
