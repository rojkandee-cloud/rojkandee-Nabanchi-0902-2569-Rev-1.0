
export type TransactionType = 'income' | 'expense';

// Changed to string to allow custom types
export type AccountType = string; 

export type TransactionStatus = 'Active' | 'nonActive';

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: string; // Will store the Account Set Name
  date: string; // ISO Date string YYYY-MM-DD
  timestamp: number; // For sorting
  
  // New Fields
  userType: string; // Selected from Account Sets
  documentImage?: string | null; // Base64 string
  actionImage?: string | null;   // Base64 string
  
  // Data Status
  status?: TransactionStatus; 
  isDeleted?: boolean; // Added for Soft Delete strategy
}

// New Types for Account Set
export type AccountSetCategory = 'income' | 'expense' | 'asset';
// Changed to string to allow custom types
export type AccountSetUserType = string;
export type AccountSetStatus = 'Active' | 'nonActive';

export interface AccountSet {
  id: string;
  userType: AccountSetUserType;     // 2. ประเภทบุคคล
  accountCategory: AccountSetCategory; // 3. ประเภทบัญชี
  name: string;                     // 4. ชื่อหมวดบัญชี
  budget: number;                   // 5. งบประมาณ
  createdAt: number;                // Timestamp for sorting/sequence
  status?: AccountSetStatus;        // 6. สถานะ (Active/nonActive)
}

// New Account Profile
export type AccountProfileStatus = 'Active' | 'nonActive';

export interface AccountProfile {
  id: string;             // 1. Profile ID (4 chars)
  profileName: string;    // 2. ชื่อ Profile
  ownerName: string;      // 3. ชื่อเจ้าของ Profile
  securityCode: string;   // 4. Security Code (Unique numeric)
  profileType: string;    // 5. ประเภทโปรไฟล์ (monk, temple, personal, shop)
  address: string;        // 6. สถานที่อยู่ปัจจุบัน
  createdAt: number;
  status?: AccountProfileStatus; // 7. สถานะ Profile
  qrCodeImage?: string;   // 8. Base64 QR Code Image
}

export interface CategoryOption {
  value: string;
  label: string;
  type: TransactionType;
}

// Keeping this for fallback or initial rendering if needed
export const CATEGORIES: Record<string, CategoryOption[]> = {
  household: [
    { value: 'salary', label: 'Salary (เงินเดือน)', type: 'income' },
    { value: 'bonus', label: 'Bonus (โบนัส)', type: 'income' },
    { value: 'food', label: 'Food (อาหาร)', type: 'expense' },
    { value: 'transport', label: 'Transport (เดินทาง)', type: 'expense' },
    { value: 'utilities', label: 'Utilities (น้ำ/ไฟ/เน็ต)', type: 'expense' },
    { value: 'shopping', label: 'Shopping (ซื้อของ)', type: 'expense' },
    { value: 'medical', label: 'Medical (รักษาพยาบาล)', type: 'expense' },
    { value: 'other', label: 'Other (อื่นๆ)', type: 'expense' },
  ],
  personal: [
    { value: 'salary', label: 'Salary (เงินเดือน)', type: 'income' },
    { value: 'business', label: 'Side Business (รายได้เสริม)', type: 'income' },
    { value: 'food', label: 'Food (อาหาร)', type: 'expense' },
    { value: 'travel', label: 'Travel (ท่องเที่ยว)', type: 'expense' },
    { value: 'shopping', label: 'Shopping (ช้อปปิ้ง)', type: 'expense' },
    { value: 'transport', label: 'Transport (เดินทาง)', type: 'expense' },
    { value: 'subscription', label: 'Subscription (ค่าสมาชิก)', type: 'expense' },
    { value: 'other', label: 'Other (อื่นๆ)', type: 'expense' },
  ],
  shop: [
    { value: 'sales', label: 'Product Sales (ขายสินค้า)', type: 'income' },
    { value: 'service', label: 'Service Income (ค่าบริการ)', type: 'income' },
    { value: 'inventory', label: 'Inventory (ซื้อของเข้าร้าน)', type: 'expense' },
    { value: 'rent', label: 'Rent (ค่าเช่าที่)', type: 'expense' },
    { value: 'wages', label: 'Wages (ค่าจ้างลูกน้อง)', type: 'expense' },
    { value: 'utilities', label: 'Shop Utilities (น้ำ/ไฟร้าน)', type: 'expense' },
    { value: 'marketing', label: 'Marketing (การตลาด)', type: 'expense' },
  ],
  monk: [
    { value: 'kijanimon', label: 'Kijanimon/Invitations (กิจนิมนต์)', type: 'income' },
    { value: 'dana', label: 'Dana/Donations (เงินบริจาค/ปัจจัย)', type: 'income' },
    { value: 'allowance', label: 'Monthly Allowance (นิตยภัต)', type: 'income' },
    { value: 'requisites', label: 'Requisites (บริขาร/ของใช้)', type: 'expense' },
    { value: 'transport', label: 'Transport (ค่าพาหนะ)', type: 'expense' },
    { value: 'merit', label: 'Merit Making (ทำบุญต่อ)', type: 'expense' },
    { value: 'education', label: 'Education (การศึกษา)', type: 'expense' },
  ],
  temple: [ 
    { value: 'donation_general', label: 'General Donation (บริจาคทั่วไป)', type: 'income' },
    { value: 'event_income', label: 'Event Income (รายรับงานบุญ)', type: 'income' },
    { value: 'maintenance', label: 'Maintenance (บูรณปฏิสังขรณ์)', type: 'expense' },
    { value: 'utility_temple', label: 'Utilities (ค่าน้ำไฟวัด)', type: 'expense' },
  ]
};