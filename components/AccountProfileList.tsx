
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { AccountProfile, AccountProfileStatus, Transaction, AccountSet } from '../types';
import { addAccountProfile, deleteAccountProfile, updateAccountProfile } from '../services/dbService';
import Logo from './Logo';
// @ts-ignore
import QRCode from 'qrcode';
// @ts-ignore
import html2canvas from 'html2canvas';

interface Props {
  profiles: AccountProfile[];
  transactions?: Transaction[]; // Optional props for storage calculation
  accountSets?: AccountSet[];
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
}

// --- CONFIGURATION ---
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbx_PLACEHOLDER_PLEASE_CHANGE_ME/exec";

const AccountProfileList: React.FC<Props> = ({ profiles, transactions = [], accountSets = [], onNotify }) => {

  // Form State
  const [showForm, setShowForm] = useState(false);
  const [editingProfile, setEditingProfile] = useState<AccountProfile | null>(null);
  
  const [profileName, setProfileName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const [profileType, setProfileType] = useState('personal'); 
  const [address, setAddress] = useState('');
  const [status, setStatus] = useState<AccountProfileStatus>('Active');
  
  // View QR State
  const [viewQrProfile, setViewQrProfile] = useState<AccountProfile | null>(null);
  const [generatedQr, setGeneratedQr] = useState<string | null>(null); // Temp QR for view
  
  // VIP Card State
  const [vipCardProfile, setVipCardProfile] = useState<AccountProfile | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // Billing Statement State
  const [statementProfile, setStatementProfile] = useState<any | null>(null);
  const statementRef = useRef<HTMLDivElement>(null);
  
  const [isExporting, setIsExporting] = useState(false);

  // Storage Report State
  const [showStorageReport, setShowStorageReport] = useState(false);

  // Filter State
  const [filterStatus, setFilterStatus] = useState<'All' | 'Active' | 'nonActive'>('All');
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Derive unique types for datalist
  const availableTypes = useMemo(() => {
    const standardTypes = ['monk', 'temple', 'personal', 'household', 'shop'];
    const existing = profiles.map(p => p.profileType).filter(Boolean);
    return Array.from(new Set([...standardTypes, ...existing]));
  }, [profiles]);

  // Populate form when editingProfile changes
  useEffect(() => {
    if (editingProfile) {
        setProfileName(editingProfile.profileName);
        setOwnerName(editingProfile.ownerName);
        setSecurityCode(editingProfile.securityCode);
        setProfileType(editingProfile.profileType || 'personal');
        setAddress(editingProfile.address || '');
        setStatus(editingProfile.status || 'Active');
        setShowForm(true);
    }
  }, [editingProfile]);

  // Generate QR on view if missing
  useEffect(() => {
    const generateOnView = async () => {
        if (viewQrProfile) {
            if (viewQrProfile.qrCodeImage) {
                setGeneratedQr(viewQrProfile.qrCodeImage);
            } else {
                try {
                    const url = await QRCode.toDataURL(viewQrProfile.securityCode, {
                        width: 400,
                        margin: 2,
                        color: { dark: '#000000', light: '#ffffff' }
                    });
                    setGeneratedQr(url);
                } catch (e) {
                    console.error("QR Generation Error", e);
                    setGeneratedQr(null);
                }
            }
        } else {
            setGeneratedQr(null);
        }
    };
    generateOnView();
  }, [viewQrProfile]);

  const resetForm = () => {
    setProfileName('');
    setOwnerName('');
    setSecurityCode('');
    setProfileType('personal');
    setAddress('');
    setStatus('Active');
    setEditingProfile(null);
    setShowForm(false);
  };

  const handleAddNewClick = () => {
      resetForm();
      setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!profileName.trim() || !ownerName.trim() || !securityCode.trim() || !address.trim() || !profileType.trim()) {
       onNotify("กรุณากรอกข้อมูลให้ครบถ้วน", "error");
       return;
    }

    if (!/^\d+$/.test(securityCode)) {
        onNotify("Security Code ต้องเป็นตัวเลขเท่านั้น", "error");
        return;
    }

    const isDuplicate = profiles.some(p => 
        p.securityCode === securityCode && 
        p.id !== editingProfile?.id
    );

    if (isDuplicate) {
        onNotify("Security Code นี้ถูกใช้งานแล้ว (Duplicate Code)", "error");
        return;
    }

    setIsSubmitting(true);
    try {
       let qrCodeBase64 = '';
       try {
            qrCodeBase64 = await QRCode.toDataURL(securityCode, {
                width: 400,
                margin: 2,
                color: {
                    dark: '#000000',
                    light: '#ffffff'
                }
            });
       } catch (err) {
            console.error("Failed to generate QR", err);
            onNotify("ไม่สามารถสร้าง QR Code ได้", "error");
       }

       const profileData = {
           profileName,
           ownerName,
           securityCode,
           profileType,
           address,
           status,
           qrCodeImage: qrCodeBase64 
       };

       if (editingProfile) {
           await updateAccountProfile(editingProfile.id, profileData);
           onNotify("แก้ไข Profile สำเร็จ", "success");
       } else {
           await addAccountProfile(profileData);
           onNotify("สร้าง Profile สำเร็จ", "success");
       }
       resetForm();
    } catch (error) {
       console.error(error);
       onNotify("เกิดข้อผิดพลาดในการบันทึก Profile", "error");
    } finally {
       setIsSubmitting(false);
    }
  };

  const getTypeLabel = (type: string) => {
      switch(type) {
          case 'monk': return 'พระภิกษุ';
          case 'temple': return 'วัด/สำนักสงฆ์';
          case 'personal': return 'บุคคลทั่วไป';
          case 'shop': return 'ร้านค้าขนาดเล็ก';
          case 'household': return 'ครัวเรือน';
          default: return type;
      }
  };

  const getTypeIcon = (type: string) => {
      switch(type) {
          case 'monk': return 'fa-user-nurse'; 
          case 'temple': return 'fa-vihara'; 
          case 'personal': return 'fa-user';
          case 'shop': return 'fa-store';
          case 'household': return 'fa-home';
          default: return 'fa-id-badge';
      }
  };

  const handleDownloadQr = () => {
     if (!generatedQr || !viewQrProfile) return;
     const link = document.createElement('a');
     link.href = generatedQr;
     link.download = `QR_Login_${viewQrProfile.profileName}.png`;
     document.body.appendChild(link);
     link.click();
     document.body.removeChild(link);
     onNotify("ดาวน์โหลด QR Code เรียบร้อย", "success");
  };

  const handleShareQr = async () => {
    if (!generatedQr || !viewQrProfile) return;
    if (navigator.share) {
        try {
            const res = await fetch(generatedQr);
            const blob = await res.blob();
            const file = new File([blob], `qr-${viewQrProfile.securityCode}.png`, { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: 'Naibunchi Login QR',
                    text: `Login QR for ${viewQrProfile.profileName}`,
                    files: [file]
                });
                onNotify("Shared Successfully", "success");
            } else {
                 await navigator.share({
                    title: 'Naibunchi Login QR',
                    text: `Login QR for ${viewQrProfile.profileName}`,
                    url: generatedQr 
                });
            }
        } catch (error) {
            console.error("Share failed:", error);
            handleDownloadQr();
        }
    } else {
        handleDownloadQr();
    }
  };

  const handleExportToDrive = async (profile: AccountProfile) => {
    if (GOOGLE_SCRIPT_URL.includes("PLACEHOLDER")) {
        onNotify("กรุณาตั้งค่า URL ของ Google Script ก่อน", "error");
        return;
    }
    setIsExporting(true);
    onNotify("กำลังส่งประวัติไปยัง Google Drive...", "info");
    try {
        const profileTransactions = transactions.filter(t => t.userType === profile.profileType);
        const profileSets = accountSets.filter(s => s.userType === profile.profileType);
        const totalIncome = profileTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
        const totalExpense = profileTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);

        const payload = JSON.stringify({
            profile: profile,
            summary: {
                totalIncome,
                totalExpense,
                balance: totalIncome - totalExpense,
                transactionCount: profileTransactions.length,
                exportDate: new Date().toISOString()
            },
            accountStructure: profileSets.map(s => ({
                name: s.name,
                category: s.accountCategory,
                budget: s.budget
            })),
            history: profileTransactions.sort((a, b) => b.timestamp - a.timestamp).map(t => ({
                date: t.date,
                type: t.type,
                category: t.category,
                description: t.description,
                amount: t.amount
            }))
        });
        const response = await fetch(GOOGLE_SCRIPT_URL, { method: 'POST', body: payload });
        const data = await response.json();
        if (data.result === 'success') {
            onNotify(`ส่งออกประวัติเรียบร้อย: ${data.fileName}`, "success");
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        onNotify("ไม่สามารถบันทึกไปยัง Drive ได้", "error");
    } finally {
        setIsExporting(false);
    }
  };

  const handleExportImage = async (ref: React.RefObject<HTMLElement>, filename: string, share: boolean) => {
    if (!ref.current) return;
    setIsExporting(true);
    try {
        await new Promise(r => setTimeout(r, 500));
        const canvas = await html2canvas(ref.current, { scale: 2, backgroundColor: null, logging: false, useCORS: true, allowTaint: true });
        const imageBlob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!imageBlob) throw new Error("Canvas to Blob failed");
        if (share && navigator.share) {
            const file = new File([imageBlob], `${filename}.png`, { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ title: 'Naibunchi Export', text: `Exported: ${filename}`, files: [file] });
                onNotify("Shared Successfully!", "success");
            } else { throw new Error("Sharing not supported"); }
        } else {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(imageBlob);
            link.download = `${filename}.png`;
            link.click();
            onNotify("Downloaded Successfully!", "success");
        }
    } catch (err) {
        onNotify("Export failed", "error");
    } finally { setIsExporting(false); }
  };

  const { report: storageReport, grandTotalBytes, grandTotalCost } = useMemo(() => {
      const report = profiles.map(profile => {
          const profileSize = new Blob([JSON.stringify(profile)]).size;
          const profileTransactions = transactions.filter(t => t.userType === profile.profileType);
          const transactionsSize = new Blob([JSON.stringify(profileTransactions)]).size;
          const profileSets = accountSets.filter(s => s.userType === profile.profileType);
          const setsSize = new Blob([JSON.stringify(profileSets)]).size;
          const totalBytes = profileSize + transactionsSize + setsSize;
          const totalMB = totalBytes / (1024 * 1024);
          const costWithVat = (totalMB * 0.75) * 1.07;
          return { ...profile, stats: { transCount: profileTransactions.length, totalBytes, totalMB, cost: costWithVat } };
      });
      const grandTotalBytes = report.reduce((sum, p) => sum + p.stats.totalBytes, 0);
      const grandTotalCost = report.reduce((sum, p) => sum + p.stats.cost, 0);
      return { report, grandTotalBytes, grandTotalCost };
  }, [profiles, transactions, accountSets]);

  const filteredProfiles = profiles.filter(p => {
    const currentStatus = p.status || 'Active';
    if (filterStatus === 'All') return true;
    return currentStatus === filterStatus;
  });

  const inputClass = "w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-4 focus:ring-indigo-100 bg-white/60 backdrop-blur-sm transition-all outline-none font-bold text-slate-700";

  return (
    <div className="space-y-6 animate-fade-in pb-20">
      
      {/* PROFILE FORM MODAL (New/Edit) */}
      {showForm && (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4 overflow-y-auto">
             <div className="bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-pop-in border border-white/40">
                <div className="bg-gradient-to-r from-indigo-700 to-blue-800 p-6 flex justify-between items-center text-white shadow-md">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <i className={`fas ${editingProfile ? 'fa-user-edit' : 'fa-user-plus'} opacity-80`}></i>
                        {editingProfile ? 'แก้ไขโปรไฟล์' : 'เพิ่มโปรไฟล์ใหม่'}
                    </h2>
                    <button onClick={resetForm} className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
                        <i className="fas fa-times text-lg"></i>
                    </button>
                </div>
                
                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-1">ชื่อโปรไฟล์ (Profile Name)</label>
                            <input 
                                type="text" 
                                value={profileName} 
                                onChange={(e) => setProfileName(e.target.value)} 
                                className={inputClass}
                                placeholder="เช่น พระวินัย วัดสามัคคี"
                                required 
                            />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-1">ชื่อเจ้าของบัญชี (Owner Name)</label>
                            <input 
                                type="text" 
                                value={ownerName} 
                                onChange={(e) => setOwnerName(e.target.value)} 
                                className={inputClass}
                                placeholder="เช่น นายประหยัด มีชัย"
                                required 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-1">ประเภท (Type)</label>
                            <select 
                                value={profileType} 
                                onChange={(e) => setProfileType(e.target.value)} 
                                className={inputClass}
                                required
                            >
                                {availableTypes.map(t => (
                                    <option key={t} value={t}>{getTypeLabel(t)}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-1">Security Code (เลขบัตร/PIN)</label>
                            <input 
                                type="password" 
                                value={securityCode} 
                                onChange={(e) => setSecurityCode(e.target.value)} 
                                className={`${inputClass} tracking-widest`}
                                placeholder="ตัวเลขเท่านั้น"
                                required 
                            />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-1">ที่อยู่/สถานที่ (Address)</label>
                            <textarea 
                                value={address} 
                                onChange={(e) => setAddress(e.target.value)} 
                                className={`${inputClass} h-20 resize-none`}
                                placeholder="ระบุสถานที่อยู่ปัจจุบัน..."
                                required 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-black text-gray-400 uppercase tracking-widest mb-1.5 ml-1">สถานะ (Status)</label>
                            <select 
                                value={status} 
                                onChange={(e) => setStatus(e.target.value as AccountProfileStatus)} 
                                className={inputClass}
                            >
                                <option value="Active">เปิดใช้งาน (Active)</option>
                                <option value="nonActive">ปิดใช้งาน (Inactive)</option>
                            </select>
                        </div>
                    </div>

                    <button 
                        type="submit" 
                        disabled={isSubmitting}
                        className="w-full bg-gradient-to-r from-indigo-700 to-blue-800 hover:from-indigo-800 hover:to-blue-900 text-white font-black py-4 rounded-xl shadow-xl transition-all transform active:scale-95 disabled:opacity-50 uppercase tracking-widest text-sm mt-2"
                    >
                        {isSubmitting ? <i className="fas fa-circle-notch fa-spin mr-2"></i> : <i className="fas fa-save mr-2"></i>}
                        บันทึกข้อมูลโปรไฟล์
                    </button>
                </form>
             </div>
        </div>
      )}

      {/* STORAGE REPORT MODAL */}
      {showStorageReport && (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
             <div className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden animate-pop-in border border-white/40">
                <div className="bg-gradient-to-r from-gray-800 to-gray-700 p-5 flex justify-between items-center text-white shadow-md shrink-0">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <i className="fas fa-server text-emerald-400"></i>
                        ปริมาณข้อมูลและค่าบริการ (Data Usage)
                    </h2>
                    <button onClick={() => setShowStorageReport(false)} className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
                        <i className="fas fa-times text-lg"></i>
                    </button>
                </div>
                
                <div className="flex-1 overflow-auto p-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                         <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                             <p className="text-xs text-gray-500 uppercase font-bold">บัญชีทั้งหมด</p>
                             <p className="text-2xl font-bold text-indigo-600">{profiles.length}</p>
                         </div>
                         <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                             <p className="text-xs text-gray-500 uppercase font-bold">ข้อมูลสะสม</p>
                             <p className="text-2xl font-bold text-emerald-600">{(grandTotalBytes / (1024*1024)).toFixed(2)} MB</p>
                         </div>
                         <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
                             <p className="text-xs text-gray-500 uppercase font-bold">ประมาณการค่าบริการ</p>
                             <p className="text-2xl font-bold text-orange-600">฿{grandTotalCost.toFixed(2)}</p>
                         </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
                        <table className="min-w-full divide-y divide-gray-200 bg-white text-sm">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-4 py-3 text-left font-bold text-gray-600">Profile</th>
                                    <th className="px-4 py-3 text-center font-bold text-gray-600">Items</th>
                                    <th className="px-4 py-3 text-right font-bold text-gray-600">Size (MB)</th>
                                    <th className="px-4 py-3 text-right font-bold text-gray-600">Cost</th>
                                    <th className="px-4 py-3 text-center font-bold text-gray-600">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {storageReport.map((p) => (
                                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-4 py-3">
                                            <div className="font-bold text-slate-800">{p.profileName}</div>
                                            <div className="text-[10px] text-slate-400">{p.ownerName}</div>
                                        </td>
                                        <td className="px-4 py-3 text-center font-mono">{p.stats.transCount}</td>
                                        <td className="px-4 py-3 text-right font-mono">{p.stats.totalMB.toFixed(4)}</td>
                                        <td className="px-4 py-3 text-right font-bold text-orange-600">฿{p.stats.cost.toFixed(4)}</td>
                                        <td className="px-4 py-3 text-center">
                                            <button onClick={() => setStatementProfile(p)} className="text-indigo-600 hover:text-indigo-800"><i className="fas fa-file-invoice-dollar text-lg"></i></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
             </div>
        </div>
      )}

      {/* BILLING STATEMENT MODAL */}
      {statementProfile && (
        <div className="fixed inset-0 bg-gray-900/90 backdrop-blur-sm z-[80] flex items-center justify-center p-4 overflow-y-auto">
             <div className="flex flex-col items-center">
                <div ref={statementRef} className="bg-white text-gray-900 w-[350px] sm:w-[400px] p-8 rounded-sm shadow-2xl relative">
                     <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
                         <Logo size={200} />
                     </div>
                     <div className="text-center border-b-2 border-slate-800 pb-4 mb-6">
                         <div className="flex justify-center mb-2"><Logo size={50} /></div>
                         <h2 className="text-2xl font-black tracking-tighter mb-1">NAIBUNCHI</h2>
                         <p className="text-[10px] text-gray-500 uppercase tracking-widest font-black">Digital Ledger Ecosystem</p>
                         <h3 className="text-lg font-bold mt-4 uppercase border-2 border-black inline-block px-4 py-1">Invoice Statement</h3>
                     </div>
                     <div className="flex justify-between text-xs mb-6">
                         <div>
                             <p className="font-bold text-gray-500">BILL TO:</p>
                             <p className="font-black text-indigo-700">{statementProfile.profileName}</p>
                             <p>{statementProfile.ownerName}</p>
                         </div>
                         <div className="text-right">
                             <p className="font-bold text-gray-500">DATE:</p>
                             <p>{new Date().toLocaleDateString('th-TH')}</p>
                         </div>
                     </div>
                     <table className="w-full text-xs mb-6">
                         <thead className="border-b border-slate-300"><tr className="font-black"><td>Description</td><td className="text-right">Details</td><td className="text-right">THB</td></tr></thead>
                         <tbody className="font-mono">
                             <tr className="border-b border-slate-100"><td>Cloud Storage</td><td className="text-right">{statementProfile.stats.totalMB.toFixed(2)} MB</td><td className="text-right">{statementProfile.stats.cost.toFixed(4)}</td></tr>
                         </tbody>
                         <tfoot><tr className="font-black text-lg"><td colSpan={2} className="pt-4">Total Due</td><td className="pt-4 text-right">฿{Math.max(statementProfile.stats.cost, 0.01).toFixed(2)}</td></tr></tfoot>
                     </table>
                     <div className="border-t border-slate-200 pt-4 text-[9px] text-center italic text-slate-400">Powered by NAIBUNCHI Smart Accounting</div>
                </div>
                <div className="flex gap-4 mt-6 w-full max-w-sm px-4">
                     <button onClick={() => setStatementProfile(null)} className="flex-1 bg-white py-2 rounded-lg font-bold">Close</button>
                     <button onClick={() => handleExportImage(statementRef, `Bill_${statementProfile.profileName}`, true)} className="flex-1 bg-indigo-600 text-white py-2 rounded-lg font-bold">Share</button>
                </div>
             </div>
        </div>
      )}

      {/* VIP CARD MODAL */}
      {vipCardProfile && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[60] flex flex-col items-center justify-center p-4 overflow-y-auto">
            <button onClick={() => setVipCardProfile(null)} className="absolute top-4 right-4 text-white/60 bg-white/10 p-2 rounded-full w-10 h-10 flex items-center justify-center">
                <i className="fas fa-times text-xl"></i>
            </button>
            <div className="perspective-1000">
                <div ref={cardRef} className="w-[340px] h-[540px] sm:w-[380px] sm:h-[580px] relative rounded-[2.5rem] overflow-hidden shadow-[0_30px_60px_-12px_rgba(0,0,0,0.8)] flex flex-col items-center text-center p-8 border border-white/20">
                    <img src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop" className="absolute inset-0 w-full h-full object-cover" crossOrigin="anonymous" />
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]"></div>
                    <div className="w-full flex justify-between items-center mb-8 relative z-10">
                        <Logo size={40} />
                        <div className="bg-gradient-to-r from-amber-300 via-yellow-500 to-amber-600 text-[10px] font-black px-4 py-1.5 text-slate-900 rounded-full shadow-xl tracking-widest uppercase border border-amber-200">VIP MEMBER</div>
                    </div>
                    <div className="relative z-10 mb-6">
                        <div className="w-32 h-32 rounded-full bg-gradient-to-br from-indigo-500 via-purple-500 to-emerald-500 p-[4px] shadow-[0_0_40px_rgba(99,102,241,0.6)]">
                             <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center border-4 border-slate-800 relative overflow-hidden backdrop-blur-md">
                                 <i className={`fas ${getTypeIcon(vipCardProfile.profileType)} text-5xl text-white/90`}></i>
                             </div>
                        </div>
                    </div>
                    <div className="relative z-10 mb-8 w-full">
                        <h2 className="text-3xl font-black text-white mb-2 drop-shadow-lg tracking-tight">{vipCardProfile.profileName}</h2>
                        <p className="text-emerald-400 font-black text-[10px] tracking-[0.3em] uppercase">{getTypeLabel(vipCardProfile.profileType)}</p>
                    </div>
                    <div className="relative z-10 bg-white p-3 rounded-2xl shadow-2xl mb-8 transform hover:scale-105 transition-transform">
                        {vipCardProfile.qrCodeImage ? <img src={vipCardProfile.qrCodeImage} className="w-28 h-28 object-contain" /> : <div className="w-28 h-28 bg-slate-100" />}
                    </div>
                    <div className="mt-auto w-full relative z-10 flex justify-between items-end border-t border-white/20 pt-5">
                        <div className="text-left"><p className="text-[8px] text-slate-400 uppercase font-black tracking-widest mb-1">Holder Name</p><p className="text-xs text-white font-black">{vipCardProfile.ownerName}</p></div>
                        <div className="text-right"><p className="text-[8px] text-slate-400 uppercase font-black tracking-widest mb-1">Verify Key</p><p className="text-xs font-mono text-indigo-400 font-black">***{vipCardProfile.securityCode.slice(-4)}</p></div>
                    </div>
                </div>
            </div>
            <div className="mt-10 flex gap-4 w-full max-w-sm">
                <button onClick={() => handleExportImage(cardRef, `VIP_${vipCardProfile.profileName}`, true)} disabled={isExporting} className="flex-1 bg-emerald-600 text-white font-black py-4 px-6 rounded-2xl shadow-xl flex items-center justify-center gap-2">Share Card</button>
                 <button onClick={() => handleExportImage(cardRef, `VIP_${vipCardProfile.profileName}`, false)} disabled={isExporting} className="flex-1 bg-slate-800 text-white font-black py-4 px-6 rounded-2xl shadow-xl flex items-center justify-center gap-2 border border-white/10">Save</button>
            </div>
        </div>
      )}

      {/* QR Preview Modal */}
      {viewQrProfile && (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-sm text-center animate-pop-in relative">
                <button onClick={() => setViewQrProfile(null)} className="absolute top-4 right-4 text-slate-400 hover:text-rose-500 transition-colors"><i className="fas fa-times-circle text-2xl"></i></button>
                <div className="flex justify-center mb-4"><Logo size={48} /></div>
                <h3 className="text-xl font-black text-slate-800 mb-1">{viewQrProfile.profileName}</h3>
                <p className="text-xs font-bold text-slate-400 mb-6 uppercase tracking-widest">{getTypeLabel(viewQrProfile.profileType)}</p>
                <div className="bg-white p-5 rounded-2xl border-2 border-dashed border-slate-200 mb-6 inline-block shadow-inner">
                    {generatedQr ? <img src={generatedQr} className="w-44 h-44 mx-auto" /> : <i className="fas fa-circle-notch fa-spin text-2xl text-indigo-500"></i>}
                </div>
                <div className="flex flex-col gap-3">
                    <button onClick={handleShareQr} className="w-full bg-indigo-700 text-white font-black py-4 rounded-xl shadow-lg">Share QR</button>
                    <button onClick={handleDownloadQr} className="w-full bg-slate-100 text-slate-700 font-black py-4 rounded-xl">Download</button>
                </div>
            </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
         <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
            <i className="fas fa-users-cog text-indigo-600"></i>
            จัดการข้อมูลโปรไฟล์ (Profiles)
         </h2>
         <div className="flex items-center gap-3">
             <button onClick={() => setShowStorageReport(true)} className="bg-slate-800 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-black uppercase tracking-widest"><i className="fas fa-chart-bar mr-2"></i> Report</button>
             <button onClick={handleAddNewClick} className="bg-indigo-700 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-black uppercase tracking-widest"><i className="fas fa-plus mr-2"></i> New Profile</button>
         </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
         {filteredProfiles.map(profile => (
            <div key={profile.id} className={`bg-white/50 backdrop-blur-sm p-5 rounded-2xl border border-white/60 shadow-sm flex flex-col md:flex-row md:items-start justify-between gap-4 transition-all hover:shadow-md ${profile.status === 'nonActive' ? 'opacity-60 grayscale bg-slate-100' : ''}`}>
                <div className="flex items-start gap-4 flex-1">
                    <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center shadow-inner border border-indigo-100 shrink-0">
                        <i className={`fas ${getTypeIcon(profile.profileType)} text-2xl text-indigo-600`}></i>
                    </div>
                    <div className="space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-black text-slate-800 text-lg uppercase tracking-tight">{profile.profileName}</h4>
                            <span className="text-[9px] bg-indigo-600 text-white px-2 py-0.5 rounded-full font-black uppercase tracking-widest">{profile.profileType}</span>
                        </div>
                        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">{profile.ownerName}</p>
                        <div className="text-[11px] text-slate-400 mt-2 bg-white/40 p-2.5 rounded-xl border border-white/40 leading-relaxed italic"><i className="fas fa-map-marker-alt text-rose-400 mr-2"></i>{profile.address}</div>
                    </div>
                </div>
                <div className="flex gap-2 justify-end items-center mt-3 md:mt-0 md:self-center">
                    <button onClick={() => handleExportToDrive(profile)} className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md"><i className="fab fa-google-drive mr-1"></i> Drive</button>
                    <button onClick={() => setVipCardProfile(profile)} className="bg-amber-500 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md"><i className="fas fa-id-card-alt mr-1"></i> Card</button>
                    <button onClick={() => setViewQrProfile(profile)} className="bg-slate-700 text-white px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-md"><i className="fas fa-qrcode mr-1"></i> QR</button>
                    <button onClick={() => setEditingProfile(profile)} className="bg-white text-indigo-600 border border-indigo-100 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest"><i className="fas fa-edit mr-1"></i> Edit</button>
                </div>
            </div>
         ))}
      </div>
    </div>
  );
};

export default AccountProfileList;
