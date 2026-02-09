import React, { useState, useEffect, useMemo } from 'react';
import { AccountSet, AccountSetUserType, AccountSetCategory, AccountSetStatus, AccountProfile } from '../types';
import { addAccountSet, updateAccountSet } from '../services/dbService';

interface Props {
  editingData: AccountSet | null;
  accountProfiles: AccountProfile[];
  currentProfileId: string;
  onClose: () => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
}

const AccountSetForm: React.FC<Props> = ({ editingData, accountProfiles, currentProfileId, onClose, onNotify }) => {
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [userType, setUserType] = useState<AccountSetUserType>('household');
  const [accountCategory, setAccountCategory] = useState<AccountSetCategory>('expense');
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [status, setStatus] = useState<AccountSetStatus>('Active');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Derive unique types from existing profiles for the dropdown options
  const availableTypes = useMemo(() => {
    const standardTypes = ['monk', 'temple', 'personal', 'household', 'shop'];
    const profileTypes = accountProfiles.map(p => p.profileType).filter(Boolean);
    return Array.from(new Set([...standardTypes, ...profileTypes]));
  }, [accountProfiles]);

  useEffect(() => {
    if (editingData) {
      setUserType(editingData.userType);
      setAccountCategory(editingData.accountCategory);
      setName(editingData.name);
      setBudget(editingData.budget.toString());
      setStatus(editingData.status || 'Active');
      
      // If editing, try to find if this userType matches a profile, but don't force it if type is custom
      const matchingProfile = accountProfiles.find(p => p.profileType === editingData.userType);
      if (matchingProfile) {
          setSelectedProfileId(matchingProfile.id);
      } else {
          // It's a custom type or fallback
          setSelectedProfileId(''); 
      }
    } else {
      // NEW CREATION LOGIC based on user request
      // "Default to current logged in user"
      if (currentProfileId) {
          const currentProfile = accountProfiles.find(p => p.id === currentProfileId);
          if (currentProfile) {
              setSelectedProfileId(currentProfile.id);
              setUserType(currentProfile.profileType);
          }
      } else {
          // Fallback if no user logged in (shouldn't happen in main app flow but good for safety)
          if (accountProfiles.length > 0) {
              setSelectedProfileId(accountProfiles[0].id);
              setUserType(accountProfiles[0].profileType);
          } else {
              setUserType('household');
          }
      }
      
      setAccountCategory('expense');
      setName('');
      setBudget('');
      setStatus('Active');
    }
  }, [editingData, accountProfiles, currentProfileId]);

  const handleProfileChange = (profileId: string) => {
      setSelectedProfileId(profileId);
      const profile = accountProfiles.find(p => p.id === profileId);
      if (profile) {
          setUserType(profile.profileType);
      }
  };

  const handleUserTypeChange = (val: string) => {
      setUserType(val);
      // If user types something that doesn't match the selected profile's type, clear the profile selection
      // to indicate this is now a custom override.
      const currentProfile = accountProfiles.find(p => p.id === selectedProfileId);
      if (currentProfile && currentProfile.profileType !== val) {
          setSelectedProfileId(''); 
      }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!userType.trim()) {
        onNotify("กรุณาระบุประเภทบัญชี (Account Type)", "error");
        return;
    }
    setIsSubmitting(true);

    try {
      const data = {
        userType, // This can now be a custom string
        accountCategory,
        name,
        budget: parseFloat(budget) || 0,
        status, // Save status
        createdAt: editingData ? editingData.createdAt : Date.now()
      };

      if (editingData) {
        await updateAccountSet(editingData.id, data);
        onNotify("แก้ไขหมวดบัญชีเรียบร้อยแล้ว", "success");
      } else {
        await addAccountSet(data);
        onNotify("เพิ่มหมวดบัญชีใหม่เรียบร้อยแล้ว", "success");
      }
      onClose();
    } catch (error) {
      console.error("Error saving account set:", error);
      onNotify("บันทึกไม่สำเร็จ", "error");
      setIsSubmitting(false);
    }
  };

  // Glass/Clean Input Class
  const inputClass = "w-full px-4 py-3 border border-gray-200/60 rounded-xl focus:ring-4 focus:ring-secondary/20 focus:border-secondary bg-white/60 backdrop-blur-sm text-gray-900 shadow-sm transition-all";

  return (
    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white/70 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-pop-in border border-white/40">
        <div className="bg-gradient-to-r from-secondary/90 to-amber-600/90 p-5 flex justify-between items-center text-white shadow-md backdrop-blur-sm">
          <h2 className="text-xl font-bold flex items-center gap-2">
             <i className="fas fa-cog opacity-80"></i>
            {editingData ? 'Edit Account Set' : 'New Account Set'}
          </h2>
          <button onClick={onClose} className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
            <i className="fas fa-times text-lg"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          
          <div className="grid grid-cols-2 gap-4">
              {/* 1. Profile Selector (Helper to auto-fill type) */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">บัญชี (Profile)</label>
                <select
                    value={selectedProfileId}
                    onChange={(e) => handleProfileChange(e.target.value)}
                    className={inputClass}
                >
                    <option value="">-- Custom / None --</option>
                    {accountProfiles.map(p => (
                        <option key={p.id} value={p.id}>
                            {p.profileName}
                        </option>
                    ))}
                </select>
              </div>

              {/* 5. สถานะ */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">สถานะ (Status)</label>
                <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AccountSetStatus)}
                    className={`${inputClass} ${status === 'Active' ? 'text-green-700 font-bold' : 'text-gray-500'}`}
                >
                    <option value="Active">Active (เปิดใช้)</option>
                    <option value="nonActive">nonActive (ปิด)</option>
                </select>
              </div>
          </div>

          {/* New: Custom User Type Input */}
          <div>
             <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">ประเภทบัญชี (Account Type)</label>
             <div className="relative">
                <input 
                    list="userTypeOptions"
                    value={userType}
                    onChange={(e) => handleUserTypeChange(e.target.value)}
                    className={`${inputClass} font-bold text-secondary`}
                    placeholder="Select or Type new..."
                />
                <datalist id="userTypeOptions">
                    {availableTypes.map(t => (
                        <option key={t} value={t} />
                    ))}
                </datalist>
                <i className="fas fa-edit absolute right-4 top-3.5 text-gray-400 pointer-events-none"></i>
             </div>
             <p className="text-[10px] text-gray-500 mt-1 ml-1">
                * สามารถพิมพ์ประเภทใหม่ได้ (Can add custom type)
             </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
              {/* 2. หมวด (In/Ex/Asset) */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">หมวด (Category)</label>
                <select
                value={accountCategory}
                onChange={(e) => setAccountCategory(e.target.value as AccountSetCategory)}
                className={inputClass}
                >
                <option value="income">รายรับ (Income)</option>
                <option value="expense">รายจ่าย (Expense)</option>
                <option value="asset">ทรัพย์สิน (Asset)</option>
                </select>
              </div>

              {/* 4. งบประมาณ */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">งบประมาณ</label>
                <input
                type="number"
                min="0"
                step="0.01"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className={inputClass}
                placeholder="0.00"
                />
              </div>
          </div>

          {/* 3. ชื่อรายการ */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">ชื่อรายการ (Set Name)</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
              placeholder="Ex: ค่าอาหาร, ค่าซ่อมบำรุง"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-secondary to-amber-600 hover:to-amber-700 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all disabled:opacity-50 transform hover:-translate-y-0.5 mt-2"
          >
            {isSubmitting ? 'Saving...' : 'Save Account Set'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AccountSetForm;