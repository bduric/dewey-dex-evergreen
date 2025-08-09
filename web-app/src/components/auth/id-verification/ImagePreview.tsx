import React, { useEffect, useState, useRef, useCallback } from 'react';
import { ImagePreviewProps, ImageQualityResult } from '../../../../../shared/src/types/idProcessing';

export const ImagePreview: React.FC<ImagePreviewProps> = ({ imageBlob, onConfirm, onRetake }) => {
  const [imageUrl, setImageUrl] = useState<string>('');
  const [qualityResult, setQualityResult] = useState<ImageQualityResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Create image URL from blob
  useEffect(() => {
    const url = URL.createObjectURL(imageBlob);
    setImageUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [imageBlob]);

  // Basic blur detection using canvas
  const detectBlur = useCallback((canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): number => {
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    // Convert to grayscale and calculate variance (simple blur detection)
    let sum = 0;
    let sumSquared = 0;
    const pixelCount = data.length / 4;
    
    for (let i = 0; i < data.length; i += 4) {
      // Convert RGB to grayscale
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += gray;
      sumSquared += gray * gray;
    }
    
    const mean = sum / pixelCount;
    const variance = (sumSquared / pixelCount) - (mean * mean);
    
    // Higher variance indicates less blur (sharper image)
    // Normalize to 0-100 scale
    return Math.min(100, variance / 100);
  }, []);

  // Check brightness levels
  const checkBrightness = useCallback((canvas: HTMLCanvasElement, context: CanvasRenderingContext2D): number => {
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    let totalBrightness = 0;
    const pixelCount = data.length / 4;
    
    for (let i = 0; i < data.length; i += 4) {
      // Calculate perceived brightness
      const brightness = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      totalBrightness += brightness;
    }
    
    return totalBrightness / pixelCount;
  }, []);

  // Analyze image quality
  const analyzeImageQuality = useCallback(async () => {
    if (!imageRef.current || !canvasRef.current) return;

    setIsAnalyzing(true);
    
    try {
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const image = imageRef.current;
      
      if (!context) return;

      // Wait for image to load
      await new Promise((resolve) => {
        if (image.complete) {
          resolve(void 0);
        } else {
          image.onload = () => resolve(void 0);
        }
      });

      // Set canvas size to match image
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      
      // Draw image to canvas for analysis
      context.drawImage(image, 0, 0);

      // Perform quality checks
      const sharpness = detectBlur(canvas, context);
      const brightness = checkBrightness(canvas, context);
      
      const issues: string[] = [];
      let confidence = 100;

      // Check for blur (sharpness threshold)
      if (sharpness < 30) {
        issues.push('Image appears blurry');
        confidence -= 30;
      }

      // Check brightness levels
      if (brightness < 50) {
        issues.push('Image is too dark');
        confidence -= 20;
      } else if (brightness > 200) {
        issues.push('Image is too bright or has glare');
        confidence -= 20;
      }

      // Check image dimensions (too small might be hard to read)
      if (image.naturalWidth < 800 || image.naturalHeight < 600) {
        issues.push('Image resolution is low');
        confidence -= 15;
      }

      const result: ImageQualityResult = {
        isAcceptable: confidence >= 60,
        issues,
        confidence: Math.max(0, confidence)
      };

      setQualityResult(result);
    } catch (error) {
      console.error('Error analyzing image quality:', error);
      // Default to acceptable if analysis fails
      setQualityResult({
        isAcceptable: true,
        issues: [],
        confidence: 75
      });
    } finally {
      setIsAnalyzing(false);
    }
  }, [detectBlur, checkBrightness]);

  // Analyze quality when image loads
  useEffect(() => {
    if (imageUrl) {
      analyzeImageQuality();
    }
  }, [imageUrl, analyzeImageQuality]);

  const handleConfirm = useCallback(() => {
    onConfirm();
  }, [onConfirm]);

  const handleRetake = useCallback(() => {
    onRetake();
  }, [onRetake]);

  return (
    <div className="flex flex-col items-center space-y-4 max-w-md mx-auto">
      {/* Image Preview */}
      <div className="relative bg-gray-100 rounded-lg overflow-hidden">
        <img
          ref={imageRef}
          src={imageUrl}
          alt="ID Preview"
          className="w-full h-auto max-w-md"
          onLoad={analyzeImageQuality}
        />
        
        {/* Analysis overlay */}
        {isAnalyzing && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50">
            <div className="text-white text-center">
              <div className="relative">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white mx-auto mb-2"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                </div>
              </div>
              <p className="text-sm font-medium">Analyzing image quality...</p>
              <p className="text-xs text-gray-300 mt-1">Checking clarity and readability</p>
            </div>
          </div>
        )}
      </div>

      {/* Quality Assessment */}
      {qualityResult && !isAnalyzing && (
        <div className={`w-full p-4 rounded-lg ${
          qualityResult.isAcceptable 
            ? 'bg-green-50 border border-green-200' 
            : 'bg-yellow-50 border border-yellow-200'
        }`}>
          <div className="flex items-center mb-2">
            {qualityResult.isAcceptable ? (
              <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-yellow-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.732-.833-2.5 0L4.268 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            )}
            <span className={`font-medium ${
              qualityResult.isAcceptable ? 'text-green-800' : 'text-yellow-800'
            }`}>
              {qualityResult.isAcceptable ? 'Good Quality' : 'Quality Issues Detected'}
            </span>
          </div>
          
          <div className="mb-2">
            <div className="flex justify-between text-sm mb-1">
              <span className={qualityResult.isAcceptable ? 'text-green-700' : 'text-yellow-700'}>
                Quality Score
              </span>
              <span className={qualityResult.isAcceptable ? 'text-green-700' : 'text-yellow-700'}>
                {qualityResult.confidence}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`h-2 rounded-full ${
                  qualityResult.confidence >= 80 ? 'bg-green-500' :
                  qualityResult.confidence >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                }`}
                style={{ width: `${qualityResult.confidence}%` }}
              ></div>
            </div>
          </div>

          {qualityResult.issues.length > 0 && (
            <div>
              <p className={`text-sm font-medium mb-1 ${
                qualityResult.isAcceptable ? 'text-green-700' : 'text-yellow-700'
              }`}>
                {qualityResult.isAcceptable ? 'Minor Issues:' : 'Issues Found:'}
              </p>
              <ul className={`text-sm space-y-1 ${
                qualityResult.isAcceptable ? 'text-green-600' : 'text-yellow-600'
              }`}>
                {qualityResult.issues.map((issue, index) => (
                  <li key={index} className="flex items-center">
                    <span className="w-1 h-1 bg-current rounded-full mr-2"></span>
                    {issue}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!qualityResult.isAcceptable && (
            <p className="text-sm text-yellow-700 mt-2">
              For best results, consider retaking the photo with better lighting and focus.
            </p>
          )}
        </div>
      )}

      {/* Instructions */}
      <div className="text-center">
        <p className="text-gray-700 mb-2">
          Review your ID photo. Make sure all text is clear and readable.
        </p>
        <p className="text-sm text-gray-500">
          You can retake the photo if needed, or proceed if it looks good.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex space-x-4 w-full">
        <button
          onClick={handleRetake}
          className="flex-1 px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
        >
          Retake Photo
        </button>
        <button
          onClick={handleConfirm}
          disabled={isAnalyzing}
          className={`flex-1 px-4 py-2 rounded-md transition-colors ${
            qualityResult?.isAcceptable 
              ? 'bg-blue-600 hover:bg-blue-700 text-white' 
              : 'bg-yellow-600 hover:bg-yellow-700 text-white'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {isAnalyzing ? 'Analyzing...' : 
           qualityResult?.isAcceptable ? 'Use This Photo' : 'Use Anyway'}
        </button>
      </div>

      {/* Hidden canvas for image analysis */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};