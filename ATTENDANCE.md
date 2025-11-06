# Attendance System - HRIS & Online Presence

This document describes the comprehensive attendance system with GPS location validation and face verification capabilities.

## Overview

The attendance system provides:
- **GPS Location Validation**: Verify employee is within office premises
- **Face Verification**: Ensure correct person is checking in/out
- **Multi-type Attendance**: Check in/out, breaks, and overtime tracking
- **Real-time Validation**: Immediate feedback on attendance validity
- **Comprehensive Reporting**: Detailed attendance history and analytics
- **Mobile-Friendly**: Works on smartphones and tablets

## Features

### 1. Check In / Check Out
- **GPS Validation**: Validates location against office coordinates
- **Face Recognition**: Captures and verifies selfie
- **Time Tracking**: Accurate timestamp from server
- **Location Logging**: Stores GPS coordinates and address
- **Photo Storage**: Secure photo storage with metadata

### 2. Break Management
- **Break Start/End**: Track break times
- **Automatic Calculation**: Deduct break time from work hours
- **Location Validation**: Must be within office radius
- **Face Verification**: Required for both start and end

### 3. Overtime Tracking
- **Overtime Start/End**: Record overtime periods
- **Reason Required**: Specify overtime reason
- **Automatic Calculation**: Calculate overtime duration
- **Pay Rate Support**: Configurable overtime rates

### 4. Real-time Validation
- **Location Validation**: Check if within GPS radius
- **Face Detection**: Verify single person in photo
- **Quality Checks**: Photo quality and confidence scoring
- **Immediate Feedback**: Real-time validation results

## API Endpoints

### Attendance Actions
```
POST /api/attendance/check-in        - Check in for work
POST /api/attendance/check-out       - Check out from work
POST /api/attendance/break-start     - Start break
POST /api/attendance/break-end       - End break
POST /api/attendance/overtime-start  - Start overtime
POST /api/attendance/overtime-end    - End overtime
```

### Attendance Data
```
GET  /api/attendance/today           - Get today's attendance status
GET  /api/attendance/history         - Get attendance history
GET  /api/attendance/[id]            - Get specific attendance record
```

### Validation Requirements
```json
{
  "latitude": "number (-90 to 90)",
  "longitude": "number (-180 to 180)",
  "accuracy": "number (meters)",
  "photoData": "string (base64 encoded)",
  "reason": "string (for overtime only)",
  "deviceInfo": "object (optional)"
}
```

## Location Validation

### GPS Accuracy Requirements
- **Minimum Accuracy**: 100 meters maximum
- **Optimal Accuracy**: 10-30 meters preferred
- **Fallback**: Manual location if GPS unavailable

### Branch Configuration
```sql
-- Branch office settings
{
  "name": "Head Office",
  "latitude": -6.2088,
  "longitude": 106.8456,
  "radius": 100,  // meters
  "address": "Jakarta, Indonesia"
}
```

### Validation Logic
```typescript
// Calculate distance using Haversine formula
const distance = calculateDistance(userLocation, branchLocation);
const isWithinRadius = distance <= branch.radius;

// Return validation result
{
  isValid: isWithinRadius,
  distance: distance,
  allowedRadius: branch.radius
}
```

## Face Verification

### Face Detection Requirements
- **Single Person**: Only one face should be detected
- **Face Quality**: Minimum confidence score of 0.6
- **Lighting**: Adequate lighting for clear detection
- **Position**: Face should be centered in frame

### Photo Specifications
- **Resolution**: Minimum 640x480 pixels
- **Format**: JPEG with 90% quality
- **Size**: Maximum 2MB after compression
- **Storage**: Compressed and optimized for storage

### Face Validation Flow
```
1. Capture photo from camera
2. Detect faces in image
3. Validate single person present
4. Check confidence score
5. Extract face embedding
6. Store face data for comparison
7. Return validation result
```

## Attendance States

### State Machine
```
NOT_CHECKED_IN → CHECKED_IN → [ON_BREAK | ON_OVERTIME] → CHECKED_OUT

NOT_CHECKED_IN
├── Can: Check In
└── Cannot: Check Out, Break, Overtime

CHECKED_IN
├── Can: Check Out, Break Start, Overtime Start
└── Cannot: Check In

ON_BREAK
├── Can: Break End
└── Cannot: Check In, Check Out, Break Start

ON_OVERTIME
├── Can: Overtime End
└── Cannot: Check In, Check Out, Break

CHECKED_OUT
├── Can: Check In (next day)
└── Cannot: All actions
```

## Data Models

### Attendance Record
```typescript
interface AttendanceRecord {
  id: string;
  employeeId: string;
  type: 'CHECK_IN' | 'CHECK_OUT' | 'BREAK_START' | 'BREAK_END' | 'OVERTIME_START' | 'OVERTIME_END';
  timestamp: Date;
  latitude: number;
  longitude: number;
  accuracy: number;
  address: string;
  photoUrl: string;
  photoFaceData: {
    faceCount: number;
    confidence: number;
  };
  isLocationValid: boolean;
  isFaceValid: boolean;
  validationMessage: string;
  deviceInfo: {
    userAgent: string;
    platform: string;
    camera: object;
  };
  ipAddress: string;
}
```

### Employee Attendance Summary
```typescript
interface AttendanceSummary {
  date: string;
  checkIn?: Date;
  checkOut?: Date;
  breakStart?: Date;
  breakEnd?: Date;
  overtimeStart?: Date;
  overtimeEnd?: Date;
  totalWorkHours: number;
  totalBreakHours: number;
  totalOvertimeHours: number;
  isLate: boolean;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY';
}
```

## Frontend Components

### Camera Capture Component
```typescript
interface CameraCaptureProps {
  onCapture: (imageData: string) => void;
  onClose?: () => void;
  title?: string;
  description?: string;
}

// Features:
// - Front/back camera switching
// - Real-time preview
// - Photo capture with validation
// - Image compression
// - Device info collection
```

### Attendance Dashboard
```typescript
// Features:
// - Current status display
// - Quick action buttons
// - Today's records
// - Location information
// - Real-time updates
// - Mobile responsive
```

## Security Features

### Location Security
- **GPS Spoofing Detection**: Compare with known patterns
- **Coordinate Validation**: Range and format checking
- **Speed Validation**: Prevent impossible location jumps
- **Address Verification**: Cross-reference with stored addresses

### Face Verification Security
- **Liveness Detection**: Basic anti-spoofing measures
- **Face Matching**: Store embeddings for comparison
- **Quality Thresholds**: Minimum quality requirements
- **Anti-Photo Reuse**: Timestamp and metadata validation

### Data Security
- **Encryption**: Photo and location data encryption
- **Access Control**: Role-based data access
- **Audit Trail**: Complete action logging
- **Data Retention**: Configurable retention policies

## Error Handling

### Common Error Scenarios
- **GPS Timeout**: Location services unavailable
- **Camera Denied**: Camera permissions not granted
- **Network Issues**: Failed API requests
- **Face Detection Fail**: Low quality or no face detected
- **Location Out of Range**: Outside office radius

### Error Response Format
```json
{
  "success": false,
  "error": "Error message",
  "details": {
    "location": {
      "isValid": false,
      "distance": 150,
      "requiredRadius": 100
    },
    "face": {
      "isValid": false,
      "errorMessage": "No face detected"
    }
  }
}
```

## Performance Optimizations

### Frontend Optimizations
- **Camera Caching**: Reuse camera stream
- **Image Compression**: Client-side compression
- **Location Caching**: Cache recent location data
- **Lazy Loading**: Load attendance data on demand

### Backend Optimizations
- **Database Indexing**: Optimize query performance
- **Image CDN**: Serve photos from CDN
- **Caching**: Cache frequently accessed data
- **Batch Processing**: Process multiple records efficiently

## Mobile Optimization

### Responsive Design
- **Touch Interface**: Large touch targets
- **Camera Integration**: Native camera APIs
- **GPS Integration**: Device location services
- **Offline Support**: Basic offline functionality

### Progressive Web App (PWA)
- **Installable**: Native app experience
- **Background Sync**: Sync when online
- **Push Notifications**: Attendance reminders
- **Service Worker**: Offline caching

## Configuration

### System Settings
```typescript
// Location settings
const GPS_SETTINGS = {
  DEFAULT_RADIUS: 100, // meters
  MAX_ACCURACY: 100, // meters
  TIMEOUT: 10000, // milliseconds
  UPDATE_INTERVAL: 300000, // 5 minutes
};

// Face detection settings
const FACE_SETTINGS = {
  MIN_CONFIDENCE: 0.6,
  MAX_FACES: 1,
  PHOTO_QUALITY: 0.9,
  MAX_FILE_SIZE: 2 * 1024 * 1024, // 2MB
};
```

### Branch Settings
```typescript
interface BranchSettings {
  id: string;
  name: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  radius: number;
  address: string;
  workdays: number[]; // [1,2,3,4,5] for Mon-Fri
  workHours: {
    start: string; // "09:00"
    end: string;   // "17:00"
  };
}
```

## Integration Points

### HR System Integration
- **Employee Profiles**: Link attendance to employee data
- **Payroll Integration**: Calculate hours for payroll
- **Leave Management**: Cross-reference with leave records
- **Reporting Integration: Export for compliance

### Third-party Services
- **Map Services**: Address geocoding
- **Push Notifications**: Attendance reminders
- **Email Services**: Daily summaries
- **Analytics**: Usage and performance metrics

## Best Practices

### User Experience
- **Clear Instructions**: Guide users through process
- **Visual Feedback**: Show validation results immediately
- **Error Recovery**: Provide clear error messages and solutions
- **Progress Indicators**: Show loading and processing states

### Data Quality
- **Input Validation**: Validate all input data
- **Duplicate Prevention**: Prevent duplicate check-ins
- **Data Consistency**: Maintain referential integrity
- **Audit Logging**: Log all changes for compliance

This attendance system provides a robust, secure, and user-friendly solution for modern workforce management with advanced features like GPS validation and face verification.