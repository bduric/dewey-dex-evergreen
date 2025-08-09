import multer from 'multer';
import { Request } from 'express';
import { ApiError } from '../utils/ApiError';

// Configure multer for memory storage (we'll process and store in cloud)
const storage = multer.memoryStorage();

// File filter function
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Check file type - be more flexible with HEIC detection
  const allowedMimeTypes = [
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/heic',
    'image/heif',
    'application/octet-stream' // Some browsers send HEIC as this
  ];
  
  // Also check file extension for HEIC files (some browsers don't set correct MIME type)
  const filename = file.originalname?.toLowerCase() || '';
  const isHeicByExtension = filename.endsWith('.heic') || filename.endsWith('.heif');
  
  if (allowedMimeTypes.includes(file.mimetype) || isHeicByExtension) {
    cb(null, true);
  } else {
    cb(new ApiError(
      'INVALID_FILE_TYPE', 
      `Invalid file type "${file.mimetype}" for file "${file.originalname}". Allowed types: JPEG, PNG, HEIC, HEIF`,
      400
    ));
  }
};

// Configure multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1 // Only allow 1 file
  }
});

// Middleware for single file upload
export const uploadIDImage = upload.single('idImage');

// Error handling middleware for multer errors
export const handleUploadError = (error: any, req: Request, res: any, next: any) => {
  // Log the error for debugging
  console.error('Upload error:', {
    type: error.constructor.name,
    message: error.message,
    code: error.code,
    field: error.field,
    timestamp: new Date().toISOString()
  });

  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(413).json({
          success: false,
          error: {
            code: 'FILE_TOO_LARGE',
            message: 'File too large. Maximum size is 10MB.',
            isRetryable: false,
            details: {
              maxSize: '10MB',
              receivedSize: req.file ? `${(req.file.size / (1024 * 1024)).toFixed(1)}MB` : 'Unknown'
            }
          }
        });
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({
          success: false,
          error: {
            code: 'TOO_MANY_FILES',
            message: 'Only one file is allowed per upload.',
            isRetryable: false,
            details: {
              maxFiles: 1
            }
          }
        });
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({
          success: false,
          error: {
            code: 'UNEXPECTED_FILE',
            message: 'Unexpected file field. Please use "idImage" as the field name.',
            isRetryable: false,
            details: {
              expectedField: 'idImage',
              receivedField: error.field
            }
          }
        });
      case 'LIMIT_PART_COUNT':
        return res.status(400).json({
          success: false,
          error: {
            code: 'TOO_MANY_PARTS',
            message: 'Too many form parts in the request.',
            isRetryable: false
          }
        });
      case 'LIMIT_FIELD_KEY':
        return res.status(400).json({
          success: false,
          error: {
            code: 'FIELD_NAME_TOO_LONG',
            message: 'Field name is too long.',
            isRetryable: false
          }
        });
      case 'LIMIT_FIELD_VALUE':
        return res.status(400).json({
          success: false,
          error: {
            code: 'FIELD_VALUE_TOO_LONG',
            message: 'Field value is too long.',
            isRetryable: false
          }
        });
      case 'LIMIT_FIELD_COUNT':
        return res.status(400).json({
          success: false,
          error: {
            code: 'TOO_MANY_FIELDS',
            message: 'Too many fields in the request.',
            isRetryable: false
          }
        });
      default:
        return res.status(400).json({
          success: false,
          error: {
            code: 'UPLOAD_ERROR',
            message: error.message || 'An error occurred during file upload.',
            isRetryable: true,
            details: {
              multerCode: error.code
            }
          }
        });
    }
  }
  
  // Handle ApiError from file filter
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        isRetryable: error.isRetryable || false
      }
    });
  }
  
  // Handle other common upload errors
  if (error.message && error.message.includes('ENOENT')) {
    return res.status(500).json({
      success: false,
      error: {
        code: 'STORAGE_ERROR',
        message: 'Temporary storage error. Please try again.',
        isRetryable: true
      }
    });
  }
  
  if (error.message && error.message.includes('EMFILE')) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVER_OVERLOADED',
        message: 'Server is temporarily overloaded. Please try again in a few minutes.',
        isRetryable: true
      }
    });
  }
  
  // Pass other errors to the next error handler
  next(error);
};