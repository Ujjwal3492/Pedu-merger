/**
 * Recursively reads files from a DataTransferItem (which could be a File or a Directory).
 * Uses webkitGetAsEntry() to support reading entire folders.
 */
export const readEntries = async (item, parentPath = '') => {
  const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : item;
  if (!entry) return [];

  const files = [];

  const readEntry = async (entry, currentPath) => {
    if (entry.isFile) {
      const file = await new Promise((resolve) => entry.file(resolve));
      // Store the folder name as the immediate parent path
      const folderMatch = currentPath.match(/([^\/]+)\/?$/);
      const folderName = folderMatch ? folderMatch[1] : 'Root';
      
      files.push({
        id: crypto.randomUUID(),
        name: file.name,
        folder: folderName,
        fullPath: currentPath + file.name,
        serial: file.name, // Use full name as serial
        fileObj: file,
      });
    } else if (entry.isDirectory) {
      const dirReader = entry.createReader();
      const entries = await new Promise((resolve, reject) => {
        dirReader.readEntries(resolve, reject);
      });
      
      for (const childEntry of entries) {
        await readEntry(childEntry, `${currentPath}${entry.name}/`);
      }
    }
  };

  await readEntry(entry, parentPath);
  return files;
};

/**
 * Handles the drop event and returns all extracted files.
 */
export const handleDataTransfer = async (dataTransfer) => {
  const items = Array.from(dataTransfer.items);
  let allFiles = [];
  
  for (const item of items) {
    if (item.kind === 'file') {
      const files = await readEntries(item);
      allFiles = [...allFiles, ...files];
    }
  }
  
  return allFiles;
};

/**
 * Handles the file input change event (for webkitdirectory) and returns formatted files.
 */
export const handleFileInput = (fileList) => {
  const filesArray = Array.from(fileList);
  return filesArray.map(file => {
    // file.webkitRelativePath looks like "FolderName/SubFolder/file.txt"
    const pathParts = file.webkitRelativePath ? file.webkitRelativePath.split('/') : [];
    // If it has a path, the first part is the root folder name. If not, use 'Root'
    const folderName = pathParts.length > 1 ? pathParts[0] : 'Root';
    
    return {
      id: crypto.randomUUID(),
      name: file.name,
      folder: folderName,
      fullPath: file.webkitRelativePath || file.name,
      serial: file.name, // Use full name as serial
      fileObj: file,
    };
  });
};
