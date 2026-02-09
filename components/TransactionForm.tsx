
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Transaction, TransactionType, AccountSet, AccountSetUserType, TransactionStatus } from '../types';
import { addTransaction, updateTransaction } from '../services/dbService';

interface Props {
  accountSets: AccountSet[];
  editingTransaction: Transaction | null;
  currentUserType: string; // New Prop to enforce consistency
  onClose: () => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
}

const TransactionForm: React.FC<Props> = ({ accountSets, editingTransaction, currentUserType, onClose, onNotify }) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [category, setCategory] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState<string>(''); // New Time State
  const [status, setStatus] = useState<TransactionStatus>('Active'); // New Status State
  
  // Images
  const [documentImage, setDocumentImage] = useState<string | null | undefined>(undefined);
  const [actionImage, setActionImage] = useState<string | null | undefined>(undefined);
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Camera State
  const [showCamera, setShowCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Helper to process images: Resize to 4:3 ratio (800x600) and compress
  const processImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject('No canvas context');

          // Target dimensions (Medium quality, 4:3)
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 600;
          canvas.width = MAX_WIDTH;
          canvas.height = MAX_HEIGHT;

          // Calculate scaling to fill the 4:3 area (cover)
          let sourceX = 0;
          let sourceY = 0;
          let sourceWidth = img.width;
          let sourceHeight = img.height;

          const targetRatio = MAX_WIDTH / MAX_HEIGHT;
          const sourceRatio = img.width / img.height;

          if (sourceRatio > targetRatio) {
             // Source is wider than target
             sourceWidth = img.height * targetRatio;
             sourceX = (img.width - sourceWidth) / 2;
          } else {
             // Source is taller than target
             sourceHeight = img.width / targetRatio;
             sourceY = (img.height - sourceHeight) / 2;
          }

          // Draw image to canvas
          ctx.fillStyle = "#FFFFFF"; // Background color
          ctx.fillRect(0, 0, MAX_WIDTH, MAX_HEIGHT);
          ctx.drawImage(img, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, MAX_WIDTH, MAX_HEIGHT);

          // Compress to JPEG 0.6 quality
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        };
        img.src = readerEvent.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>, setImage: (s: string) => void) => {
    if (e.target.files && e.target.files[0]) {
      try {
        const base64 = await processImage(e.target.files[0]);
        setImage(base64);
      } catch (err) {
        console.error("Image processing failed", err);
        onNotify("ไม่สามารถประมวลผลรูปภาพได้", "error");
      }
    }
  };

  // --- Camera Logic ---
  const startCamera = async () => {
    setShowCamera(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error("Camera Error:", err);
      onNotify("ไม่สามารถเปิดกล้องได้ (Camera Access Denied)", "error");
      setShowCamera(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Target dimensions (Same as processImage)
    const MAX_WIDTH = 800;
    const MAX_HEIGHT = 600;
    canvas.width = MAX_WIDTH;
    canvas.height = MAX_HEIGHT;

    // Calculate crop for Cover Fit
    let sourceX = 0;
    let sourceY = 0;
    let sourceWidth = video.videoWidth;
    let sourceHeight = video.videoHeight;
    const targetRatio = MAX_WIDTH / MAX_HEIGHT;
    const sourceRatio = video.videoWidth / video.videoHeight;

    if (sourceRatio > targetRatio) {
       // Video is wider than target
       sourceWidth = video.videoHeight * targetRatio;
       sourceX = (video.videoWidth - sourceWidth) / 2;
    } else {
       // Video is taller than target
       sourceHeight = video.videoWidth / targetRatio;
       sourceY = (video.videoHeight - sourceHeight) / 2;
    }

    // Draw
    ctx.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, MAX_WIDTH, MAX_HEIGHT);
    
    // Save
    const base64 = canvas.toDataURL('image/jpeg', 0.6);
    setActionImage(base64);
    stopCamera();
    onNotify("ถ่ายภาพสำเร็จ", "success");
  };

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Derive available Categories (Names) based on LOCKED User Type and Transaction Type
  const availableCategories = useMemo(() => {
    return accountSets
      .filter(s => s.accountCategory === type && s.userType === currentUserType)
      .map(s => s.name);
  }, [accountSets, type, currentUserType]);


  // Initialize form data
  useEffect(() => {
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(editingTransaction.amount.toString());
      setDescription(editingTransaction.description);
      setDate(editingTransaction.date);
      setDocumentImage(editingTransaction.documentImage);
      setActionImage(editingTransaction.actionImage);
      setStatus(editingTransaction.status || 'Active'); // Load status
      setCategory(editingTransaction.category);
      
      // Extract Time from Timestamp
      const d = new Date(editingTransaction.timestamp);
      const hours = d.getHours().toString().padStart(2, '0');
      const mins = d.getMinutes().toString().padStart(2, '0');
      setTime(`${hours}:${mins}`);

    } else {
      // Default initialization
      setType('expense');
      setAmount('');
      setDescription('');
      setDate(new Date().toISOString().split('T')[0]);
      
      // Default Time to Current Time
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const mins = now.getMinutes().toString().padStart(2, '0');
      setTime(`${hours}:${mins}`);

      setDocumentImage(undefined);
      setActionImage(undefined);
      setStatus('Active'); // Default status
    }
  }, [editingTransaction]);

  // Auto-select first category if current is invalid (e.g. type changed)
  useEffect(() => {
    if (!editingTransaction && availableCategories.length > 0 && !availableCategories.includes(category)) {
      setCategory(availableCategories[0]);
    } else if (availableCategories.length === 0) {
      setCategory('');
    }
  }, [availableCategories, category, editingTransaction]);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return; 
    
    // Validation
    if (!category) {
      onNotify("กรุณาเลือกหมวดบัญชี", "error");
      return;
    }

    if (!time) {
        onNotify("กรุณาระบุเวลา", "error");
        return;
    }

    setIsSubmitting(true);

    try {
      // Construct proper timestamp from Date + Time inputs
      const dateTimeStr = `${date}T${time}`;
      const newTimestamp = new Date(dateTimeStr).getTime();

      const transactionData = {
        type,
        userType: currentUserType, // FORCE USE OF CURRENT USER TYPE
        category, 
        amount: parseFloat(amount) || 0,
        description,
        date,
        timestamp: newTimestamp, // Use new timestamp based on edited time
        // Fix: Ensure undefined is converted to null for Firestore
        documentImage: documentImage || null,
        actionImage: actionImage || null,
        status // Save status
      };

      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, transactionData);
        onNotify("แก้ไขรายการเรียบร้อยแล้ว", "success");
      } else {
        await addTransaction(transactionData);
        onNotify("บันทึกรายการใหม่เรียบร้อยแล้ว", "success");
      }
      onClose();
    } catch (error: any) {
      console.error("Error saving:", error);
      if (error.code === 'permission-denied') {
        onNotify("บันทึกไม่สำเร็จ: ไม่มีสิทธิ์เข้าถึงข้อมูล", "error");
      } else {
        onNotify("เกิดข้อผิดพลาดในการบันทึกข้อมูล", "error");
      }
      setIsSubmitting(false);
    }
  };

  const getUserTypeLabel = (t: string) => {
     const map: Record<string, string> = {
       monk: 'พระภิกษุ (Monk)',
       temple: 'วัด/สำนักสงฆ์ (Temple)',
       household: 'ครัวเรือน (Household)',
       personal: 'บุคคลทั่วไป (Personal)',
       shop: 'ร้านค้า (Shop)'
     };
     return map[t] || t;
  };

  // Helper to display Thai Date
  const getThaiDateDisplay = (isoDate: string) => {
    if (!isoDate) return '';
    const d = new Date(isoDate);
    // Force Thai locale and Buddhist calendar
    return d.toLocaleDateString('th-TH', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
  };

  // Glass/Clean Input Class - With slight transparency
  const inputClass = "w-full px-4 py-3 border border-gray-200/60 rounded-xl focus:ring-4 focus:ring-primary/20 focus:border-primary bg-white/60 backdrop-blur-sm text-gray-900 shadow-sm transition-all";

  return (
    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white/70 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden my-8 border border-white/40 animate-pop-in relative">
        
        {/* Camera Overlay Modal */}
        {showCamera && (
            <div className="absolute inset-0 z-50 bg-black flex flex-col">
                <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
                    <video ref={videoRef} className="absolute w-full h-full object-cover" autoPlay playsInline muted></video>
                    {/* Grid Overlay for framing */}
                    <div className="absolute inset-0 border border-white/20 grid grid-cols-3 grid-rows-3 pointer-events-none">
                         <div className="border border-white/10"></div><div className="border border-white/10"></div><div className="border border-white/10"></div>
                         <div className="border border-white/10"></div><div className="border border-white/10"></div><div className="border border-white/10"></div>
                         <div className="border border-white/10"></div><div className="border border-white/10"></div><div className="border border-white/10"></div>
                    </div>
                </div>
                <div className="h-24 bg-gray-900 flex items-center justify-around px-6 shrink-0">
                     <button onClick={stopCamera} className="text-white hover:text-red-400 font-medium text-sm">
                         Cancel
                     </button>
                     <button onClick={capturePhoto} className="w-16 h-16 rounded-full bg-white border-4 border-gray-300 flex items-center justify-center shadow-lg active:scale-95 transition-transform">
                         <div className="w-14 h-14 rounded-full bg-white border-2 border-black"></div>
                     </button>
                     <div className="w-12"></div> {/* Spacer for balance */}
                </div>
            </div>
        )}

        <div className="bg-gradient-to-r from-primary/90 to-emerald-600/90 p-5 flex justify-between items-center text-white sticky top-0 z-10 shadow-md backdrop-blur-sm">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <i className="fas fa-edit opacity-80"></i>
            {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <button onClick={onClose} className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
            <i className="fas fa-times text-lg"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto scrollbar-thin">
          
          {/* 1. Transaction Type - Toggle Switch Style */}
          <div className="flex bg-gray-100/50 p-1.5 rounded-xl shadow-inner border border-white/40">
            <button
              type="button"
              className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all shadow-sm ${
                type === 'income' ? 'bg-green-500 text-white shadow-md transform scale-[1.02]' : 'text-gray-500 hover:text-gray-700 hover:bg-white/40'
              }`}
              onClick={() => { setType('income'); setCategory(''); }}
            >
              Income (รายรับ)
            </button>
            <button
              type="button"
              className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all shadow-sm ${
                type === 'expense' ? 'bg-red-500 text-white shadow-md transform scale-[1.02]' : 'text-gray-500 hover:text-gray-700 hover:bg-white/40'
              }`}
              onClick={() => { setType('expense'); setCategory(''); }}
            >
              Expense (รายจ่าย)
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
              {/* 2. User Type (LOCKED to Login Profile) */}
              <div className="col-span-2">
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">
                  ประเภทบุคคล (User Type)
                </label>
                <div className={`${inputClass} bg-gray-100/70 text-gray-600 cursor-not-allowed flex items-center gap-2`}>
                   <i className="fas fa-lock text-xs text-gray-400"></i>
                   {getUserTypeLabel(currentUserType)}
                </div>
              </div>

              {/* Data Status */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">สถานะ (Status)</label>
                 <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TransactionStatus)}
                    className={`${inputClass} ${status === 'Active' ? 'text-green-700 font-bold' : 'text-gray-500'}`}
                  >
                    <option value="Active">Active</option>
                    <option value="nonActive">nonActive</option>
                  </select>
              </div>
          </div>

          {/* 3. Category (Filtered by Locked User Type) */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">
              หมวดบัญชี (Category)
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={inputClass}
              required
            >
              <option value="" disabled>-- เลือกหมวดบัญชี --</option>
              {availableCategories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {availableCategories.length === 0 && (
                 <p className="text-[10px] text-red-500 mt-1 ml-1">
                    * ไม่พบหมวดบัญชีสำหรับ {getUserTypeLabel(currentUserType)} ({type}) กรุณาเพิ่มที่หน้า Account Sets
                 </p>
            )}
          </div>

          {/* Amount */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">จำนวนเงิน (Amount ฿)</label>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="text-gray-400 font-bold">฿</span>
                </div>
                <input
                type="number"
                required
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`${inputClass} pl-8 text-xl font-bold text-gray-800 tracking-wide`}
                placeholder="0.00"
                />
            </div>
          </div>

           {/* Date & Time Row */}
           <div className="grid grid-cols-5 gap-3">
              <div className="col-span-3">
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">วันที่ (Date)</label>
                <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={inputClass}
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">เวลา (Time)</label>
                <input
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className={`${inputClass} text-center font-bold text-indigo-700`}
                />
              </div>
           </div>
           
           {/* Date Display Helper */}
           <div className="text-right -mt-2">
                 <span className="text-sm text-primary font-bold bg-primary/10 px-3 py-1 rounded-full border border-primary/20 backdrop-blur-sm inline-block">
                    {getThaiDateDisplay(date)}
                 </span>
            </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">รายละเอียด (Description)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
              rows={2}
              placeholder="บันทึกช่วยจำ..."
            />
          </div>

          {/* Images Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            
            {/* Document Image */}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1.5 ml-1">
                 สำเนาเอกสาร
              </label>
              <div className="relative border-2 border-dashed border-gray-300/60 rounded-xl p-2 text-center hover:bg-white/50 hover:border-primary transition-all bg-white/40 group cursor-pointer">
                {documentImage ? (
                  <div className="relative">
                    <img src={documentImage} alt="Document" className="mx-auto h-32 object-cover rounded-lg shadow-sm" />
                    <button 
                      type="button" 
                      onClick={() => setDocumentImage(undefined)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 w-7 h-7 flex items-center justify-center text-xs shadow-md hover:bg-red-600 transition-colors"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 py-6">
                    <div className="w-12 h-12 rounded-full bg-gray-100/50 flex items-center justify-center mx-auto group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                         <i className="fas fa-file-upload text-gray-400 text-xl group-hover:text-primary"></i>
                    </div>
                    <p className="text-xs text-gray-500 font-medium">Select File / Photo</p>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => handleImageChange(e, setDocumentImage)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Action Image (Modified with Camera Button) */}
            <div>
              <div className="flex justify-between items-center mb-1.5 ml-1">
                <label className="text-sm font-bold text-gray-700">
                   ภาพถ่ายกิจกรรม
                </label>
                {!actionImage && (
                    <button 
                        type="button"
                        onClick={startCamera}
                        className="text-[10px] bg-secondary/10 text-secondary hover:bg-secondary hover:text-white px-2 py-1 rounded-md transition-colors flex items-center gap-1 font-bold"
                    >
                        <i className="fas fa-camera"></i> Take Photo
                    </button>
                )}
              </div>

              <div className="relative border-2 border-dashed border-gray-300/60 rounded-xl p-2 text-center hover:bg-white/50 hover:border-secondary transition-all bg-white/40 group cursor-pointer">
                {actionImage ? (
                  <div className="relative">
                    <img src={actionImage} alt="Action" className="mx-auto h-32 object-cover rounded-lg shadow-sm" />
                    <button 
                      type="button" 
                      onClick={() => setActionImage(undefined)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 w-7 h-7 flex items-center justify-center text-xs shadow-md hover:bg-red-600 transition-colors"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 py-6">
                     <div className="w-12 h-12 rounded-full bg-gray-100/50 flex items-center justify-center mx-auto group-hover:bg-secondary/10 group-hover:text-secondary transition-colors">
                         <i className="fas fa-file-upload text-gray-400 text-xl group-hover:text-secondary"></i>
                    </div>
                     <p className="text-xs text-gray-500 font-medium">Select File / Photo</p>
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={(e) => handleImageChange(e, setActionImage)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>

          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-primary to-emerald-600 hover:to-emerald-700 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all disabled:opacity-50 flex justify-center items-center gap-2 mt-4 transform hover:-translate-y-0.5"
          >
            {isSubmitting ? (
              <>
                <i className="fas fa-circle-notch fa-spin"></i> Saving...
              </>
            ) : (
              'Save Record'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default TransactionForm;
