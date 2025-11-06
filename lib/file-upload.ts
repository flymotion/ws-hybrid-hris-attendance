import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

export interface UploadOptions {
  maxSize?: number; // in bytes
  allowedTypes?: string[];
  uploadDir?: string;
  generateUniqueName?: boolean;
}

export interface UploadResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  error?: string;
  size?: number;
  mimeType?: string;
}

/**
 * File upload utility for attendance photos and documents
 */
export class FileUploadService {
  private defaultOptions: UploadOptions = {
    maxSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
    uploadDir: './uploads',
    generateUniqueName: true
  };

  constructor(private options: Partial<UploadOptions> = {}) {
    this.options = { ...this.defaultOptions, ...options };
  }

  /**
   * Upload a single file
   */
  async uploadFile(file: File, customOptions?: Partial<UploadOptions>): Promise<UploadResult> {
    const options = { ...this.options, ...customOptions };

    try {
      // Validate file
      const validation = this.validateFile(file, options);
      if (!validation.isValid) {
        return {
          success: false,
          error: validation.error
        };
      }

      // Ensure upload directory exists
      await this.ensureDirectoryExists(options.uploadDir!);

      // Generate filename
      const fileName = this.generateFileName(file, options.generateUniqueName!);
      const filePath = join(options.uploadDir!, fileName);

      // Save file
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(filePath, buffer);

      return {
        success: true,
        filePath: filePath,
        fileName: fileName,
        size: file.size,
        mimeType: file.type
      };
    } catch (error) {
      console.error('File upload failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed'
      };
    }
  }

  /**
   * Upload multiple files
   */
  async uploadFiles(files: File[], customOptions?: Partial<UploadOptions>): Promise<UploadResult[]> {
    const results: UploadResult[] = [];

    for (const file of files) {
      const result = await this.uploadFile(file, customOptions);
      results.push(result);
    }

    return results;
  }

  /**
   * Validate file before upload
   */
  private validateFile(file: File, options: UploadOptions): { isValid: boolean; error?: string } {
    // Check file size
    if (options.maxSize && file.size > options.maxSize) {
      return {
        isValid: false,
        error: `File size exceeds maximum limit of ${this.formatBytes(options.maxSize)}`
      };
    }

    // Check file type
    if (options.allowedTypes && !options.allowedTypes.includes(file.type)) {
      return {
        isValid: false,
        error: `File type ${file.type} is not allowed. Allowed types: ${options.allowedTypes.join(', ')}`
      };
    }

    return { isValid: true };
  }

  /**
   * Generate unique filename
   */
  private generateFileName(file: File, generateUnique: boolean): string {
    const extension = file.name.split('.').pop() || '';

    if (generateUnique) {
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2);
      return `${timestamp}_${random}.${extension}`;
    }

    return file.name;
  }

  /**
   * Ensure upload directory exists
   */
  private async ensureDirectoryExists(dir: string): Promise<void> {
    if (!existsSync(dir)) {
      await mkdir(dir, { recursive: true });
    }
  }

  /**
   * Format bytes to human readable format
   */
  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Get file path for URL serving
   */
  getPublicUrl(filePath: string): string {
    // Convert file system path to URL path
    return filePath.replace(/^\.\/uploads\//, '/uploads/');
  }

  /**
   * Delete file
   */
  async deleteFile(filePath: string): Promise<boolean> {
    try {
      const fs = await import('fs/promises');
      await fs.unlink(filePath);
      return true;
    } catch (error) {
      console.error('Failed to delete file:', error);
      return false;
    }
  }
}

// Specialized services for different file types
export class PhotoUploadService extends FileUploadService {
  constructor() {
    super({
      maxSize: 2 * 1024 * 1024, // 2MB for photos
      allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
      uploadDir: './uploads/photos',
      generateUniqueName: true
    });
  }

  /**
   * Upload and compress photo
   */
  async uploadPhoto(file: File, maxWidth: number = 800, quality: number = 0.8): Promise<UploadResult> {
    try {
      // First validate the original file
      const validation = this.validateFile(file, this.options);
      if (!validation.isValid) {
        return {
          success: false,
          error: validation.error
        };
      }

      // Compress the image
      const compressedBlob = await this.compressImage(file, maxWidth, quality);
      const compressedFile = new File([compressedBlob], file.name, {
        type: file.type,
        lastModified: Date.now()
      });

      // Upload the compressed file
      return await this.uploadFile(compressedFile);
    } catch (error) {
      console.error('Photo upload failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Photo upload failed'
      };
    }
  }

  /**
   * Compress image
   */
  private async compressImage(file: File, maxWidth: number, quality: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        try {
          // Calculate new dimensions
          let { width, height } = img;

          if (width > maxWidth) {
            const ratio = maxWidth / width;
            width *= ratio;
            height *= ratio;
          }

          canvas.width = width;
          canvas.height = height;

          // Draw and compress image
          ctx?.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error('Failed to compress image'));
            }
          }, file.type, quality);
        } catch (error) {
          reject(error);
        }
      };

      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });
  }
}

export class DocumentUploadService extends FileUploadService {
  constructor() {
    super({
      maxSize: 10 * 1024 * 1024, // 10MB for documents
      allowedTypes: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/jpeg',
        'image/png'
      ],
      uploadDir: './uploads/documents',
      generateUniqueName: true
    });
  }
}

// Export instances
export const fileUploadService = new FileUploadService();
export const photoUploadService = new PhotoUploadService();
export const documentUploadService = new DocumentUploadService();

/**
 * Utility function to handle file upload from form data
 */
export async function handleFormUpload(
  formData: FormData,
  fieldName: string,
  uploadService: FileUploadService = photoUploadService
): Promise<UploadResult> {
  const file = formData.get(fieldName) as File;

  if (!file || !(file instanceof File)) {
    return {
      success: false,
      error: 'No file provided or invalid file format'
    };
  }

  return await uploadService.uploadFile(file);
}

/**
 * Handle multiple file uploads from form data
 */
export async function handleMultipleFormUploads(
  formData: FormData,
  fieldName: string,
  uploadService: FileUploadService = photoUploadService
): Promise<UploadResult[]> {
  const files = formData.getAll(fieldName) as File[];

  if (!files || files.length === 0) {
    return [{
      success: false,
      error: 'No files provided'
    }];
  }

  // Filter out non-file entries
  const validFiles = files.filter(file => file instanceof File);

  if (validFiles.length === 0) {
    return [{
      success: false,
      error: 'No valid files provided'
    }];
  }

  return await uploadService.uploadFiles(validFiles);
}

/**
 * Server-side file upload handler for Next.js API routes
 */
export async function handleApiUpload(
  request: Request,
  uploadService: FileUploadService = photoUploadService
): Promise<UploadResult> {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return {
        success: false,
        error: 'No file provided'
      };
    }

    return await uploadService.uploadFile(file);
  } catch (error) {
    console.error('API file upload failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed'
    };
  }
}