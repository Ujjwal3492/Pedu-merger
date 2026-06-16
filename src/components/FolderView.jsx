import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { 
  Folder, FolderOpen, FileText, GripVertical, Trash2, 
  ChevronDown, ChevronRight, PlusCircle, FolderPlus 
} from 'lucide-react';

const DraggableFile = ({ file }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: file.id,
    data: { file, source: 'folder' }
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 999 : 1,
  } : undefined;

  return (
    <div 
      ref={setNodeRef} 
      style={style} 
      {...attributes} 
      {...listeners}
      className="file-item glass-card"
    >
      <GripVertical className="file-item-icon" size={16} />
      <FileText size={18} className="text-subtle" />
      <span className="font-medium" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {file.name}
      </span>
      {file.serial !== Infinity && (
        <span className="badge">#{file.serial}</span>
      )}
    </div>
  );
};

const FolderGroup = ({ folderName, folderFiles, onRemoveFolder, onAddAllToMerge }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="folder-group glass-card">
      {/* Folder header */}
      <div className="folder-header" onClick={() => setIsExpanded(!isExpanded)}>
        <button className="btn-icon folder-chevron">
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        {isExpanded ? (
          <FolderOpen size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
        ) : (
          <Folder size={20} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} />
        )}
        <h3 className="font-semibold" style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {folderName}
        </h3>
        <span className="badge">{folderFiles.length} file{folderFiles.length !== 1 ? 's' : ''}</span>
        
        {/* Action buttons — stop propagation so clicking them doesn't toggle collapse */}
        <button 
          className="btn-icon" 
          title="Add all to merged"
          onClick={(e) => { e.stopPropagation(); onAddAllToMerge(folderFiles); }}
          style={{ color: 'var(--success)' }}
        >
          <PlusCircle size={16} />
        </button>
        <button 
          className="btn-icon" 
          title="Remove folder"
          onClick={(e) => { e.stopPropagation(); onRemoveFolder(folderName); }}
          style={{ color: 'var(--danger)' }}
        >
          <Trash2 size={16} />
        </button>
      </div>

      {/* File list */}
      {isExpanded && (
        <div className="folder-files-list">
          {folderFiles.map(file => (
            <DraggableFile key={file.id} file={file} />
          ))}
        </div>
      )}
    </div>
  );
};

export const FolderView = ({ files, onRemoveFolder, onAddAllToMerge, onFilesSelected }) => {
  const fileInputRef = React.useRef(null);

  // Group files by folder
  const groupedFiles = files.reduce((acc, file) => {
    if (!acc[file.folder]) acc[file.folder] = [];
    acc[file.folder].push(file);
    return acc;
  }, {});

  const folderCount = Object.keys(groupedFiles).length;
  const totalFiles = files.length;

  const handleBrowseClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
    }
    // Reset input so the same folder can be selected again if needed
    e.target.value = null;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
      {/* Hidden universal directory picker */}
      <input 
        type="file" 
        ref={fileInputRef} 
        style={{ display: 'none' }} 
        webkitdirectory="true" 
        directory="true" 
        multiple 
        onChange={handleFileChange}
      />

      {/* Stats bar + browse button */}
      <div className="folder-toolbar">
        <div className="flex items-center gap-2">
          {folderCount > 0 && (
            <span className="text-subtle" style={{ fontSize: '0.8125rem' }}>
              {folderCount} folder{folderCount !== 1 ? 's' : ''} · {totalFiles} files
            </span>
          )}
        </div>
        <button className="btn-browse" onClick={handleBrowseClick}>
          <FolderPlus size={16} />
          <span>Browse Folder</span>
        </button>
      </div>

      {/* Folder list or empty state */}
      {folderCount === 0 ? (
        <div className="folder-empty-state">
          <Folder size={48} style={{ marginBottom: '1rem', opacity: 0.3 }} />
          <p className="font-medium" style={{ fontSize: '1.0625rem', marginBottom: '0.25rem' }}>No folders added yet</p>
          <p className="text-subtle" style={{ fontSize: '0.875rem' }}>
            Drag & drop folders here or click <strong>Browse Folder</strong>
          </p>
        </div>
      ) : (
        <div className="folder-list">
          {Object.entries(groupedFiles).map(([folderName, folderFiles]) => (
            <FolderGroup 
              key={folderName} 
              folderName={folderName} 
              folderFiles={folderFiles}
              onRemoveFolder={onRemoveFolder}
              onAddAllToMerge={onAddAllToMerge}
            />
          ))}
        </div>
      )}
    </div>
  );
};
