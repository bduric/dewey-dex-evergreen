import heicConvert from 'heic-convert';
import { logger } from '../utils/logger';

/**
 * Service for converting various image formats to JPEG
 * Handles HEIC, HEIF, and other formats that Azure doesn't support natively
 */
export class ImageConversionService {
  
  /**
   * Convert image to JPEG format if needed
   */
  static async convertToJpeg(imageBuffer: Buffer, originalFilename?: string): Promise<{
    buffer: Buffer;
    wasConverted: boolean;
    originalFormat: string;
    finalFormat: string;
  }> {
    try {
      const detectedFormat = this.detectImageFormat(imageBuffer, originalFilename);
      
      logger.info('Image format detection:', { 
        detectedFormat, 
        originalFilename,
        bufferSize: imageBuffer.length 
      });

      // If it's already JPEG, return as-is
      if (detectedFormat === 'jpeg') {
        return {
          buffer: imageBuffer,
          wasConverted: false,
          originalFormat: detectedFormat,
          finalFormat: 'jpeg'
        };
      }

      // Convert HEIC/HEIF to JPEG
      if (detectedFormat === 'heic' || detectedFormat === 'heif') {
        logger.info('Converting HEIC/HEIF to JPEG...');
        
        const jpegBuffer = await heicConvert({
          buffer: imageBuffer,
          format: 'JPEG',
          quality: 0.9 // High quality for OCR
        });

        logger.info('HEIC/HEIF conversion completed', {
          originalSize: imageBuffer.length,
          convertedSize: jpegBuffer.length,
          compressionRatio: ((imageBuffer.length - jpegBuffer.length) / imageBuffer.length * 100).toFixed(1) + '%'
        });

        return {
          buffer: Buffer.from(jpegBuffer),
          wasConverted: true,
          originalFormat: detectedFormat,
          finalFormat: 'jpeg'
        };
      }

      // For PNG, WebP, etc., we could add more conversions here
      // For now, try to pass them through (Azure supports PNG)
      if (detectedFormat === 'png' || detectedFormat === 'webp') {
        logger.info(`Passing through ${detectedFormat} format (supported by Azure)`);
        return {
          buffer: imageBuffer,
          wasConverted: false,
          originalFormat: detectedFormat,
          finalFormat: detectedFormat
        };
      }

      // Unknown format - try to pass through
      logger.warn('Unknown image format, attempting to pass through:', { detectedFormat });
      return {
        buffer: imageBuffer,
        wasConverted: false,
        originalFormat: detectedFormat,
        finalFormat: 'unknown'
      };

    } catch (error) {
      logger.error('Image conversion failed:', error);
      
      // If conversion fails, try to pass through the original
      return {
        buffer: imageBuffer,
        wasConverted: false,
        originalFormat: 'unknown',
        finalFormat: 'unknown'
      };
    }
  }

  /**
   * Detect image format from buffer and filename
   */
  private static detectImageFormat(buffer: Buffer, filename?: string): string {
    // Check magic bytes first (most reliable)
    if (buffer.length >= 4) {
      // JPEG: FF D8 FF
      if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
        return 'jpeg';
      }
      
      // PNG: 89 50 4E 47
      if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
        return 'png';
      }
      
      // WebP: starts with "RIFF" and contains "WEBP"
      if (buffer.length >= 12 && 
          buffer.subarray(0, 4).toString() === 'RIFF' && 
          buffer.subarray(8, 12).toString() === 'WEBP') {
        return 'webp';
      }
    }

    // Check for HEIC/HEIF (more complex detection)
    if (buffer.length >= 12) {
      const header = buffer.subarray(0, 12).toString();
      if (header.includes('ftyp')) {
        const brandBytes = buffer.subarray(8, 12).toString();
        if (brandBytes.includes('heic') || brandBytes.includes('mif1') || brandBytes.includes('heif')) {
          return 'heic';
        }
      }
    }

    // Fallback to filename extension
    if (filename) {
      const ext = filename.toLowerCase().split('.').pop();
      switch (ext) {
        case 'jpg':
        case 'jpeg':
          return 'jpeg';
        case 'png':
          return 'png';
        case 'heic':
        case 'heif':
          return 'heic';
        case 'webp':
          return 'webp';
        default:
          return 'unknown';
      }
    }

    return 'unknown';
  }

  /**
   * Check if a format is supported by Azure Document Intelligence
   */
  static isSupportedByAzure(format: string): boolean {
    const supportedFormats = ['jpeg', 'png', 'pdf', 'tiff', 'bmp'];
    return supportedFormats.includes(format.toLowerCase());
  }

  /**
   * Get recommended conversion target for a given format
   */
  static getConversionTarget(format: string): string {
    switch (format.toLowerCase()) {
      case 'heic':
      case 'heif':
      case 'webp':
        return 'jpeg'; // Convert to JPEG for best OCR results
      default:
        return format; // Keep original format if supported
    }
  }
}