import { db } from './index';
import {
  branch,
  department,
  shift,
  systemSetting,
  type NewBranch,
  type NewDepartment,
  type NewShift,
  type NewSystemSetting
} from './schema/hris';
import { user } from './schema/auth';
import { employee } from './schema/hris';
import { nanoid } from 'nanoid';

async function seed() {
  console.log('🌱 Starting database seed...');

  try {
    // Create default branches
    const defaultBranches: NewBranch[] = [
      {
        id: nanoid(),
        name: 'Head Office',
        code: 'HO',
        address: 'Jakarta, Indonesia',
        latitude: '-6.2088',
        longitude: '106.8456',
        radius: 100,
        phone: '+6221123456',
        email: 'headoffice@company.com',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        name: 'Branch Office Surabaya',
        code: 'SBY',
        address: 'Surabaya, Indonesia',
        latitude: '-7.2575',
        longitude: '112.7521',
        radius: 100,
        phone: '+6231123456',
        email: 'surabaya@company.com',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    for (const branchData of defaultBranches) {
      await db.insert(branch).values(branchData).onConflictDoNothing();
    }
    console.log('✅ Default branches created');

    // Get the head office branch ID
    const headOffice = await db.query.branch.findFirst({
      where: (branch, { eq }) => eq(branch.code, 'HO')
    });

    // Create default departments
    const defaultDepartments: NewDepartment[] = [
      {
        id: nanoid(),
        name: 'Human Resources',
        code: 'HR',
        description: 'Human Resources Department',
        branchId: headOffice?.id || defaultBranches[0].id,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        name: 'Engineering',
        code: 'ENG',
        description: 'Engineering Department',
        branchId: headOffice?.id || defaultBranches[0].id,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        name: 'Sales',
        code: 'SLS',
        description: 'Sales Department',
        branchId: headOffice?.id || defaultBranches[0].id,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        name: 'Finance',
        code: 'FIN',
        description: 'Finance Department',
        branchId: headOffice?.id || defaultBranches[0].id,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    for (const deptData of defaultDepartments) {
      await db.insert(department).values(deptData).onConflictDoNothing();
    }
    console.log('✅ Default departments created');

    // Create default shifts
    const defaultShifts: NewShift[] = [
      {
        id: nanoid(),
        name: 'Regular Shift',
        code: 'REG',
        startTime: '09:00:00',
        endTime: '17:00:00',
        breakStartTime: '12:00:00',
        breakEndTime: '13:00:00',
        workdays: [1, 2, 3, 4, 5], // Monday to Friday
        toleranceMinutes: 15,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        name: 'Morning Shift',
        code: 'MOR',
        startTime: '07:00:00',
        endTime: '15:00:00',
        breakStartTime: '11:00:00',
        breakEndTime: '12:00:00',
        workdays: [1, 2, 3, 4, 5, 6], // Monday to Saturday
        toleranceMinutes: 10,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        name: 'Night Shift',
        code: 'NGT',
        startTime: '23:00:00',
        endTime: '07:00:00',
        breakStartTime: '03:00:00',
        breakEndTime: '04:00:00',
        workdays: [1, 2, 3, 4, 5], // Monday to Friday
        toleranceMinutes: 15,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    for (const shiftData of defaultShifts) {
      await db.insert(shift).values(shiftData).onConflictDoNothing();
    }
    console.log('✅ Default shifts created');

    // Create default system settings
    const defaultSettings: NewSystemSetting[] = [
      {
        id: nanoid(),
        key: 'COMPANY_NAME',
        value: 'PT. Digital Indonesia',
        description: 'Company name',
        category: 'GENERAL',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'DEFAULT_GPS_RADIUS',
        value: '100',
        description: 'Default GPS radius in meters for attendance validation',
        category: 'ATTENDANCE',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'FACE_RECOGNITION_THRESHOLD',
        value: '0.6',
        description: 'Face recognition confidence threshold (0-1)',
        category: 'ATTENDANCE',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'LATE_PENALTY_PER_MINUTE',
        value: '5000',
        description: 'Late penalty amount per minute in IDR',
        category: 'PAYROLL',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'OVERTIME_RATE_WEEKDAY',
        value: '1.5',
        description: 'Overtime rate multiplier for weekdays',
        category: 'PAYROLL',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'OVERTIME_RATE_WEEKEND',
        value: '2.0',
        description: 'Overtime rate multiplier for weekends',
        category: 'PAYROLL',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'ONESENDER_API_KEY',
        value: '',
        description: 'Onesender API key for WhatsApp OTP',
        category: 'INTEGRATION',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      },
      {
        id: nanoid(),
        key: 'ONESENDER_BASE_URL',
        value: 'https://api.onesender.dev',
        description: 'Onesender API base URL',
        category: 'INTEGRATION',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ];

    for (const settingData of defaultSettings) {
      await db.insert(systemSetting).values(settingData).onConflictDoNothing();
    }
    console.log('✅ Default system settings created');

    console.log('🎉 Database seed completed successfully!');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
}

// Run seed if this file is executed directly
if (require.main === module) {
  seed();
}

export { seed };