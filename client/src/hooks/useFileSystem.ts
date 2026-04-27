/**
 * File System Access API Hook
 * Provides browser-based file and folder management using the File System Access API
 * https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';

export interface FileSystemNode {
  name: string;
  kind: 'file' | 'directory';
  handle: FileSystemFileHandle | FileSystemDirectoryHandle;
  children?: FileSystemNode[];
  lastModified?: number;
}

interface UseFileSystemOptions {
  onFolderSelected?: (folder: FileSystemNode) => void;
}

export const useFileSystem = ({ onFolderSelected }: UseFileSystemOptions = {}) => {
  const [isSupported, setIsSupported] = useState(true);
  const [currentFolder, setCurrentFolder] = useState<FileSystemNode | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const folderHandleRef = useRef<FileSystemDirectoryHandle | null>(null);

  // Check browser support
  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      'showDirectoryPicker' in window &&
      'FileSystemDirectoryHandle' in window;
    setIsSupported(supported);
  }, []);

  /**
   * Recursively read directory structure
   */
  const readDirectory = useCallback(
    async (dirHandle: FileSystemDirectoryHandle, depth = 0): Promise<FileSystemNode[]> => {
      const nodes: FileSystemNode[] = [];
      const maxDepth = 10; // Prevent infinite recursion

      if (depth > maxDepth) return nodes;

      try {
        for await (const entry of dirHandle.entries()) {
          const [name, handle] = entry;

          // Skip hidden files and common ignore patterns
          if (name.startsWith('.') || name === 'node_modules') continue;

          if (handle.kind === 'file') {
            const fileHandle = handle as FileSystemFileHandle;
            const file = await fileHandle.getFile();
            nodes.push({
              name,
              kind: 'file',
              handle: fileHandle,
              lastModified: file.lastModified,
            });
          } else if (handle.kind === 'directory') {
            const dirHandle = handle as FileSystemDirectoryHandle;
            try {
              const children = await readDirectory(dirHandle, depth + 1);
              nodes.push({
                name,
                kind: 'directory',
                handle: dirHandle,
                children,
              });
            } catch (err) {
              // Skip directories we can't read
              console.warn(`Cannot read directory: ${name}`, err);
            }
          }
        }
      } catch (err) {
        console.error('Error reading directory:', err);
      }

      // Sort: directories first, then files, alphabetically
      return nodes.sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
    },
    []
  );

  /**
   * Open a folder using the file picker
   */
  const openFolder = useCallback(async () => {
    if (!isSupported) {
      setError('File System Access API not supported in this browser');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const dirHandle = await window.showDirectoryPicker({
        mode: 'readwrite',
        startIn: 'documents',
      });

      folderHandleRef.current = dirHandle;

      // Read directory structure
      const children = await readDirectory(dirHandle);
      const folder: FileSystemNode = {
        name: dirHandle.name,
        kind: 'directory',
        handle: dirHandle,
        children,
      };

      setCurrentFolder(folder);
      onFolderSelected?.(folder);

      toast.success(`Opened folder: ${dirHandle.name}`, {
        duration: 3000,
        position: 'top-right',
      });
    } catch (err: any) {
      if (err.name === 'AbortError') {
        // User cancelled the picker
        return;
      }
      const errorMsg = err.message || 'Failed to open folder';
      setError(errorMsg);
      toast.error(errorMsg, { duration: 5000, position: 'top-right' });
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, readDirectory, onFolderSelected]);

  /**
   * Read file content
   */
  const readFile = useCallback(async (fileHandle: FileSystemFileHandle): Promise<string> => {
    try {
      const file = await fileHandle.getFile();
      return await file.text();
    } catch (err: any) {
      throw new Error(`Cannot read file: ${err.message}`);
    }
  }, []);

  /**
   * Write file content
   */
  const writeFile = useCallback(async (fileHandle: FileSystemFileHandle, content: string): Promise<void> => {
    try {
      const writable = await fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
    } catch (err: any) {
      throw new Error(`Cannot write file: ${err.message}`);
    }
  }, []);

  /**
   * Create a new file in a directory
   */
  const createFile = useCallback(
    async (dirHandle: FileSystemDirectoryHandle, fileName: string, content = ''): Promise<FileSystemFileHandle> => {
      try {
        const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
        if (content) {
          await writeFile(fileHandle, content);
        }
        return fileHandle;
      } catch (err: any) {
        throw new Error(`Cannot create file: ${err.message}`);
      }
    },
    [writeFile]
  );

  /**
   * Create a new folder
   */
  const createFolder = useCallback(
    async (dirHandle: FileSystemDirectoryHandle, folderName: string): Promise<FileSystemDirectoryHandle> => {
      try {
        return await dirHandle.getDirectoryHandle(folderName, { create: true });
      } catch (err: any) {
        throw new Error(`Cannot create folder: ${err.message}`);
      }
    },
    []
  );

  /**
   * Delete a file or folder
   */
  const deleteItem = useCallback(
    async (parentHandle: FileSystemDirectoryHandle, itemName: string, isDirectory = false): Promise<void> => {
      try {
        await parentHandle.removeEntry(itemName, { recursive: isDirectory });
      } catch (err: any) {
        throw new Error(`Cannot delete ${isDirectory ? 'folder' : 'file'}: ${err.message}`);
      }
    },
    []
  );

  /**
   * Rename a file or folder
   */
  const renameItem = useCallback(
    async (
      parentHandle: FileSystemDirectoryHandle,
      oldName: string,
      newName: string,
      isDirectory = false
    ): Promise<FileSystemFileHandle | FileSystemDirectoryHandle> => {
      try {
        const handle = isDirectory
          ? await parentHandle.getDirectoryHandle(oldName)
          : await parentHandle.getFileHandle(oldName);

        const content = !isDirectory ? await readFile(handle as FileSystemFileHandle) : null;
        await deleteItem(parentHandle, oldName, isDirectory);

        if (isDirectory) {
          return await createFolder(parentHandle, newName);
        } else {
          return await createFile(parentHandle, newName, content || '');
        }
      } catch (err: any) {
        throw new Error(`Cannot rename ${isDirectory ? 'folder' : 'file'}: ${err.message}`);
      }
    },
    [readFile, deleteItem, createFolder, createFile]
  );

  /**
   * Refresh the current folder structure
   */
  const refreshFolder = useCallback(async () => {
    if (!folderHandleRef.current) return;

    setIsLoading(true);
    try {
      const children = await readDirectory(folderHandleRef.current);
      setCurrentFolder({
        name: folderHandleRef.current.name,
        kind: 'directory',
        handle: folderHandleRef.current,
        children,
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [readDirectory]);

  /**
   * Close the current folder
   */
  const closeFolder = useCallback(() => {
    setCurrentFolder(null);
    folderHandleRef.current = null;
    setError(null);
  }, []);

  return {
    isSupported,
    currentFolder,
    isLoading,
    error,
    openFolder,
    readFile,
    writeFile,
    createFile,
    createFolder,
    deleteItem,
    renameItem,
    refreshFolder,
    closeFolder,
  };
};
