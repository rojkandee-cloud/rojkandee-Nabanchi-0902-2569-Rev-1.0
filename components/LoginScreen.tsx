
import React, { useState, useRef, useEffect } from 'react';
import { AccountProfile } from '../types';
import Logo from './Logo';
// @ts-ignore
import jsQR from "jsqr";

interface Props {
  profiles: AccountProfile[];
  onLogin: (profileId: string) => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
  loadingData: boolean;
  connectionTimeout?: boolean; 
  storageUsage?: { used: number; percent: number };
  latency?: number | null;
  isOnline?: boolean;
}

const LoginScreen: React.FC<Props> = ({ 
    profiles, 
    onLogin, 
    onNotify, 
    loadingData, 
    connectionTimeout, 
    storageUsage, 
    latency, 
    isOnline 
}) => {
  const CONTACT_EMAIL = "rojkandee@gmail.com";
  const COPYRIGHT = "@Copyright Apiratano";

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isChecking, setIsChecking] = useState(false);

  // Scanner State
  const [isScanning, setIsScanning] = useState(false);
  const isScanningRef = useRef(false); 
  
  const [scanStatus, setScanStatus] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>();
  const lastScanTimeRef = useRef<number>(0);

  // Permission State
  const [permissionsGranted, setPermissionsGranted] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (loadingData) {
        onNotify("กำลังเชื่อมต่อฐานข้อมูล กรุณารอสักครู่...", "info");
        return;
    }

    if (!username.trim() || !password.trim()) {
        onNotify("กรุณากรอกข้อมูลให้ครบถ้วน", "error");
        return;
    }

    setIsChecking(true);

    setTimeout(() => {
        const match = profiles.find(p => 
            p.profileName.trim().toLowerCase() === username.trim().toLowerCase() && 
            p.securityCode === password.trim()
        );

        if (match) {
            if (match.status === 'nonActive') {
                onNotify("บัญชีนี้ถูกปิดใช้งาน (Inactive Account)", "error");
                setIsChecking(false);
                return;
            }
            onLogin(match.id);
        } else {
            onNotify("รหัสความปลอดภัยไม่ถูกต้อง", "error");
            setIsChecking(false);
        }
    }, 800);
  };

  const requestPermissions = async () => {
      try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          stream.getTracks().forEach(track => track.stop());
          setPermissionsGranted(true);
          onNotify("อนุญาตการเข้าถึงอุปกรณ์เรียบร้อยแล้ว", "success");
      } catch (error) {
          console.error("Permission error:", error);
          onNotify("กรุณากด 'อนุญาต' (Allow) เพื่อใช้งานกล้องและไมโครโฟน", "error");
      }
  };

  const startScan = async () => {
    setIsScanning(true);
    isScanningRef.current = true;
    setScanStatus("Requesting Camera...");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setScanStatus("Camera API not supported");
        onNotify("อุปกรณ์ไม่รองรับกล้อง", "error");
        setIsScanning(false);
        isScanningRef.current = false;
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                facingMode: "environment",
                width: { ideal: 640 },
                height: { ideal: 480 }
            } 
        });

        if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.setAttribute("playsinline", "true"); 
            videoRef.current.muted = true;
            await videoRef.current.play().catch(e => {
                console.error("Video play error:", e);
                setScanStatus("Video Play Error");
            });
            setScanStatus("Scanning...");
            loop();
        }
    } catch (error: any) {
        console.error("Camera start error:", error);
        setScanStatus("Camera Error");
        onNotify("ไม่สามารถเปิดกล้องได้", "error");
        setIsScanning(false);
        isScanningRef.current = false;
    }
  };

  const stopScan = () => {
    setIsScanning(false);
    isScanningRef.current = false;
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
    }
  };

  const loop = () => {
    if (!isScanningRef.current) return;
    animationFrameRef.current = requestAnimationFrame(tick);
  };

  const tick = () => {
    if (!isScanningRef.current || !videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
        const now = Date.now();
        if (now - lastScanTimeRef.current > 200) {
            lastScanTimeRef.current = now;
            const canvas = canvasRef.current;
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            if (ctx) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                try {
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    // @ts-ignore
                    const scanFunc = jsQR.default ? jsQR.default : jsQR;
                    if (typeof scanFunc === 'function') {
                        const code = scanFunc(imageData.data, imageData.width, imageData.height, { inversionAttempts: "attemptBoth" });
                        if (code && code.data) {
                            setPassword(code.data.trim());
                            stopScan();
                            onNotify("อ่านรหัสสำเร็จ!", "success");
                            return; 
                        }
                    }
                } catch (e) { console.error(e); }
            }
        }
    }
    if (isScanningRef.current) animationFrameRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => { return () => stopScan(); }, []);

  const glassCard = "bg-white/40 backdrop-blur-2xl border border-white/50 shadow-2xl rounded-3xl";

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-purple-300/30 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-emerald-300/30 rounded-full blur-3xl animate-pulse delay-1000"></div>

        <div className={`w-full max-md p-8 ${glassCard} relative z-10 animate-pop-in max-w-[420px]`}>
            
            <div className="text-center mb-8">
                <div className="mx-auto flex items-center justify-center mb-4 transform hover:scale-110 transition-transform duration-500">
                    <Logo size={100} />
                </div>
                <h1 className="text-3xl font-extrabold text-slate-800 tracking-tighter uppercase">Naibunchi</h1>
                <p className="text-indigo-600 text-xs font-black uppercase tracking-[0.2em] mt-1">Smart Digital Ledger</p>
                
                <p className="text-[10px] font-black text-slate-400 lowercase mt-3 select-all tracking-wider opacity-60 italic">{CONTACT_EMAIL}</p>
            </div>

            {loadingData && !connectionTimeout ? (
                <div className="space-y-6 py-4">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-16 h-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
                        <div className="text-center">
                            <p className="text-sm font-black text-gray-700 uppercase tracking-widest">Synchronizing</p>
                            <p className="text-xs text-gray-400 font-bold mt-1">Connecting to Cloud Database...</p>
                        </div>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                        <div className="bg-indigo-600 h-full animate-[shimmer_2s_infinite] w-1/2 rounded-full"></div>
                    </div>
                </div>
            ) : connectionTimeout ? (
                <div className="bg-rose-50 border border-rose-100 p-6 rounded-2xl text-center space-y-4 animate-fade-in">
                    <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
                        <i className="fas fa-wifi text-xl"></i>
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-rose-800 uppercase tracking-widest">Connection Error</h3>
                        <p className="text-xs text-rose-600 mt-2 leading-relaxed">
                            ไม่สามารถดึงข้อมูลจากฐานข้อมูลได้ กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต หรือรีโหลดหน้าเว็บอีกครั้ง
                        </p>
                    </div>
                    <button 
                        onClick={() => window.location.reload()}
                        className="w-full bg-rose-600 text-white font-black text-xs py-3 rounded-xl uppercase tracking-widest shadow-lg active:scale-95 transition-all"
                    >
                        Retry Connection
                    </button>
                </div>
            ) : (
                <form onSubmit={handleLogin} className="space-y-6 animate-fade-in">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2 ml-1">ชื่อบัญชี (Select Profile)</label>
                        <div className="relative">
                            <i className="fas fa-user-circle absolute left-4 top-3.5 text-gray-400"></i>
                            <select 
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full pl-10 pr-4 py-3.5 rounded-xl border border-gray-200/50 bg-white/60 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all outline-none shadow-sm appearance-none cursor-pointer font-bold text-slate-700"
                                disabled={isChecking}
                            >
                                <option value="">-- เลือกบัญชีผู้ใช้ --</option>
                                {profiles.map(p => (
                                    <option key={p.id} value={p.profileName} disabled={p.status === 'nonActive'}>
                                        {p.profileName} ({p.ownerName}) {p.status === 'nonActive' ? '[Inactive]' : ''}
                                    </option>
                                ))}
                            </select>
                            <i className="fas fa-chevron-down absolute right-4 top-4.5 text-gray-400 pointer-events-none text-xs"></i>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase mb-2 ml-1">รหัสความปลอดภัย (Security Code)</label>
                        <div className="relative flex gap-2">
                            <div className="relative flex-1">
                                <i className="fas fa-lock absolute left-4 top-3.5 text-gray-400"></i>
                                <input 
                                    type="text" 
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3.5 rounded-xl border border-gray-200/50 bg-white/60 focus:bg-white focus:ring-4 focus:ring-indigo-100 focus:border-indigo-500 transition-all outline-none shadow-sm tracking-[0.3em] font-mono font-black"
                                    placeholder="•••••"
                                    disabled={isChecking}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={startScan}
                                className="bg-slate-800 hover:bg-black text-white w-14 rounded-xl shadow-lg transition-all flex items-center justify-center active:scale-95 border border-white/10"
                                title="Scan QR Code"
                            >
                                <i className="fas fa-qrcode text-xl"></i>
                            </button>
                        </div>
                    </div>

                    <button 
                        type="submit" 
                        disabled={isChecking}
                        className="w-full bg-gradient-to-r from-indigo-700 to-blue-800 hover:from-indigo-800 hover:to-blue-900 text-white font-black py-4 rounded-xl shadow-xl transition-all transform active:scale-95 disabled:opacity-70 flex items-center justify-center gap-3 mt-4 uppercase tracking-widest text-sm"
                    >
                        {isChecking ? <i className="fas fa-circle-notch fa-spin"></i> : <>เข้าสู่ระบบ <i className="fas fa-arrow-right"></i></>}
                    </button>
                </form>
            )}

            {/* System Monitor Area */}
            <div className="mt-8 pt-6 border-t border-gray-100 space-y-4">
                 
                 {/* Storage Monitor */}
                 {storageUsage && (
                     <div className="bg-white/50 p-3 rounded-2xl border border-white/60 shadow-inner">
                         <div className="flex justify-between items-center mb-1.5">
                             <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Cloud Database Usage</span>
                             <span className="text-[10px] font-bold text-indigo-600">{formatSize(storageUsage.used)}</span>
                         </div>
                         <div className="w-full bg-gray-200/50 h-1.5 rounded-full overflow-hidden">
                             <div 
                                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 transition-all duration-1000" 
                                style={{ width: `${Math.max(storageUsage.percent, 1)}%` }}
                             ></div>
                         </div>
                     </div>
                 )}

                 <div className="flex items-center justify-between">
                     <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
                        <p className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em]">
                           {isOnline ? `Online ${latency ? `(${latency}ms)` : ''}` : 'Offline'}
                        </p>
                     </div>
                     <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">{COPYRIGHT}</p>
                 </div>

                 {!permissionsGranted && !loadingData && (
                     <button onClick={requestPermissions} className="w-full text-[9px] text-gray-400 hover:text-indigo-600 py-1.5 rounded-full border border-gray-100 hover:border-indigo-200 transition-all flex items-center justify-center gap-2 font-black uppercase tracking-widest">
                        <i className="fas fa-shield-alt"></i>
                        Security Verification
                     </button>
                 )}
            </div>

            {/* Scanner Overlay */}
            {isScanning && (
                <div className="fixed inset-0 bg-black/95 z-50 flex flex-col items-center justify-center p-4 backdrop-blur-md">
                    <div className="w-full max-w-sm bg-white rounded-3xl overflow-hidden relative shadow-2xl animate-pop-in">
                         <div className="bg-gray-50 p-5 flex justify-between items-center border-b">
                             <span className="font-black text-slate-800 text-[10px] uppercase tracking-widest flex items-center gap-2">
                                <i className="fas fa-camera text-indigo-600"></i>
                                {scanStatus}
                             </span>
                             <button onClick={stopScan} className="text-gray-400 hover:text-rose-500 transition-colors">
                                 <i className="fas fa-times-circle text-2xl"></i>
                             </button>
                         </div>
                         <div className="relative bg-black aspect-square flex items-center justify-center">
                             <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover opacity-80" autoPlay playsInline muted />
                             <canvas ref={canvasRef} className="hidden" />
                             {/* QR Scanning HUD */}
                             <div className="absolute border-4 border-indigo-400/50 w-64 h-64 rounded-3xl pointer-events-none flex items-center justify-center">
                                <div className="w-full h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent absolute top-1/2 -translate-y-1/2 animate-[bounce_2s_infinite] shadow-[0_0_15px_#6366f1]"></div>
                             </div>
                         </div>
                         <div className="p-4 bg-indigo-50 text-center">
                            <p className="text-[10px] font-bold text-indigo-700 uppercase">Place Login QR inside the frame</p>
                         </div>
                    </div>
                </div>
            )}
        </div>
    </div>
  );
};

export default LoginScreen;
