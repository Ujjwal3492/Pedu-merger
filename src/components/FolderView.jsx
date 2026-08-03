import { useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import {
  Folder, FolderOpen, FileText, GripVertical, Trash2,
  ChevronDown, ChevronRight, PlusCircle, FolderPlus, Inbox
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
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className="source-file-row">
      <GripVertical className="file-item-icon" size={16} />
      <FileText size={18} className="text-subtle" />
      <span className="source-file-name">{file.name}</span>
      {file.serial !== Infinity && <span className="badge">#{file.serial}</span>}
    </div>
  );
};

const FolderGroup = ({ folderName, folderFiles, onRemoveFolder, onAddAllToMerge }) => {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="folder-group">
      <div className="folder-header" onClick={() => setIsExpanded(!isExpanded)}>
        <button className="btn-icon folder-chevron" type="button">
          {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
        {isExpanded ? <FolderOpen size={20} /> : <Folder size={20} />}
        <h3>{folderName}</h3>
        <span className="badge">{folderFiles.length}</span>
        <button
          className="btn-icon"
          type="button"
          title="Add all to merged"
          onClick={(e) => { e.stopPropagation(); onAddAllToMerge(folderFiles); }}
          style={{ color: 'var(--success)' }}
        >
          <PlusCircle size={16} />
        </button>
        <button
          className="btn-icon"
          type="button"
          title="Remove folder"
          onClick={(e) => { e.stopPropagation(); onRemoveFolder(folderName); }}
          style={{ color: 'var(--danger)' }}
        >
          <Trash2 size={16} />
        </button>
      </div>

      {isExpanded && (
        <div className="folder-files-list">
          {folderFiles.map(file => <DraggableFile key={file.id} file={file} />)}
        </div>
      )}
    </div>
  );
};

export const FolderView = ({ files, onRemoveFolder, onAddAllToMerge, onFilesSelected }) => {
  const fileInputRef = useRef(null);
  const groupedFiles = files.reduce((acc, file) => {
    if (!acc[file.folder]) acc[file.folder] = [];
    acc[file.folder].push(file);
    return acc;
  }, {});

  const folderCount = Object.keys(groupedFiles).length;
  const totalFiles = files.length;

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) onFilesSelected(e.target.files);
    e.target.value = null;
  };

  return (
    <div className="folder-view">
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        webkitdirectory="true"
        directory="true"
        multiple
        onChange={handleFileChange}
      />

      <div className="folder-toolbar">
        <div className="folder-stats">
          <span>{folderCount} folder{folderCount !== 1 ? 's' : ''}</span>
          <span>{totalFiles} file{totalFiles !== 1 ? 's' : ''}</span>
        </div>
        <button className="btn-browse" type="button" onClick={() => fileInputRef.current?.click()}>
          <FolderPlus size={16} />
          <span>Browse Folder</span>
        </button>
      </div>

      {folderCount === 0 ? (
        <div className="folder-empty-state">
          <Inbox size={42} />
          <p className="font-medium" style={{ fontSize: '1.0625rem', marginBottom: '0.25rem' }}>No folders added yet</p>
          <p className="text-subtle" style={{ fontSize: '0.875rem' }}>Drop folders anywhere on this page or use Browse Folder.</p>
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
