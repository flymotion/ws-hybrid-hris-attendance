'use client';

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { CameraCapture } from './camera-capture';
import { getLocationAddress, getCurrentLocation, isValidCoordinates } from '@/lib/geolocation';
import { Loader2, MapPin, Clock, Camera, Coffee, Briefcase, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/use-auth';

interface AttendanceState {
  canCheckIn: boolean;
  canCheckOut: boolean;
  canBreakStart: boolean;
  canBreakEnd: boolean;
  canOvertimeStart: boolean;
  canOvertimeEnd: boolean;
  currentStatus: 'NOT_CHECKED_IN' | 'CHECKED_IN' | 'ON_BREAK' | 'ON_OVERTIME' | 'CHECKED_OUT';
  todayRecords: any[];
  locationInfo: {
    latitude: number;
    longitude: number;
    accuracy: number;
    address: string;
  } | null;
}

export function AttendanceDashboard() {
  const { user } = useAuth();
  const [showCamera, setShowCamera] = useState(false);
  const [currentAction, setCurrentAction] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [attendanceState, setAttendanceState] = useState<AttendanceState>({
    canCheckIn: true,
    canCheckOut: false,
    canBreakStart: false,
    canBreakEnd: false,
    canOvertimeStart: false,
    canOvertimeEnd: false,
    currentStatus: 'NOT_CHECKED_IN',
    todayRecords: [],
    locationInfo: null,
  });

  // Fetch today's attendance records
  const fetchTodayAttendance = useCallback(async () => {
    try {
      const response = await fetch('/api/attendance/today');
      if (response.ok) {
        const data = await response.json();
        setAttendanceState(prev => ({
          ...prev,
          ...data,
        }));
      }
    } catch (error) {
      console.error('Failed to fetch today\'s attendance:', error);
    }
  }, []);

  // Get current location
  const getCurrentLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      const location = await getCurrentLocation({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      });

      if (!isValidCoordinates(location.latitude, location.longitude)) {
        throw new Error('Invalid GPS coordinates');
      }

      // Get address from coordinates
      const address = await getLocationAddress(location);

      setAttendanceState(prev => ({
        ...prev,
        locationInfo: {
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy || 0,
          address,
        },
      }));

      return location;
    } catch (error) {
      console.error('Location error:', error);
      toast.error('Failed to get location. Please enable GPS.');
      throw error;
    } finally {
      setLocationLoading(false);
    }
  }, []);

  // Handle attendance action
  const handleAttendanceAction = useCallback(async (action: string, imageData?: string) => {
    if (!imageData && !['break-start', 'overtime-start'].includes(action)) {
      // Actions that don't need camera
      setShowCamera(false);
    }

    setIsLoading(true);
    try {
      let location;
      if (!attendanceState.locationInfo) {
        location = await getCurrentLocation();
      } else {
        location = attendanceState.locationInfo;
      }

      let body: any = {
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        deviceInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform,
          timestamp: new Date().toISOString(),
        },
      };

      // Add photo data for actions that require it
      if (imageData) {
        body.photoData = imageData;
      }

      // Add reason for overtime start
      if (action === 'overtime-start') {
        const reason = prompt('Please enter the reason for overtime:');
        if (!reason) {
          throw new Error('Overtime reason is required');
        }
        body.reason = reason;
      }

      const endpoint = `/api/attendance/${action}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(data.message);

        // Show validation warnings if any
        if (data.validations) {
          if (!data.validations.location.isValid) {
            toast.warning(`Location warning: ${Math.round(data.validations.location.distance)}m from office`);
          }
          if (!data.validations.face.isValid) {
            toast.warning(`Face verification: ${data.validations.face.errorMessage}`);
          }
        }

        // Refresh attendance state
        await fetchTodayAttendance();
        setShowCamera(false);
      } else {
        toast.error(data.error || 'Attendance action failed');
      }
    } catch (error) {
      console.error('Attendance action error:', error);
      toast.error('Failed to complete attendance action');
    } finally {
      setIsLoading(false);
    }
  }, [attendanceState.locationInfo, getCurrentLocation, fetchTodayAttendance]);

  // Show camera for photo capture
  const showCameraForAction = (action: string) => {
    setCurrentAction(action);
    setShowCamera(true);
  };

  // Handle photo capture
  const handlePhotoCapture = (imageData: string) => {
    handleAttendanceAction(currentAction, imageData);
  };

  // Get status color and icon
  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'CHECKED_IN':
        return { color: 'bg-blue-500', icon: <CheckCircle className="h-4 w-4" />, text: 'Checked In' };
      case 'ON_BREAK':
        return { color: 'bg-yellow-500', icon: <Coffee className="h-4 w-4" />, text: 'On Break' };
      case 'ON_OVERTIME':
        return { color: 'bg-purple-500', icon: <Briefcase className="h-4 w-4" />, text: 'Overtime' };
      case 'CHECKED_OUT':
        return { color: 'bg-green-500', icon: <CheckCircle className="h-4 w-4" />, text: 'Checked Out' };
      default:
        return { color: 'bg-gray-500', icon: <XCircle className="h-4 w-4" />, text: 'Not Checked In' };
    }
  };

  // Initialize location and fetch data on mount
  useEffect(() => {
    getCurrentLocation();
    fetchTodayAttendance();

    // Set up periodic location updates
    const locationInterval = setInterval(() => {
      getCurrentLocation();
    }, 5 * 60 * 1000); // Update location every 5 minutes

    return () => clearInterval(locationInterval);
  }, [getCurrentLocation, fetchTodayAttendance]);

  const statusInfo = getStatusInfo(attendanceState.currentStatus);

  if (showCamera) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <CameraCapture
          onCapture={handlePhotoCapture}
          onClose={() => setShowCamera(false)}
          title={`${currentAction.replace('-', ' ').toUpperCase()}`}
          description="Position your face in the frame and capture photo"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Attendance Status</span>
            <Badge variant="secondary" className={`${statusInfo.color} text-white`}>
              {statusInfo.icon}
              <span className="ml-2">{statusInfo.text}</span>
            </Badge>
          </CardTitle>
          <CardDescription>
            Welcome back, {user?.name || 'User'}! Here's your current attendance status.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Location Info */}
          <div className="flex items-center space-x-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">
              {locationLoading ? (
                <div className="flex items-center">
                  <Loader2 className="h-3 w-3 animate-spin mr-2" />
                  Getting location...
                </div>
              ) : attendanceState.locationInfo ? (
                <span>
                  {attendanceState.locationInfo.address}
                  <span className="text-muted-foreground ml-2">
                    (±{Math.round(attendanceState.locationInfo.accuracy)}m)
                  </span>
                </span>
              ) : (
                <span className="text-red-500">Location unavailable</span>
              )}
            </span>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Button
              onClick={() => showCameraForAction('check-in')}
              disabled={!attendanceState.canCheckIn || isLoading || locationLoading}
              className="h-auto p-4 flex flex-col"
              variant={attendanceState.canCheckIn ? 'default' : 'secondary'}
            >
              <Camera className="h-6 w-6 mb-2" />
              <span>Check In</span>
              <span className="text-xs opacity-70">Start work</span>
            </Button>

            <Button
              onClick={() => showCameraForAction('check-out')}
              disabled={!attendanceState.canCheckOut || isLoading || locationLoading}
              className="h-auto p-4 flex flex-col"
              variant={attendanceState.canCheckOut ? 'destructive' : 'secondary'}
            >
              <Camera className="h-6 w-6 mb-2" />
              <span>Check Out</span>
              <span className="text-xs opacity-70">End work</span>
            </Button>

            <Button
              onClick={() => showCameraForAction('break-start')}
              disabled={!attendanceState.canBreakStart || isLoading || locationLoading}
              className="h-auto p-4 flex flex-col"
              variant={attendanceState.canBreakStart ? 'secondary' : 'outline'}
            >
              <Coffee className="h-6 w-6 mb-2" />
              <span>Break Start</span>
              <span className="text-xs opacity-70">Take a break</span>
            </Button>

            <Button
              onClick={() => showCameraForAction('break-end')}
              disabled={!attendanceState.canBreakEnd || isLoading || locationLoading}
              className="h-auto p-4 flex flex-col"
              variant={attendanceState.canBreakEnd ? 'default' : 'outline'}
            >
              <Coffee className="h-6 w-6 mb-2" />
              <span>Break End</span>
              <span className="text-xs opacity-70">Resume work</span>
            </Button>

            <Button
              onClick={() => showCameraForAction('overtime-start')}
              disabled={!attendanceState.canOvertimeStart || isLoading || locationLoading}
              className="h-auto p-4 flex flex-col"
              variant={attendanceState.canOvertimeStart ? 'secondary' : 'outline'}
            >
              <Briefcase className="h-6 w-6 mb-2" />
              <span>Overtime</span>
              <span className="text-xs opacity-70">Start overtime</span>
            </Button>

            <Button
              onClick={() => showCameraForAction('overtime-end')}
              disabled={!attendanceState.canOvertimeEnd || isLoading || locationLoading}
              className="h-auto p-4 flex flex-col"
              variant={attendanceState.canOvertimeEnd ? 'destructive' : 'outline'}
            >
              <Briefcase className="h-6 w-6 mb-2" />
              <span>End Overtime</span>
              <span className="text-xs opacity-70">Finish overtime</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Today's Records */}
      {attendanceState.todayRecords.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="mr-2 h-5 w-5" />
              Today's Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {attendanceState.todayRecords.map((record, index) => {
                const actionType = record.type.replace('_', ' ').toUpperCase();
                const time = new Date(record.timestamp).toLocaleTimeString();
                const isValid = record.isLocationValid && record.isFaceValid;

                return (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Badge variant={isValid ? 'default' : 'destructive'}>
                        {actionType}
                      </Badge>
                      <span className="font-medium">{time}</span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {!record.isLocationValid && (
                        <Badge variant="outline" className="text-orange-500 border-orange-500">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Location
                        </Badge>
                      )}
                      {!record.isFaceValid && (
                        <Badge variant="outline" className="text-orange-500 border-orange-500">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Face
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle>Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>• Ensure you are within the office premises (GPS radius) for attendance</p>
          <p>• Face verification is required for all attendance actions</p>
          <p>• Make sure your face is clearly visible and well-lit</p>
          <p>• Internet connection is required for real-time validation</p>
          <p>• Location services must be enabled on your device</p>
        </CardContent>
      </Card>
    </div>
  );
}