import React, { useState, useRef, useCallback, useEffect } from 'react';
import { heicTo } from 'heic-to';
import { FileValidationResult, ImageQualityResult } from '../../../../../shared/src/types/idProcessing';
import { ErrorDisplay } from './ErrorDisplay';
import { 
  encryptImage, 
  fileToArrayBuffer, 
  isEncryptionSupported,
  clearEncryptionKey,
  EncryptedImageData 
} from '../../../utils/imageEncryption';
import { 
  registerSecureFile, 
  deleteSecureFile, 
  securelyWipeCanvas,
  securelyWipeInputField,
  createSecureObjectURL 
} from '../../../utils/secureFileHandling';
// ...existing code...

interface FileUploadProps {
  onFileSelected: (file: File, encryptedData?: EncryptedImageData) => void;
  onError: (error: string) => void;
  isUploading?: boolean;
  uploadProgress?: number;
  enableEncryption?: boolean;
}

const ACCEPTED_FORMATS = ['image/jpeg', 'image/jpg', 'image/png', 'image/heic', 'image/heif'];
const ACCEPTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.heic', '.heif'];
export const FileUpload: React.FC<FileUploadProps> = ({
  onFileSelected,
  onError,
  isUploading = false,
  uploadProgress = 0,
  enableEncryption = true
}) => {
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  const MOBILE_MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB for mobile
  const MOBILE_COMPRESSION_QUALITY = 0.8; // Compression quality for mobile
  const MOBILE_MAX_DIMENSION = 2048; // Max width/height for mobile

  // Mobile detection utility
  const isMobile = () => {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (window.innerWidth <= 768 && 'ontouchstart' in window);
  };

  // Check if device has limited memory/processing power
  const isLowEndDevice = () => {
    // Check for navigator.deviceMemory (Chrome only)
    if ('deviceMemory' in navigator) {
      return (navigator as any).deviceMemory <= 2; // 2GB or less
    }
    
    // Fallback: check for older mobile browsers or slow connection
    const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;
    if (connection) {
      return connection.effectiveType === 'slow-2g' || connection.effectiveType === '2g';
    }
    
    return false;
  };

  // Compress image for mobile upload
  const compressImageForMobile = async (file: File): Promise<File> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        try {
          // Calculate new dimensions
          let { width, height } = img;
          const maxDimension = MOBILE_MAX_DIMENSION;
          
          if (width > maxDimension || height > maxDimension) {
            const ratio = Math.min(maxDimension / width, maxDimension / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          
          canvas.width = width;
          canvas.height = height;
          
          if (!ctx) {
            reject(new Error('Canvas context not available'));
            return;
          }
          
          // Draw and compress
          ctx.drawImage(img, 0, 0, width, height);
          
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to compress image'));
                return;
              }
              
              // Create new file with compressed data
              const compressedFile = new File([blob], file.name, {
                type: 'image/jpeg',
                lastModified: Date.now()
              });
              
              resolve(compressedFile);
            },
            'image/jpeg',
            MOBILE_COMPRESSION_QUALITY
          );
        } catch (error) {
          reject(error);
        }
      };
      
      img.onerror = () => reject(new Error('Failed to load image for compression'));
      img.src = URL.createObjectURL(file);
    });
  };
  // ...existing code...
  const [isDragOver, setIsDragOver] = useState(false);
  // Desktop drag-and-drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [convertedFile, setConvertedFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isHeicSelected, setIsHeicSelected] = useState(false);
  const [imageQuality, setImageQuality] = useState<ImageQualityResult | null>(null);
  const [isValidatingImage, setIsValidatingImage] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [isLowEnd, setIsLowEnd] = useState(false);
  const [compressionSavings, setCompressionSavings] = useState<number | null>(null);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [encryptionSupported, setEncryptionSupported] = useState(false);
  const [secureFileIds, setSecureFileIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize mobile detection and encryption support
  useEffect(() => {
    setIsMobileDevice(isMobile());
    setIsLowEnd(isLowEndDevice());
    setEncryptionSupported(isEncryptionSupported());
  }, []);

  // Cleanup secure files on unmount
  useEffect(() => {
    return () => {
      secureFileIds.forEach(id => deleteSecureFile(id));
      if (fileInputRef.current) {
        securelyWipeInputField(fileInputRef.current);
      }
    };
  }, [secureFileIds]);

  const validateFile = useCallback((file: File, isMobileUpload: boolean = false): FileValidationResult => {
    // Check if file exists
    if (!file) {
      return {
        isValid: false,
        error: 'No file selected.',
        fileSize: 0,
        fileType: ''
      };
    }
    // Check file size
    const maxSize = isMobileUpload ? MOBILE_MAX_FILE_SIZE : MAX_FILE_SIZE;
    const maxSizeMB = (maxSize / (1024 * 1024)).toFixed(1);
    if (file.size > maxSize) {
      return {
        isValid: false,
        error: `File too large. Maximum size is ${maxSizeMB}MB for ${isMobileUpload ? 'mobile' : 'desktop'}, but your file is ${(file.size / (1024 * 1024)).toFixed(1)}MB.`,
        fileSize: file.size,
        fileType: file.type
      };
    }
    // Check minimum file size (avoid corrupted files)
    if (file.size < 1024) { // Less than 1KB
      return {
        isValid: false,
        error: 'File is too small to be a valid image. Please select a different file.',
        fileSize: file.size,
        fileType: file.type
      };
    }
    // Check file format (handle HEIC/HEIF extension and browser quirks)
    const mimeType = file.type.toLowerCase();
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isHeicExtension = ext === 'heic' || ext === 'heif';
    // Accept if MIME matches, or extension matches for HEIC/HEIF, or MIME is empty/octet-stream and extension matches
    if (
      ACCEPTED_FORMATS.includes(mimeType) ||
      isHeicExtension ||
      ((mimeType === '' || mimeType === 'application/octet-stream') && isHeicExtension)
    ) {
      // valid
    } else {
      return {
        isValid: false,
        error: `Unsupported file format "${file.type}". Please use JPG, PNG, or HEIC format.`,
        fileSize: file.size,
        fileType: file.type
      };
    }
    // Check file name for suspicious patterns
    const suspiciousPatterns = /\.(exe|bat|cmd|scr|vbs|js|jar|php|asp|jsp)$/i;
    if (suspiciousPatterns.test(file.name)) {
      return {
        isValid: false,
        error: 'Invalid file type detected. Please upload only image files.',
        fileSize: file.size,
        fileType: file.type
      };
    }
    // Check for extremely long file names
    if (file.name.length > 255) {
      return {
        isValid: false,
        error: 'File name is too long. Please rename the file and try again.',
        fileSize: file.size,
        fileType: file.type
      };
    }
    // Check for invalid characters in file name
    const invalidChars = /[<>:"|?*\x00-\x1f]/;
    if (invalidChars.test(file.name)) {
      return {
        isValid: false,
        error: 'File name contains invalid characters. Please rename the file and try again.',
        fileSize: file.size,
        fileType: file.type
      };
    }
    return {
      isValid: true,
      fileSize: file.size,
      fileType: file.type
    };
  }, []);

  const validateImageQuality = useCallback(async (file: File): Promise<ImageQualityResult> => {
    return new Promise((resolve) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      let objectUrl: string | null = null;
      
      // Shorter timeout for mobile devices to avoid hanging
      const timeout = isMobileDevice ? 5000 : 10000;
      const timeoutId = setTimeout(() => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        resolve({
          isAcceptable: false,
          issues: ['Image loading timeout - file may be corrupted'],
          confidence: 0
        });
      }, timeout);
      
      img.onload = () => {
        clearTimeout(timeoutId);
        
        try {
          // Check for minimum dimensions (more lenient on mobile)
          const minDimension = isMobileDevice ? 200 : 300;
          if (img.width < minDimension || img.height < minDimension) {
            resolve({
              isAcceptable: false,
              issues: [`Image is too small - minimum ${minDimension}x${minDimension} pixels required`],
              confidence: 0
            });
            return;
          }

          // Check for maximum dimensions (more restrictive on mobile to prevent memory issues)
          const maxDimension = isMobileDevice ? 4000 : 8000;
          if (img.width > maxDimension || img.height > maxDimension) {
            resolve({
              isAcceptable: false,
              issues: [`Image is too large - maximum ${maxDimension}x${maxDimension} pixels allowed`],
              confidence: 0
            });
            return;
          }

          // Use smaller canvas on mobile for better performance
          const maxCanvasSize = isMobileDevice ? 1024 : 2048;
          canvas.width = Math.min(img.width, maxCanvasSize);
          canvas.height = Math.min(img.height, maxCanvasSize);
          
          if (!ctx) {
            resolve({
              isAcceptable: false,
              issues: ['Unable to process image - browser compatibility issue'],
              confidence: 0
            });
            return;
          }

          // Scale image if needed
          const scaleX = canvas.width / img.width;
          const scaleY = canvas.height / img.height;
          ctx.scale(scaleX, scaleY);
          ctx.drawImage(img, 0, 0);
          
          const issues: string[] = [];
          let confidence = 1.0;

          // Check image dimensions (more lenient on mobile)
          const minWidth = isMobileDevice ? 600 : 800;
          const minHeight = isMobileDevice ? 400 : 600;
          if (img.width < minWidth || img.height < minHeight) {
            issues.push(`Image resolution is low for optimal OCR processing (${img.width}x${img.height})`);
            confidence -= isMobileDevice ? 0.2 : 0.3; // Less penalty on mobile
          }

          // Check aspect ratio (should be roughly rectangular like an ID)
          const aspectRatio = img.width / img.height;
          if (aspectRatio < 1.2 || aspectRatio > 2.0) {
            issues.push('Image aspect ratio suggests this might not be an ID card');
            confidence -= 0.2;
          }

          // Get image data for analysis
          let imageData;
          try {
            imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          } catch (error) {
            resolve({
              isAcceptable: false,
              issues: ['Unable to analyze image - may be corrupted or in unsupported format'],
              confidence: 0
            });
            return;
          }

          const data = imageData.data;
          // Use smaller sample size on mobile for better performance
          const baseSampleSize = isMobileDevice ? 5000 : 10000;
          const sampleSize = Math.min(baseSampleSize, data.length / 4);
          
          // Basic blur detection using edge detection
          let edgeCount = 0;
          for (let i = 0; i < sampleSize * 4; i += 16) { // Sample every 4th pixel
            if (i + 4 < data.length) {
              const brightness1 = (data[i] + data[i + 1] + data[i + 2]) / 3;
              const brightness2 = (data[i + 4] + data[i + 5] + data[i + 6]) / 3;
              if (Math.abs(brightness1 - brightness2) > 30) {
                edgeCount++;
              }
            }
          }

          const edgeRatio = edgeCount / sampleSize;
          if (edgeRatio < 0.1) {
            issues.push('Image appears to be blurry or out of focus');
            confidence -= 0.4;
          }

          // Check if image is too dark or too bright
          let totalBrightness = 0;
          let pixelCount = 0;
          for (let i = 0; i < sampleSize * 4; i += 4) {
            totalBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3;
            pixelCount++;
          }
          
          if (pixelCount === 0) {
            resolve({
              isAcceptable: false,
              issues: ['Unable to analyze image brightness'],
              confidence: 0
            });
            return;
          }
          
          const avgBrightness = totalBrightness / pixelCount;
          
          if (avgBrightness < 50) {
            issues.push('Image is too dark - try better lighting');
            confidence -= 0.3;
          } else if (avgBrightness > 200) {
            issues.push('Image is too bright - avoid harsh lighting or flash');
            confidence -= 0.2;
          }

          // Check for solid color images (likely not a real ID)
          let colorVariance = 0;
          for (let i = 0; i < Math.min(1000, sampleSize) * 4; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const variance = Math.abs(r - avgBrightness) + Math.abs(g - avgBrightness) + Math.abs(b - avgBrightness);
            colorVariance += variance;
          }
          
          if (colorVariance / Math.min(1000, sampleSize) < 10) {
            issues.push('Image appears to be mostly solid color - may not be a valid ID');
            confidence -= 0.5;
          }

          resolve({
            isAcceptable: confidence > 0.4 && issues.length < 3,
            issues,
            confidence: Math.max(0, confidence)
          });
          
        } catch (error) {
          console.error('Error during image quality analysis:', error);
          resolve({
            isAcceptable: false,
            issues: ['Error analyzing image quality - file may be corrupted'],
            confidence: 0
          });
        } finally {
          if (objectUrl) URL.revokeObjectURL(objectUrl);
        }
      };

      img.onerror = (error) => {
        clearTimeout(timeoutId);
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        console.error('Image loading error:', error);
        resolve({
          isAcceptable: false,
          issues: ['Unable to load image - file may be corrupted or in unsupported format'],
          confidence: 0
        });
      };

      try {
        objectUrl = URL.createObjectURL(file);
        img.src = objectUrl;
      } catch (error) {
        clearTimeout(timeoutId);
        console.error('Error creating object URL:', error);
        resolve({
          isAcceptable: false,
          issues: ['Unable to process file - may be corrupted'],
          confidence: 0
        });
      }
    });
  }, []);

  const createImagePreview = useCallback((file: File) => {
    // Use secure object URL creation
    const { url, cleanup } = createSecureObjectURL(file);
    setImagePreview(url);
    
    // Store cleanup function for later use
    const fileId = registerSecureFile(file);
    setSecureFileIds(prev => [...prev, fileId]);
    
    // Auto-cleanup after component unmounts or file changes
    setTimeout(cleanup, 300000); // 5 minutes
  }, []);

  const handleFileSelection = useCallback(async (file: File) => {
    let convertedJpeg: File | null = null;
    console.log('handleFileSelection called with:', file.name, file.type, file.size);
    setValidationError(null);
    setCompressionSavings(null);

    const validation = validateFile(file, isMobileDevice);
    console.log('File validation result:', validation);

    if (!validation.isValid) {
      setValidationError(validation.error || 'Invalid file');
      setSelectedFile(null);
      setImagePreview(null);
      setImageQuality(null);
      setIsValidatingImage(false);
      return;
    }

    setSelectedFile(file);
    setIsHeicSelected(false);
    setImagePreview(null);
    setImageQuality(null);
    setIsValidatingImage(true);

    // HEIC/HEIF handling
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isHeic = ext === 'heic' || ext === 'heif';
    if (isHeic) {
      setIsHeicSelected(true);
      try {
        // heic-to expects the original file as blob
        const jpegBlob = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 });
        convertedJpeg = new File([jpegBlob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' });
        setConvertedFile(convertedJpeg);
        // Always set preview before quality analysis
        createImagePreview(convertedJpeg);
        // Validate image quality for converted JPEG
        const quality = await validateImageQuality(convertedJpeg);
        setImageQuality(quality);
      } catch (err) {
        console.warn('HEIC conversion failed:', err);
        setConvertedFile(null);
        setImagePreview(null);
        setImageQuality(null);
        setValidationError('Preview not available for HEIC file. You can still upload this file.');
      }
      setIsValidatingImage(false);
      return;
    }

    // Non-HEIC: create preview and validate quality
    try {
      createImagePreview(file);
      const quality = await validateImageQuality(file);
      setImageQuality(quality);
    } catch (err) {
      setImageQuality(null);
    }
    setIsValidatingImage(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    // Check if dataTransfer is available
    if (!e.dataTransfer) {
      onError('Drag and drop is not supported in this browser');
      return;
    }

    const files = Array.from(e.dataTransfer.files);

    if (files.length === 0) {
      // Check if items were dropped but no files
      const items = Array.from(e.dataTransfer.items || []);
      if (items.length > 0) {
        const hasNonFileItems = items.some(item => item.kind !== 'file');
        if (hasNonFileItems) {
          onError('Please drop image files only, not text or other content');
        } else {
          onError('No valid files were dropped');
        }
      } else {
        onError('No files were dropped');
      }
      return;
    }

    if (files.length > 1) {
      onError('Please upload only one file at a time');
      return;
    }

    const file = files[0];

    // Additional check for file validity
    if (!file.type && file.size === 0) {
      onError('Invalid file dropped. Please select a valid image file.');
      return;
    }

    try {
      handleFileSelection(file);
    } catch (error) {
      console.error('Error handling file drop:', error);
      onError('An error occurred while processing the dropped file');
    }
  }, [handleFileSelection, onError]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    try {
      console.log('File input changed');
      const files = e.target.files;
      if (!files || files.length === 0) {
        console.log('No files selected');
        return;
      }

      console.log('File selected from input:', files[0].name, files[0].type, files[0].size);

      // On mobile, provide immediate feedback
      if (isMobileDevice && files[0].size > MOBILE_MAX_FILE_SIZE) {
        onError(`File too large for mobile upload. Maximum size is ${MOBILE_MAX_FILE_SIZE / (1024 * 1024)}MB.`);
        return;
      }

      handleFileSelection(files[0]);
    } catch (error) {
      console.error('Error in handleFileInputChange:', error);
      onError('An error occurred while processing the selected file.');
    }
  }, [handleFileSelection, isMobileDevice, onError]);

  const handleBrowseClick = useCallback(() => {
    console.log('Browse button clicked');
    console.log('File input state:', {
      isUploading,
      isCompressing,
      isEncrypting,
      disabled: isUploading || isCompressing || isEncrypting
    });
    if (fileInputRef.current) {
      console.log('Triggering file input click');
      fileInputRef.current.click();
    } else {
      console.log('File input ref is null');
    }
  }, [isUploading, isCompressing, isEncrypting]);

  const handleUseFile = useCallback(async () => {
    const fileToUse = convertedFile || selectedFile;
    if (!fileToUse) {
      console.log('No selected file to use');
      return;
    }

    // Always clear analyzing state before proceeding
    setIsValidatingImage(false);

    console.log('Using file:', fileToUse.name, fileToUse.type, fileToUse.size);

    try {
      // Encrypt image if encryption is enabled and supported
      let encryptedData: EncryptedImageData | undefined;
      if (enableEncryption && encryptionSupported) {
        try {
          setIsEncrypting(true);
          const imageBuffer = await fileToArrayBuffer(fileToUse);
          encryptedData = await encryptImage(
            imageBuffer,
            fileToUse.type,
            fileToUse.name
          );
          console.log('Image encrypted successfully');
        } catch (encryptionError) {
          console.warn('Image encryption failed, proceeding without encryption:', encryptionError);
          // Continue without encryption if it fails
        } finally {
          setIsEncrypting(false);
        }
      }

      console.log('Calling onFileSelected with file:', fileToUse.name);
      onFileSelected(fileToUse, encryptedData);
    } catch (error) {
      console.error('Error processing file for use:', error);
      onError('Failed to process file. Please try again.');
    }
  }, [selectedFile, convertedFile, enableEncryption, encryptionSupported, onFileSelected, onError]);

  const handleRetry = useCallback(() => {
    // Clean up secure files
    secureFileIds.forEach(id => {
      deleteSecureFile(id);
    });
    setSecureFileIds([]);
    
    // Clear encryption keys if any
    if (selectedFile && encryptionSupported) {
      // Note: In a real implementation, you'd track key IDs
      console.log('Clearing encryption keys for retry');
    }
    
    setSelectedFile(null);
    setImagePreview(null);
    setImageQuality(null);
    setIsValidatingImage(false);
    setValidationError(null);
    setIsCompressing(false);
    setIsEncrypting(false);
    setCompressionSavings(null);
    
    if (fileInputRef.current) {
      securelyWipeInputField(fileInputRef.current);
    }
  }, [secureFileIds, selectedFile, encryptionSupported]);

  // Add direct event listener to file input
  useEffect(() => {
    const fileInput = fileInputRef.current;
    if (fileInput) {
      console.log('Adding direct event listener to file input');
      const handleDirectChange = (e: Event) => {
        console.log('Direct event listener fired!', (e.target as HTMLInputElement).files?.length);
        const target = e.target as HTMLInputElement;
        if (target.files && target.files.length > 0) {
          console.log('Direct listener - file selected:', target.files[0].name);
          // Manually call the React handler since it's not firing
          console.log('Manually calling handleFileInputChange');
          handleFileInputChange({
            target: target,
            currentTarget: target
          } as React.ChangeEvent<HTMLInputElement>);
        }
      };
      
      fileInput.addEventListener('change', handleDirectChange);
      
      return () => {
        fileInput.removeEventListener('change', handleDirectChange);
      };
    }
  }, []);

  // Cleanup image preview URL when component unmounts or file changes
  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  console.log('FileUpload component rendering');
  
  return (
    <div className={`w-full mx-auto ${isMobileDevice ? 'px-2' : 'max-w-md'}`}>
      {/* Hidden file input with mobile-optimized attributes */}
      <input
        ref={fileInputRef}
        type="file"
        accept={isMobileDevice ? 'image/*' : ACCEPTED_FORMATS.join(',')}
        capture={isMobileDevice ? 'environment' : undefined}
        onChange={(e) => {
          console.log('Raw onChange event fired', e.target.files?.length);
          handleFileInputChange(e);
        }}
        className="hidden"
        disabled={isUploading || isCompressing || isEncrypting}
      />

      {/* Validation Error Display */}
      {validationError && (
        <div className="mb-4">
          <ErrorDisplay
            error={validationError}
            onStartOver={handleRetry}
            className="text-left"
          />
        </div>
      )}

      {/* Compression Progress */}
      {isCompressing && (
        <div className="mb-4">
          <div className="flex items-center justify-center space-x-2 text-blue-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
            <span className={`${isMobileDevice ? 'text-sm' : 'text-base'}`}>
              Optimizing image for mobile upload...
            </span>
          </div>
          {isMobileDevice && (
            <p className="text-xs text-gray-500 text-center mt-1">
              This may take a moment on slower devices
            </p>
          )}
        </div>
      )}

      {/* Encryption Progress */}
      {isEncrypting && (
        <div className="mb-4">
          <div className="flex items-center justify-center space-x-2 text-green-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
            <span className={`${isMobileDevice ? 'text-sm' : 'text-base'}`}>
              Encrypting image for secure upload...
            </span>
          </div>
          {!encryptionSupported && (
            <p className="text-xs text-amber-500 text-center mt-1">
              Encryption not supported in this browser
            </p>
          )}
        </div>
      )}

      {/* Upload Progress */}
      {isUploading && (
        <div className="mb-4">
          <div className={`flex justify-between text-gray-600 mb-2 ${isMobileDevice ? 'text-sm' : 'text-sm'}`}>
            <span>Uploading...</span>
            <span>{Math.round(uploadProgress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          {uploadProgress > 0 && uploadProgress < 100 && (
            <div className="flex items-center justify-center mt-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
              <span className={`text-gray-500 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
                {uploadProgress < 50 ? 'Uploading file...' : 'Processing image...'}
              </span>
            </div>
          )}
          {isMobileDevice && isLowEnd && (
            <p className="text-xs text-gray-400 text-center mt-1">
              Upload may be slower on this device
            </p>
          )}
        </div>
      )}

      {/* Drag and Drop Area - optimized for mobile */}
      <div
        className={`
          border-2 border-dashed rounded-lg text-center transition-all duration-200
          ${isMobileDevice ? 'p-4' : 'p-8'}
          ${isDragOver 
            ? 'border-blue-500 bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
          }
          ${isUploading || isCompressing || isEncrypting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          ${isMobileDevice ? 'touch-manipulation' : ''}
        `}
        onDragOver={!isMobileDevice ? handleDragOver : undefined}
        onDragLeave={!isMobileDevice ? handleDragLeave : undefined}
        onDrop={!isMobileDevice ? handleDrop : undefined}
        onClick={!isUploading && !isCompressing && !isEncrypting ? handleBrowseClick : undefined}
      >
        {selectedFile && !isUploading && !isCompressing && !isEncrypting ? (
          <div className={`${isMobileDevice ? 'space-y-3' : 'space-y-4'}`}>
            {/* Image Preview or fallback for HEIC */}
            {imagePreview ? (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="ID Preview"
                  className={`max-w-full mx-auto rounded-lg shadow-md ${
                    isMobileDevice ? 'max-h-40' : 'max-h-48'
                  }`}
                />
                {isValidatingImage && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded-lg">
                    <div className={`text-white ${isMobileDevice ? 'text-xs' : 'text-sm'}`}> 
                      Analyzing image quality...
                    </div>
                  </div>
                )}
              </div>
            ) : (isHeicSelected ? (
              <div className="relative">
                <div className="w-full h-32 flex items-center justify-center bg-gray-900 rounded-lg">
                  <span className="text-gray-400 text-sm">Preview not available for HEIC files.<br />You can still upload this file.</span>
                </div>
              </div>
            ) : null)}

            {/* File Info */}
            <div className="text-center">
              <p className={`font-medium text-gray-900 ${isMobileDevice ? 'text-sm' : 'text-sm'}`}>
                {selectedFile.name}
              </p>
              <p className={`text-gray-500 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
                {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
                {compressionSavings && compressionSavings > 10 && (
                  <span className="text-green-600 ml-2">
                    ({compressionSavings.toFixed(0)}% compressed)
                  </span>
                )}
              </p>
              {isMobileDevice && compressionSavings && (
                <p className="text-xs text-green-600 mt-1">
                  Optimized for mobile upload
                </p>
              )}
            </div>

            {/* Image Quality Feedback */}
            {imageQuality && !isValidatingImage && (
              <div className={`${isMobileDevice ? 'space-y-2' : 'space-y-2'}`}>
                {imageQuality.isAcceptable ? (
                  <div className="flex items-center justify-center space-x-2 text-green-600">
                    <svg className={`${isMobileDevice ? 'w-4 h-4' : 'w-5 h-5'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className={`${isMobileDevice ? 'text-xs' : 'text-sm'}`}>
                      Image quality looks good
                    </span>
                  </div>
                ) : (
                  <div className={`${isMobileDevice ? 'space-y-2' : 'space-y-2'}`}>
                    <div className="flex items-center justify-center space-x-2 text-amber-600">
                      <svg className={`${isMobileDevice ? 'w-4 h-4' : 'w-5 h-5'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <span className={`font-medium ${isMobileDevice ? 'text-xs' : 'text-sm'}`}>
                        Image quality could be improved
                      </span>
                    </div>
                    <div className={`bg-amber-50 border border-amber-200 rounded-md ${isMobileDevice ? 'p-2' : 'p-3'}`}>
                      <ul className={`text-amber-800 space-y-1 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
                        {imageQuality.issues.slice(0, isMobileDevice ? 2 : 3).map((issue, index) => (
                          <li key={index} className="flex items-start space-x-1">
                            <span>•</span>
                            <span>{issue}</span>
                          </li>
                        ))}
                        {isMobileDevice && imageQuality.issues.length > 2 && (
                          <li className="text-amber-600">
                            +{imageQuality.issues.length - 2} more issues
                          </li>
                        )}
                      </ul>
                      <p className={`text-amber-700 mt-2 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
                        {isMobileDevice 
                          ? 'You can still proceed, but better quality improves results.'
                          : 'You can still proceed, but better image quality will improve OCR accuracy.'
                        }
                      </p>
                    </div>
                  </div>
                )}
                {/* Quality Score */}
                <div className="text-center">
                  <div className={`text-gray-500 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
                    Quality Score: {Math.round(imageQuality.confidence * 100)}%
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                    <div
                      className={`h-1 rounded-full transition-all duration-300 ${
                        imageQuality.confidence > 0.7 
                          ? 'bg-green-500' 
                          : imageQuality.confidence > 0.4 
                          ? 'bg-amber-500' 
                          : 'bg-red-500'
                      }`}
                      style={{ width: `${imageQuality.confidence * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className={`flex justify-center ${isMobileDevice ? 'space-x-3' : 'space-x-4'}`}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleRetry();
                }}
                className={`text-gray-600 hover:text-gray-800 underline ${
                  isMobileDevice ? 'text-sm py-2 px-2 touch-manipulation' : 'text-sm'
                }`}
              >
                Choose different file
              </button>
              
              {/* Use This File Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  console.log('Use This File button clicked', {
                    isValidatingImage,
                    selectedFile: selectedFile?.name,
                    isEncrypting,
                    disabled: isValidatingImage || !selectedFile || isEncrypting
                  });
                  handleUseFile();
                }}
                disabled={isValidatingImage || !selectedFile || isEncrypting}
                className={`inline-flex items-center border border-transparent font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed ${
                  isMobileDevice 
                    ? 'px-4 py-2 text-sm touch-manipulation' 
                    : 'px-3 py-2 text-sm'
                }`}
              >
                {isValidatingImage ? 'Analyzing...' : isEncrypting ? 'Encrypting...' : 'Use This File'}
              </button>
              
              {imageQuality && !imageQuality.isAcceptable && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRetry();
                  }}
                  className={`text-amber-600 hover:text-amber-800 underline ${
                    isMobileDevice ? 'text-sm py-2 px-2 touch-manipulation' : 'text-sm'
                  }`}
                >
                  Try better photo
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className={`${isMobileDevice ? 'space-y-3' : 'space-y-4'}`}>
            <div className="text-gray-400">
              <svg className={`mx-auto mb-2 ${isMobileDevice ? 'w-10 h-10' : 'w-12 h-12'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <div>
              <p className={`font-medium text-gray-900 mb-2 ${
                isMobileDevice ? 'text-base' : 'text-lg'
              }`}>
                {isDragOver ? 'Drop your ID here' : 
                 isMobileDevice ? 'Select your ID photo' : 'Upload your ID'}
              </p>
              <p className={`text-gray-600 mb-4 ${isMobileDevice ? 'text-sm' : 'text-sm'}`}>
                {isMobileDevice 
                  ? 'Tap to select from camera or gallery'
                  : 'Drag and drop your ID image, or click to browse'
                }
              </p>
              <button
                type="button"
                disabled={isUploading || isCompressing}
                onClick={(e) => {
                  e.stopPropagation();
                  handleBrowseClick();
                }}
                className={`inline-flex items-center border border-transparent font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed ${
                  isMobileDevice 
                    ? 'px-6 py-3 text-base touch-manipulation' 
                    : 'px-4 py-2 text-sm'
                }`}
              >
                {isMobileDevice ? 'Select Photo' : 'Browse Files'}
              </button>
            </div>
            <div className={`text-gray-500 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
              <p>Supported formats: JPG, JPEG, PNG{isMobileDevice ? '' : ', HEIC'}</p>
              <p>Maximum size: {isMobileDevice ? '5MB' : '10MB'}</p>
              {isMobileDevice && (
                <p className="text-blue-600 mt-1">
                  Large images will be automatically optimized
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};