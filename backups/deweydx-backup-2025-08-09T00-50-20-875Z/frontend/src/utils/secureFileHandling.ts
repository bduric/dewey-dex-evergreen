/**
 * Secure file handling utilities
 * Provides secure deletion and cleanup of temporary files and data
 */

export interface SecureFileHandle {
  id: string;
  data: ArrayBuffer | Blob | File;
  type: 'arrayBuffer' | 'blob' | 'file';
  created: number;
  accessed: number;
}

/**
 * Registry for tracking temporary files and data
 */
class SecureFileRegistry {
  private files = new Map<string, SecureFileHandle>();
  private cleanupInterval: number | null = null;
  private readonly CLEANUP_INTERVAL = 30000; // 30 seconds
  private readonly MAX_AGE = 300000; // 5 minutes

  constructor() {
    this.startCleanupTimer();
  }

  /**
   * Register a file for secure tracking
   */
  register(data: ArrayBuffer | Blob | File): string {
    const id = this.generateId();
    const handle: SecureFileHandle = {
      id,
      data,
      type: data instanceof ArrayBuffer ? 'arrayBuffer' : 
            data instanceof Blob ? 'blob' : 'file',
      created: Date.now(),
      accessed: Date.now()
    };

    this.files.set(id, handle);
    return id;
  }

  /**
   * Access a registered file
   */
  access(id: string): SecureFileHandle | null {
    const handle = this.files.get(id);
    if (handle) {
      handle.accessed = Date.now();
      return handle;
    }
    return null;
  }

  /**
   * Securely delete a file from registry
   */
  delete(id: string): boolean {
    const handle = this.files.get(id);
    if (!handle) {
      return false;
    }

    try {
      // Attempt to clear the data from memory
      this.securelyWipeData(handle.data);
      this.files.delete(id);
      return true;
    } catch (error) {
      console.warn(`Failed to securely delete file ${id}:`, error);
      this.files.delete(id);
      return false;
    }
  }

  /**
   * Get all registered file IDs
   */
  getAllIds(): string[] {
    return Array.from(this.files.keys());
  }

  /**
   * Clean up old files
   */
  cleanup(): number {
    const now = Date.now();
    let deletedCount = 0;

    for (const [id, handle] of this.files.entries()) {
      if (now - handle.accessed > this.MAX_AGE) {
        if (this.delete(id)) {
          deletedCount++;
        }
      }
    }

    return deletedCount;
  }

  /**
   * Clear all files
   */
  clear(): void {
    const ids = Array.from(this.files.keys());
    ids.forEach(id => this.delete(id));
  }

  /**
   * Start automatic cleanup timer
   */
  private startCleanupTimer(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    this.cleanupInterval = window.setInterval(() => {
      const deleted = this.cleanup();
      if (deleted > 0) {
        console.log(`Cleaned up ${deleted} expired temporary files`);
      }
    }, this.CLEANUP_INTERVAL);
  }

  /**
   * Stop cleanup timer
   */
  stopCleanupTimer(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Generate unique ID for file tracking
   */
  private generateId(): string {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Attempt to securely wipe data from memory
   */
  private securelyWipeData(data: ArrayBuffer | Blob | File): void {
    try {
      if (data instanceof ArrayBuffer) {
        // Overwrite ArrayBuffer with random data
        const view = new Uint8Array(data);
        crypto.getRandomValues(view);
      } else if (data instanceof Blob || data instanceof File) {
        // For Blob/File, we can't directly overwrite, but we can revoke object URLs
        if (data instanceof File && (data as any).objectURL) {
          URL.revokeObjectURL((data as any).objectURL);
        }
      }
    } catch (error) {
      console.warn('Failed to securely wipe data:', error);
    }
  }
}

// Global registry instance
const fileRegistry = new SecureFileRegistry();

/**
 * Register a file for secure tracking
 */
export function registerSecureFile(data: ArrayBuffer | Blob | File): string {
  return fileRegistry.register(data);
}

/**
 * Access a registered secure file
 */
export function accessSecureFile(id: string): SecureFileHandle | null {
  return fileRegistry.access(id);
}

/**
 * Securely delete a file
 */
export function deleteSecureFile(id: string): boolean {
  return fileRegistry.delete(id);
}

/**
 * Get all registered file IDs
 */
export function getAllSecureFileIds(): string[] {
  return fileRegistry.getAllIds();
}

/**
 * Clean up expired files
 */
export function cleanupSecureFiles(): number {
  return fileRegistry.cleanup();
}

/**
 * Clear all secure files
 */
export function clearAllSecureFiles(): void {
  fileRegistry.clear();
}

/**
 * Securely delete object URLs
 */
export function securelyRevokeObjectURL(url: string): void {
  try {
    URL.revokeObjectURL(url);
  } catch (error) {
    console.warn('Failed to revoke object URL:', error);
  }
}

/**
 * Create a secure object URL that will be automatically cleaned up
 */
export function createSecureObjectURL(data: Blob | File): { url: string; cleanup: () => void } {
  const url = URL.createObjectURL(data);
  const fileId = registerSecureFile(data);
  
  const cleanup = () => {
    securelyRevokeObjectURL(url);
    deleteSecureFile(fileId);
  };

  // Auto-cleanup after 5 minutes
  setTimeout(cleanup, 300000);

  return { url, cleanup };
}

/**
 * Secure canvas clearing
 */
export function securelyWipeCanvas(canvas: HTMLCanvasElement): void {
  try {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Fill with random data
      const imageData = ctx.createImageData(canvas.width, canvas.height);
      crypto.getRandomValues(imageData.data);
      ctx.putImageData(imageData, 0, 0);
      
      // Clear the canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  } catch (error) {
    console.warn('Failed to securely wipe canvas:', error);
  }
}

/**
 * Secure input field clearing
 */
export function securelyWipeInputField(input: HTMLInputElement): void {
  try {
    // Clear the value
    input.value = '';
    
    // Clear any file references
    if (input.type === 'file' && input.files) {
      // Create a new input to replace the current one
      const newInput = input.cloneNode(true) as HTMLInputElement;
      input.parentNode?.replaceChild(newInput, input);
    }
  } catch (error) {
    console.warn('Failed to securely wipe input field:', error);
  }
}

/**
 * Initialize secure file handling
 */
export function initializeSecureFileHandling(): void {
  // Clean up on page unload
  window.addEventListener('beforeunload', () => {
    clearAllSecureFiles();
    fileRegistry.stopCleanupTimer();
  });

  // Clean up on visibility change (when tab becomes hidden)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cleanupSecureFiles();
    }
  });

  console.log('Secure file handling initialized');
}

/**
 * Get secure file handling statistics
 */
export function getSecureFileStats(): {
  totalFiles: number;
  fileIds: string[];
} {
  const fileIds = getAllSecureFileIds();
  return {
    totalFiles: fileIds.length,
    fileIds
  };
}

// Initialize on module load
if (typeof window !== 'undefined') {
  initializeSecureFileHandling();
}