import axios from 'axios';

export interface OnesenderConfig {
  apiKey: string;
  baseUrl: string;
}

export interface OTPMessage {
  to: string;
  message: string;
  templateName?: string;
  variables?: Record<string, string>;
}

export class OnesenderService {
  private config: OnesenderConfig;

  constructor(config?: Partial<OnesenderConfig>) {
    this.config = {
      apiKey: config?.apiKey || process.env.ONESENDER_API_KEY || '',
      baseUrl: config?.baseUrl || process.env.ONESENDER_BASE_URL || 'https://api.onesender.dev'
    };
  }

  /**
   * Send OTP via WhatsApp
   */
  async sendOTP(phoneNumber: string, otp: string): Promise<boolean> {
    try {
      const formattedPhone = this.formatPhoneNumber(phoneNumber);

      const message: OTPMessage = {
        to: formattedPhone,
        message: `Your OTP code is: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`,
        templateName: 'otp_verification',
        variables: {
          otp: otp,
          company: process.env.COMPANY_NAME || 'HRIS System'
        }
      };

      const response = await axios.post(
        `${this.config.baseUrl}/send-message`,
        {
          recipient: formattedPhone,
          type: 'template',
          template_name: message.templateName,
          template_variables: message.variables
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      return response.status === 200 && response.data.success;
    } catch (error) {
      console.error('Failed to send OTP via Onesender:', error);

      // Fallback to regular message if template fails
      try {
        const formattedPhone = this.formatPhoneNumber(phoneNumber);
        const response = await axios.post(
          `${this.config.baseUrl}/send-message`,
          {
            recipient: formattedPhone,
            type: 'text',
            message: `Your OTP code is: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`
          },
          {
            headers: {
              'Authorization': `Bearer ${this.config.apiKey}`,
              'Content-Type': 'application/json'
            },
            timeout: 10000
          }
        );

        return response.status === 200 && response.data.success;
      } catch (fallbackError) {
        console.error('Failed to send OTP message:', fallbackError);
        return false;
      }
    }
  }

  /**
   * Send general notification
   */
  async sendNotification(phoneNumber: string, message: string): Promise<boolean> {
    try {
      const formattedPhone = this.formatPhoneNumber(phoneNumber);

      const response = await axios.post(
        `${this.config.baseUrl}/send-message`,
        {
          recipient: formattedPhone,
          type: 'text',
          message: message
        },
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`,
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      return response.status === 200 && response.data.success;
    } catch (error) {
      console.error('Failed to send notification via Onesender:', error);
      return false;
    }
  }

  /**
   * Format phone number to international format
   */
  private formatPhoneNumber(phoneNumber: string): string {
    // Remove all non-digit characters
    let cleaned = phoneNumber.replace(/\D/g, '');

    // If starts with 0, replace with +62 (Indonesia)
    if (cleaned.startsWith('0')) {
      cleaned = `62${cleaned.substring(1)}`;
    }

    // If doesn't start with +, add it
    if (!cleaned.startsWith('+')) {
      cleaned = `+${cleaned}`;
    }

    return cleaned;
  }

  /**
   * Test connection to Onesender API
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await axios.get(
        `${this.config.baseUrl}/user/profile`,
        {
          headers: {
            'Authorization': `Bearer ${this.config.apiKey}`
          },
          timeout: 5000
        }
      );

      return response.status === 200;
    } catch (error) {
      console.error('Onesender API connection test failed:', error);
      return false;
    }
  }

  /**
   * Generate OTP code
   */
  static generateOTP(length: number = 6): string {
    const digits = '0123456789';
    let otp = '';
    for (let i = 0; i < length; i++) {
      otp += digits[Math.floor(Math.random() * digits.length)];
    }
    return otp;
  }
}

// Export singleton instance
export const onesenderService = new OnesenderService();