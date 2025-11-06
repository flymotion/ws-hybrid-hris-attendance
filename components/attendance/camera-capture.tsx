'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Camera, RotateCcw, Check, X, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

interface CameraCaptureProps {
  onCapture: (imageData: string) => void;
  onClose?: () => void;
  title?: string;
  description?: string;
}

export function CameraCapture({
  onCapture,
  onClose,
  title = "Take Photo",
  description = "Position your face in the frame and capture photo"
}: CameraCaptureProps) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [deviceInfo, setDeviceInfo] = useState<any>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Start camera stream
  const startCamera = useCallback(async () => {
    try {
      setError(null);
      setIsStreaming(true);

      const constraints = {
        video: {
          facingMode: facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }

      // Collect device information
      const userAgent = navigator.userAgent;
      const platform = navigator.platform;

      setDeviceInfo({
        userAgent,
        platform,
        timestamp: new Date().toISOString(),
        camera: {
          facingMode,
          resolution: {
            width: stream.getVideoTracks()[0]?.getSettings().width,
            height: stream.getVideoTracks()[0]?.getSettings().height,
          },
        },
      });
    } catch (err) {
      console.error('Camera error:', err);
      setError('Unable to access camera. Please ensure camera permissions are granted.');
      setIsStreaming(false);
      setIsCapturing(false);
    }
  }, [facingMode]);

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  }, []);

  // Capture photo
  const capturePhoto = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) {
      setError('Camera not ready');
      return;
    }

    try {
      setIsCapturing(true);
      setError(null);

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) {
        throw new Error('Could not get canvas context');
      }

      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      // Draw video frame to canvas
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convert to blob then to data URL
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Could not create blob'));
          }
        }, 'image/jpeg', 0.9);
      });

      const imageData = URL.createObjectURL(blob);
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(blob);
      });

      setCapturedImage(dataUrl);
      stopCamera();
    } catch (err) {
      console.error('Capture error:', err);
      setError('Failed to capture photo');
    } finally {
      setIsCapturing(false);
    }
  }, [stopCamera]);

  // Retake photo
  const retakePhoto = useCallback(() => {
    setCapturedImage(null);
    setError(null);
    startCamera();
  }, [startCamera]);

  // Confirm and use captured photo
  const confirmPhoto = useCallback(() => {
    if (capturedImage) {
      onCapture(capturedImage);
    }
  }, [capturedImage, onCapture]);

  // Switch camera
  const switchCamera = useCallback(() => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  }, []);

  // Initialize camera on mount
  useEffect(() => {
    startCamera();

    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  // Restart camera when facing mode changes
  useEffect(() => {
    if (isStreaming) {
      stopCamera();
      startCamera();
    }
  }, [facingMode, isStreaming, startCamera, stopCamera]);

  return (
    <Card className="w-full max-w-md mx-auto">
      <div className="p-6">
        <div className="text-center mb-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="relative mb-4">
          {!capturedImage ? (
            /* Live camera view */
            <div className="relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full rounded-lg bg-black aspect-video"
              />

              {/* Camera overlay guide */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute inset-4 border-2 border-white/30 rounded-lg">
                  <div className="absolute top-0 left-0 right-0 h-px bg-white/20" />
                  <div className="absolute bottom-0 left-0 right-0 h-px bg-white/20" />
                  <div className="absolute top-0 bottom-0 left-0 w-px bg-white/20" />
                  <div className="absolute top-0 bottom-0 right-0 w-px bg-white/20" />
                </div>

                <div className="absolute bottom-4 left-0 right-0 text-center">
                  <div className="inline-flex items-center bg-black/50 text-white text-sm px-3 py-1 rounded-full">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse" />
                    Position your face in frame
                  </div>
                </div>
              </div>

              {/* Switch camera button for mobile */}
              {window.matchMedia('(max-width: 768px)').matches && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="absolute top-2 right-2 bg-black/50 hover:bg-black/70"
                  onClick={switchCamera}
                  disabled={isCapturing}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
            </div>
          ) : (
            /* Captured image preview */
            <div className="relative">
              <img
                src={capturedImage}
                alt="Captured"
                className="w-full rounded-lg aspect-video object-cover"
              />

              <div className="absolute top-2 right-2">
                <div className="bg-green-500 text-white text-xs px-2 py-1 rounded-full flex items-center">
                  <Check className="h-3 w-3 mr-1" />
                  Photo Captured
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Hidden canvas for image processing */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Action buttons */}
        <div className="flex gap-3">
          {capturedImage ? (
            <>
              <Button
                variant="outline"
                className="flex-1"
                onClick={retakePhoto}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Retake
              </Button>
              <Button
                className="flex-1"
                onClick={confirmPhoto}
              >
                <Check className="mr-2 h-4 w-4" />
                Use Photo
              </Button>
            </>
          ) : (
            <>
              {onClose && (
                <Button
                  variant="outline"
                  onClick={onClose}
                >
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
              )}
              <Button
                className="flex-1"
                onClick={capturePhoto}
                disabled={!isStreaming || isCapturing}
              >
                {isCapturing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="mr-2 h-4 w-4" />
                )}
                {isCapturing ? 'Capturing...' : 'Capture Photo'}
              </Button>
            </>
          )}
        </div>

        {/* Camera status */}
        <div className="mt-4 text-center text-xs text-muted-foreground">
          {isStreaming ? (
            <div className="flex items-center justify-center">
              <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse" />
              Camera Active
            </div>
          ) : (
            <div className="flex items-center justify-center">
              <div className="w-2 h-2 bg-gray-400 rounded-full mr-2" />
              Camera Off
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}