import React, { useRef, useEffect, useState, useCallback } from 'react';
import { CameraCaptureProps } from '../../../../../shared/src/types/idProcessing';
import { ErrorDisplay } from './ErrorDisplay';

interface CameraConstraints {
  video: {
    facingMode: 'user' | 'environment';
    width: { ideal: number };
    height: { ideal: number };
  };
}

// Mobile detection utility
const isMobile = () => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
         (window.innerWidth <= 768 && 'ontouchstart' in window);
};

// Get optimal camera constraints for mobile
const getMobileOptimizedConstraints = (facingMode: 'user' | 'environment'): CameraConstraints => {
  const isPortrait = window.innerHeight > window.innerWidth;
  const screenWidth = window.innerWidth;
  
  // Use lower resolution on smaller screens for better performance
  let idealWidth = 1280;
  let idealHeight = 720;
  
  if (screenWidth <= 480) {
    idealWidth = 640;
    idealHeight = 480;
  } else if (screenWidth <= 768) {
    idealWidth = 1024;
    idealHeight = 576;
  }
  
  return {
    video: {
      facingMode,
      width: { ideal: idealWidth },
      height: { ideal: idealHeight }
    }
  };
};

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, onCancel }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [touchStartY, setTouchStartY] = useState<number | null>(null);

  // Check for multiple cameras and mobile device
  const checkCameraDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      setHasMultipleCameras(videoDevices.length > 1);
      setIsMobileDevice(isMobile());
    } catch (err) {
      console.warn('Could not enumerate devices:', err);
      setIsMobileDevice(isMobile());
    }
  }, []);

  // Handle orientation changes
  const handleOrientationChange = useCallback(() => {
    const newOrientation = window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
    setOrientation(newOrientation);
    
    // On mobile, restart camera with optimized constraints after orientation change
    if (isMobileDevice && streamRef.current) {
      setTimeout(() => {
        const constraints = getMobileOptimizedConstraints(facingMode);
        startCamera(constraints);
      }, 500); // Small delay to let orientation settle
    }
  }, [isMobileDevice, facingMode]);

  // Handle touch gestures for mobile
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setTouchStartY(e.touches[0].clientY);
    }
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartY === null) return;
    
    const touchEndY = e.changedTouches[0].clientY;
    const deltaY = touchStartY - touchEndY;
    
    // Swipe up to switch camera (if multiple cameras available)
    if (Math.abs(deltaY) > 50 && hasMultipleCameras) {
      if (deltaY > 0) {
        switchCamera();
      }
    }
    
    setTouchStartY(null);
  }, [touchStartY, hasMultipleCameras]);

  // Start camera stream with enhanced error handling
  const startCamera = useCallback(async (constraints: CameraConstraints, isRetry: boolean = false) => {
    try {
      setIsLoading(true);
      setError(null);
      if (isRetry) {
        setIsRetrying(true);
      }

      // Stop existing stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }

      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported in this browser. Please use a modern browser like Chrome, Firefox, or Safari.');
      }

      // Check if we're in a secure context (HTTPS or localhost)
      if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        throw new Error('Camera access requires a secure connection (HTTPS). Please use HTTPS or try the file upload option instead.');
      }

      // Mobile-specific camera setup
      if (isMobileDevice) {
        // Request wake lock to prevent screen from turning off during camera use
        if ('wakeLock' in navigator) {
          try {
            await (navigator as any).wakeLock.request('screen');
          } catch (wakeLockError) {
            console.warn('Wake lock failed:', wakeLockError);
          }
        }
      }

      // Request camera access with timeout
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Camera access timeout - please check your camera permissions')), 15000);
      });

      const streamPromise = navigator.mediaDevices.getUserMedia(constraints);
      const stream = await Promise.race([streamPromise, timeoutPromise]) as MediaStream;
      
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        
        // Wait for video to be ready with timeout
        await new Promise((resolve, reject) => {
          if (!videoRef.current) {
            reject(new Error('Video element not available'));
            return;
          }

          const video = videoRef.current;
          let timeoutId: number;
          
          const cleanup = () => {
            video.removeEventListener('loadedmetadata', onLoadedMetadata);
            video.removeEventListener('error', onError);
            if (timeoutId) clearTimeout(timeoutId);
          };
          
          const onLoadedMetadata = () => {
            cleanup();
            resolve(void 0);
          };

          const onError = (e: Event) => {
            cleanup();
            reject(new Error('Failed to load camera stream'));
          };

          // Set timeout for video loading
          timeoutId = setTimeout(() => {
            cleanup();
            reject(new Error('Video loading timeout'));
          }, 10000);

          video.addEventListener('loadedmetadata', onLoadedMetadata);
          video.addEventListener('error', onError);
          
          video.play().catch((playError) => {
            cleanup();
            reject(new Error(`Failed to start video playback: ${playError.message}`));
          });
        });

        // Verify stream is active
        const tracks = stream.getVideoTracks();
        if (tracks.length === 0 || !tracks[0].enabled) {
          throw new Error('Camera stream is not active');
        }
      }

      setIsLoading(false);
      setIsRetrying(false);
      setRetryCount(0);
    } catch (err) {
      console.error('Camera access error:', err);
      setIsLoading(false);
      setIsRetrying(false);
      
      let errorMessage = 'An unexpected error occurred while accessing the camera.';
      
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          errorMessage = 'Camera access denied. Please allow camera permissions and try again.';
        } else if (err.name === 'NotFoundError') {
          errorMessage = 'No camera found. Please ensure your device has a camera.';
        } else if (err.name === 'NotReadableError') {
          errorMessage = 'Camera is already in use by another application.';
        } else if (err.name === 'OverconstrainedError') {
          errorMessage = 'Camera constraints not supported. Trying with different settings...';
          
          // Try with less restrictive constraints
          if (retryCount < 3) {
            setRetryCount(prev => prev + 1);
            setTimeout(() => {
              const fallbackConstraints: CameraConstraints = {
                video: {
                  facingMode: facingMode,
                  width: { ideal: retryCount === 0 ? 1024 : retryCount === 1 ? 640 : 320 },
                  height: { ideal: retryCount === 0 ? 768 : retryCount === 1 ? 480 : 240 }
                }
              };
              startCamera(fallbackConstraints, true);
            }, 1000);
            return;
          } else {
            errorMessage = 'Your camera does not support the required settings. Please try using the file upload option instead.';
          }
        } else if (err.name === 'AbortError') {
          errorMessage = 'Camera access was interrupted. Please try again.';
        } else if (err.name === 'SecurityError') {
          errorMessage = 'Camera access blocked for security reasons. Please check your browser settings.';
        } else if (err.message.includes('timeout')) {
          errorMessage = 'Camera access timeout - please check your camera permissions and try again';
        } else if (err.message.includes('not supported')) {
          errorMessage = err.message;
        } else if (err.message.includes('secure connection')) {
          errorMessage = err.message;
        } else {
          errorMessage = `Failed to access camera: ${err.message}`;
        }
      }
      
      setError(errorMessage);
    }
  }, [facingMode, retryCount]);

  // Initialize camera and set up mobile optimizations
  useEffect(() => {
    const initializeCamera = async () => {
      await checkCameraDevices();
      
      const constraints = isMobileDevice 
        ? getMobileOptimizedConstraints(facingMode)
        : {
            video: {
              facingMode,
              width: { ideal: 1280 },
              height: { ideal: 720 }
            }
          };

      await startCamera(constraints);
    };

    initializeCamera();

    // Add orientation change listener for mobile
    if (isMobileDevice) {
      window.addEventListener('orientationchange', handleOrientationChange);
      window.addEventListener('resize', handleOrientationChange);
    }

    // Cleanup on unmount
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      
      if (isMobileDevice) {
        window.removeEventListener('orientationchange', handleOrientationChange);
        window.removeEventListener('resize', handleOrientationChange);
      }
    };
  }, [facingMode, startCamera, checkCameraDevices, isMobileDevice, handleOrientationChange]);

  // Handle retry camera access
  const handleRetryCamera = useCallback(() => {
    const constraints = isMobileDevice 
      ? getMobileOptimizedConstraints(facingMode)
      : {
          video: {
            facingMode,
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        };
    startCamera(constraints, true);
  }, [facingMode, startCamera, isMobileDevice]);

  // Switch camera
  const switchCamera = useCallback(() => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  }, []);

  // Capture photo
  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) return;

    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw video frame to canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Convert to blob
    canvas.toBlob((blob) => {
      if (blob) {
        onCapture(blob);
      }
    }, 'image/jpeg', 0.9);
  }, [onCapture]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    onCancel();
  }, [onCancel]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-6">
        <ErrorDisplay
          error={error}
          onRetry={handleRetryCamera}
          onStartOver={handleCancel}
          className="max-w-md"
        />
      </div>
    );
  }

  return (
    <div className={`flex flex-col items-center ${isMobileDevice ? 'space-y-2' : 'space-y-4'} ${isMobileDevice ? 'px-2' : ''}`}>
      {/* Camera Preview */}
      <div 
        className={`relative bg-black rounded-lg overflow-hidden ${
          isMobileDevice 
            ? 'w-full max-w-none' 
            : 'max-w-md'
        }`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <video
          ref={videoRef}
          className={`w-full h-auto ${
            isMobileDevice 
              ? orientation === 'portrait' 
                ? 'max-h-[60vh]' 
                : 'max-h-[50vh]'
              : 'max-w-md'
          }`}
          autoPlay
          playsInline
          muted
        />
        
        {/* Loading overlay */}
        {(isLoading || isRetrying) && (
          <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50">
            <div className="text-white text-center px-4">
              <div className="relative">
                <div className={`animate-spin rounded-full border-b-2 border-white mx-auto mb-2 ${
                  isMobileDevice ? 'h-6 w-6' : 'h-8 w-8'
                }`}></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className={`bg-white rounded-full animate-pulse ${
                    isMobileDevice ? 'w-1.5 h-1.5' : 'w-2 h-2'
                  }`}></div>
                </div>
              </div>
              <p className={`font-medium ${isMobileDevice ? 'text-sm' : ''}`}>
                {isRetrying ? 'Retrying camera access...' : 'Starting camera...'}
              </p>
              {retryCount > 0 && (
                <p className={`mt-1 text-gray-300 ${isMobileDevice ? 'text-xs' : 'text-sm'}`}>
                  Attempt {retryCount + 1} of 3
                </p>
              )}
              <div className={`mt-2 text-gray-300 ${isMobileDevice ? 'text-xs' : 'text-xs'}`}>
                {isRetrying ? 'Trying different camera settings...' : 
                 isMobileDevice ? 'Please allow camera access' : 'Please allow camera permissions'}
              </div>
            </div>
          </div>
        )}

        {/* Visual guides overlay */}
        {!isLoading && (
          <div className="absolute inset-0 pointer-events-none">
            {/* ID card outline guide */}
            <div className={`absolute border-2 border-white border-dashed rounded-lg flex items-center justify-center ${
              isMobileDevice ? 'inset-2' : 'inset-4'
            }`}>
              <div className={`text-white text-center bg-black bg-opacity-50 px-3 py-1 rounded ${
                isMobileDevice && orientation === 'landscape' ? 'hidden' : ''
              }`}>
                <p className={`${isMobileDevice ? 'text-xs' : 'text-sm'}`}>
                  Position ID card within this frame
                </p>
              </div>
            </div>
            
            {/* Corner guides - smaller on mobile */}
            <div className={`absolute border-l-4 border-t-4 border-white ${
              isMobileDevice ? 'top-2 left-2 w-4 h-4' : 'top-4 left-4 w-6 h-6'
            }`}></div>
            <div className={`absolute border-r-4 border-t-4 border-white ${
              isMobileDevice ? 'top-2 right-2 w-4 h-4' : 'top-4 right-4 w-6 h-6'
            }`}></div>
            <div className={`absolute border-l-4 border-b-4 border-white ${
              isMobileDevice ? 'bottom-2 left-2 w-4 h-4' : 'bottom-4 left-4 w-6 h-6'
            }`}></div>
            <div className={`absolute border-r-4 border-b-4 border-white ${
              isMobileDevice ? 'bottom-2 right-2 w-4 h-4' : 'bottom-4 right-4 w-6 h-6'
            }`}></div>
          </div>
        )}

        {/* Mobile-specific touch hint */}
        {isMobileDevice && hasMultipleCameras && !isLoading && (
          <div className="absolute top-2 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-xs">
            Swipe up to switch camera
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className={`text-center ${isMobileDevice ? 'px-4' : 'max-w-md'}`}>
        <p className={`text-gray-700 mb-2 ${isMobileDevice ? 'text-sm' : ''}`}>
          Position your ID card within the frame. Make sure the text is clear and readable.
        </p>
        <p className={`text-gray-500 ${isMobileDevice ? 'text-xs' : 'text-sm'}`}>
          {isMobileDevice 
            ? 'Ensure good lighting and hold steady while capturing.'
            : 'Ensure good lighting and avoid glare or shadows on the document.'
          }
        </p>
        {isMobileDevice && orientation === 'landscape' && (
          <p className="text-xs text-blue-600 mt-1">
            Rotate to portrait mode for better capture quality
          </p>
        )}
      </div>

      {/* Controls */}
      <div className={`flex items-center justify-center ${
        isMobileDevice ? 'space-x-6 py-4' : 'space-x-4'
      }`}>
        {/* Camera switch button */}
        {hasMultipleCameras && (
          <button
            onClick={switchCamera}
            disabled={isLoading}
            className={`bg-gray-600 text-white rounded-full hover:bg-gray-700 active:bg-gray-800 transition-colors disabled:opacity-50 ${
              isMobileDevice 
                ? 'p-4 touch-manipulation' 
                : 'p-3'
            }`}
            title="Switch camera"
          >
            <svg className={`${isMobileDevice ? 'w-7 h-7' : 'w-6 h-6'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        )}

        {/* Capture button - larger on mobile */}
        <button
          onClick={capturePhoto}
          disabled={isLoading}
          className={`bg-blue-600 text-white rounded-full hover:bg-blue-700 active:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            isMobileDevice 
              ? 'p-6 touch-manipulation shadow-lg' 
              : 'p-4'
          }`}
          title="Take photo"
        >
          <svg className={`${isMobileDevice ? 'w-10 h-10' : 'w-8 h-8'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>

        {/* Cancel button */}
        <button
          onClick={handleCancel}
          className={`bg-gray-600 text-white rounded-md hover:bg-gray-700 active:bg-gray-800 transition-colors ${
            isMobileDevice 
              ? 'px-6 py-3 text-sm touch-manipulation' 
              : 'px-4 py-2'
          }`}
        >
          Cancel
        </button>
      </div>

      {/* Hidden canvas for image capture */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};