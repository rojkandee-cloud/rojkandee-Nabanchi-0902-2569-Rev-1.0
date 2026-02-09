
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { subscribeToTransactions, subscribeToAccountSets, subscribeToAccountProfiles } from './services/dbService';
import { Transaction, AccountType, AccountSet, AccountProfile } from './types';
import TransactionForm from './components/TransactionForm';
import TransactionList from './components/TransactionList';
import Dashboard from './components/Dashboard';
import AccountSetList from './components/AccountSetList';
import AccountSetForm from './components/AccountSetForm';
import AccountProfileList from './components/AccountProfileList';
import LoginScreen from './components/LoginScreen';
import Logo from './components/Logo';

type AmbianceType = 'candle' | 'bulb' | 'dim' | 'modern_office' | 'coffee_shop' | 'messy_office';

function App() {
  const APP_VERSION = "Rev.31.0 (Compact Sidebar & Desktop Toggle)";
  const COPYRIGHT_TEXT = "@Copyright Apiratano , Designed with Excellence";
  
  const ADMIN_PROFILE_NAME = "พระวินัย อภิรตโน";
  const ADMIN_SECURITY_CODE = "0005284015";
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accountSets, setAccountSets] = useState<AccountSet[]>([]);
  const [accountProfiles, setAccountProfiles] = useState<AccountProfile[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [dbConnectionTimeout, setDbConnectionTimeout] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  const [currentTab, setCurrentTab] = useState<'dashboard' | 'transactions' | 'accountSets' | 'profiles'>('dashboard');
  
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showAmbianceBar, setShowAmbianceBar] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true); // Toggle for desktop sidebar
  
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminCodeInput, setAdminCodeInput] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [showAccountSetForm, setShowAccountSetForm] = useState(false);
  const [editingAccountSet, setEditingAccountSet] = useState<AccountSet | null>(null);
  const [currentProfileId, setCurrentProfileId] = useState<string>('');
  const [accountType, setAccountType] = useState<AccountType>('monk');

  const [ambiance, setAmbiance] = useState<AmbianceType>(() => {
    return (localStorage.getItem('appAmbiance') as AmbianceType) || 'bulb';
  });

  const [deviceInfo, setDeviceInfo] = useState({
    os: 'unknown',
    isMobile: false,
    isDesktop: false
  });

  useEffect(() => {
    const ua = navigator.userAgent;
    const width = window.innerWidth;
    const isMobile = width < 1024;
    
    let os = 'unknown';
    if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Win/i.test(ua)) os = 'Windows';
    else if (/Mac/i.test(ua)) os = 'macOS';

    setDeviceInfo({
      os,
      isMobile,
      isDesktop: !isMobile
    });

    // Auto-hide sidebar on smaller screens
    if (isMobile) setIsSidebarOpen(false);
    else setIsSidebarOpen(true);

    const handleResize = () => {
      const w = window.innerWidth;
      setDeviceInfo(prev => ({
        ...prev,
        isMobile: w < 1024,
        isDesktop: w >= 1024
      }));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const [fontSize, setFontSize] = useState<'normal' | 'large' | 'xl'>(() => {
    const saved = localStorage.getItem('appFontSize');
    return (saved as any) || 'normal';
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [latency, setLatency] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [storageUsage, setStorageUsage] = useState<{ used: number; percent: number }>({ used: 0, percent: 0 });
  const FIRESTORE_FREE_LIMIT = 1024 * 1024 * 1024; 

  const [fiscalYear, setFiscalYear] = useState<number>(() => {
    return new Date().getFullYear() + 543;
  });

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info'; show: boolean }>({
    message: '', type: 'info', show: false
  });

  useEffect(() => {
    localStorage.setItem('appFontSize', fontSize);
    localStorage.setItem('appAmbiance', ambiance);
  }, [fontSize, ambiance]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {
        handleNotify("Fullscreen not supported", "error");
      });
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  const cycleFontSize = () => {
    const modes: ('normal' | 'large' | 'xl')[] = ['normal', 'large', 'xl'];
    const next = modes[(modes.indexOf(fontSize) + 1) % modes.length];
    setFontSize(next);
    handleNotify(`ปรับขนาดตัวอักษร: ${next === 'normal' ? 'ปกติ' : next === 'large' ? 'ใหญ่' : 'ใหญ่มาก'}`, "info");
  };

  const getNetworkColor = () => {
    if (!isOnline || latency === null) return 'text-rose-500';
    if (latency < 150) return 'text-emerald-500';
    return 'text-amber-500';
  };

  const handleNotify = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type, show: true });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  useEffect(() => {
    const clockTimer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    const checkPing = async () => {
        const start = Date.now();
        try {
            await fetch(`https://www.google.com/generate_204?t=${start}`, { mode: 'no-cors', cache: 'no-store' });
            setLatency(Date.now() - start);
            setIsOnline(true);
        } catch (e) { setLatency(null); setIsOnline(false); }
    };
    const pingInt = setInterval(checkPing, 10000);
    checkPing();
    return () => clearInterval(pingInt);
  }, []);

  useEffect(() => {
    setIsSyncing(true);
    const unsubTrans = subscribeToTransactions((data) => { setTransactions(data); setLoading(false); setIsSyncing(false); });
    const unsubSets = subscribeToAccountSets((data) => setAccountSets(data));
    const unsubProfiles = subscribeToAccountProfiles((data) => { setAccountProfiles(data); setProfilesLoaded(true); });
    return () => { unsubTrans(); unsubSets(); unsubProfiles(); };
  }, []);

  useEffect(() => {
    const totalBytes = new Blob([JSON.stringify(transactions), JSON.stringify(accountSets), JSON.stringify(accountProfiles)]).size;
    setStorageUsage({ used: totalBytes, percent: (totalBytes / FIRESTORE_FREE_LIMIT) * 100 });
  }, [transactions, accountSets, accountProfiles]);

  const checkIsAdminProfile = (profile: AccountProfile): boolean => {
      const dbName = profile.profileName.replace(/\s+/g, '').toLowerCase();
      const targetName = ADMIN_PROFILE_NAME.replace(/\s+/g, '').toLowerCase();
      return dbName === targetName || profile.securityCode === ADMIN_SECURITY_CODE;
  };

  const handleLogin = (profileId: string) => {
      const profile = accountProfiles.find(p => p.id === profileId);
      if (profile) {
          setCurrentProfileId(profile.id);
          setAccountType(profile.profileType as AccountType);
          setIsLoggedIn(true);
          setIsAdmin(checkIsAdminProfile(profile));
          handleNotify(`ยินดีต้อนรับ คุณ${profile.ownerName}`, "success");
      }
  };

  const handleLogout = () => { 
    setIsLoggedIn(false); 
    setCurrentProfileId(''); 
    setCurrentTab('dashboard'); 
    setIsAdmin(false);
    setShowAdminLogin(false);
    setShowAmbianceBar(false);
    handleNotify("ออกจากระบบแล้ว", "info"); 
  };

  const toggleAdminMode = () => {
      if (!currentProfile) return;
      if (!checkIsAdminProfile(currentProfile)) {
           handleNotify(`สิทธิ์ไม่ถึง: เฉพาะผู้ดูแลระบบเท่านั้น`, "error");
           return;
      }
      if (isAdmin) {
          setIsAdmin(false);
          setCurrentTab('dashboard'); 
          handleNotify("ปิดโหมดผู้ดูแลระบบ", "info");
      } else {
          setAdminCodeInput('');
          setShowAdminLogin(true);
      }
  };

  const handleAdminLoginSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (adminCodeInput === ADMIN_SECURITY_CODE) {
          setIsAdmin(true);
          setShowAdminLogin(false);
          handleNotify("ยืนยันตัวตนสำเร็จ", "success");
          setCurrentTab('accountSets');
      } else {
          handleNotify("รหัสไม่ถูกต้อง", "error");
          setAdminCodeInput('');
      }
  };

  const handleNewTransaction = () => {
      setEditingTransaction(null);
      setShowForm(true);
  };

  const currentProfile = accountProfiles.find(p => p.id === currentProfileId);
  const themeClass = `light-${ambiance}`;
  const zoomClass = fontSize === 'normal' ? 'font-zoom-normal' : fontSize === 'large' ? 'font-zoom-large' : 'font-zoom-xl';

  if (!isLoggedIn) {
      return (
          <div className={`sky-container ${themeClass} ${zoomClass} min-h-screen relative transition-all duration-1000`}>
            <div className="sky-overlay"></div>
            <LoginScreen profiles={accountProfiles} onLogin={handleLogin} onNotify={handleNotify} loadingData={!profilesLoaded} connectionTimeout={dbConnectionTimeout} storageUsage={storageUsage} latency={latency} isOnline={isOnline} />
          </div>
      );
  }

  // --- AMBIANCE STYLE BAR (FRONT-MOST OVERLAY) ---
  const StyleBar = () => (
    <div className={`fixed inset-x-0 top-0 z-[120] bg-white/40 backdrop-blur-3xl border-b border-white/40 overflow-hidden transition-all duration-500 ease-in-out ${showAmbianceBar ? 'max-h-52 opacity-100 py-6 shadow-2xl' : 'max-h-0 opacity-0 py-0'}`}>
        <div className="max-w-7xl mx-auto px-6">
            <div className="flex items-center justify-between mb-4">
                <span className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em] flex items-center gap-2">
                    <i className="fas fa-palette text-indigo-600"></i> Ambiance Gallery
                </span>
                <button onClick={() => setShowAmbianceBar(false)} className="text-slate-400 hover:text-rose-500 transition-colors">
                    <i className="fas fa-times-circle text-2xl"></i>
                </button>
            </div>
            <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide pb-2">
                <SceneryBtn active={ambiance === 'candle'} icon="fa-fire" label="Candle" onClick={() => { setAmbiance('candle'); setShowAmbianceBar(false); }} />
                <SceneryBtn active={ambiance === 'bulb'} icon="fa-lightbulb" label="Light" onClick={() => { setAmbiance('bulb'); setShowAmbianceBar(false); }} />
                <SceneryBtn active={ambiance === 'dim'} icon="fa-moon" label="Dim" onClick={() => { setAmbiance('dim'); setShowAmbianceBar(false); }} />
                <SceneryBtn active={ambiance === 'modern_office'} icon="fa-laptop-code" label="Office" onClick={() => { setAmbiance('modern_office'); setShowAmbianceBar(false); }} />
                <SceneryBtn active={ambiance === 'coffee_shop'} icon="fa-coffee" label="Cafe" onClick={() => { setAmbiance('coffee_shop'); setShowAmbianceBar(false); }} />
                <SceneryBtn active={ambiance === 'messy_office'} icon="fa-briefcase" label="Messy" onClick={() => { setAmbiance('messy_office'); setShowAmbianceBar(false); }} />
            </div>
        </div>
    </div>
  );

  return (
    <div className={`sky-container ${themeClass} ${zoomClass} min-h-screen flex flex-col lg:flex-row relative transition-all duration-1000 overflow-hidden`}>
      <div className="sky-overlay"></div>
      
      {/* SIDEBAR (Compact -20% font & spacing) */}
      <aside className={`fixed inset-y-0 left-0 lg:relative lg:flex h-full flex-col bg-white/30 backdrop-blur-3xl border-r border-white/40 shadow-2xl transition-all duration-500 z-50 ${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full lg:translate-x-0 lg:overflow-hidden'}`}>
        <div className="p-4 border-b border-white/30 bg-white/10 shrink-0 flex items-center justify-between">
          <Logo size={24} showText={true} />
          {deviceInfo.isMobile && (
              <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-gray-400"><i className="fas fa-chevron-left"></i></button>
          )}
        </div>

        <div className={`p-3 shrink-0`}>
            <div className={`bg-white/40 rounded-xl p-2.5 border border-white/50 shadow-inner flex items-center gap-2.5 overflow-hidden`}>
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 flex-shrink-0 flex items-center justify-center text-white font-black shadow-lg text-base border border-white/20">
                    {currentProfile?.profileName.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-black text-slate-800 truncate uppercase tracking-tighter leading-none mb-1">{currentProfile?.profileName}</p>
                    <p className="text-[8px] text-slate-500 font-bold truncate opacity-70 uppercase tracking-widest leading-none">{currentProfile?.ownerName}</p>
                </div>
            </div>
        </div>

        <nav className="flex-1 px-2.5 py-1.5 space-y-1 overflow-y-auto scrollbar-hide">
          <NavItem active={currentTab === 'dashboard'} onClick={() => { setCurrentTab('dashboard'); if(deviceInfo.isMobile) setIsSidebarOpen(false); }} icon="fa-chart-pie" label="Dashboard" expanded={true} color="text-emerald-600" />
          <NavItem active={currentTab === 'transactions'} onClick={() => { setCurrentTab('transactions'); if(deviceInfo.isMobile) setIsSidebarOpen(false); }} icon="fa-list-ul" label="Transactions" expanded={true} color="text-indigo-600" />
          {isAdmin && (
              <>
                  <div className="my-2 border-t border-white/20 mx-2"></div>
                  <NavItem active={currentTab === 'accountSets'} onClick={() => { setCurrentTab('accountSets'); if(deviceInfo.isMobile) setIsSidebarOpen(false); }} icon="fa-folder-tree" label="Account Sets" expanded={true} color="text-amber-600" />
                  <NavItem active={currentTab === 'profiles'} onClick={() => { setCurrentTab('profiles'); if(deviceInfo.isMobile) setIsSidebarOpen(false); }} icon="fa-users-cog" label="Profiles" expanded={true} color="text-rose-600" />
              </>
          )}
        </nav>

        <div className={`p-3 border-t border-white/20 bg-white/10 space-y-2 shrink-0 safe-bottom`}>
          <div className={`grid grid-cols-2 gap-1.5`}>
              <button onClick={cycleFontSize} className={`h-8 rounded-lg transition-all bg-white/40 text-gray-500 border border-white/50 flex items-center justify-center shadow-sm hover:bg-white`}>
                   <i className="fas fa-text-height text-[9px]"></i>
                   <span className="ml-1 text-[8px] font-black uppercase tracking-tight">Zoom</span>
              </button>
              <button onClick={toggleAdminMode} className={`h-8 rounded-lg transition-all flex items-center justify-center shadow-sm ${isAdmin ? 'bg-indigo-700 text-white' : 'bg-white/40 text-gray-500 border border-white/50 hover:bg-white'}`}>
                   <i className={`fas ${isAdmin ? 'fa-user-shield' : 'fa-shield-alt'} text-[9px]`}></i>
                   <span className="ml-1 text-[8px] font-black uppercase tracking-tight">Admin</span>
              </button>
          </div>
          <button onClick={handleLogout} className={`w-full bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 py-2 rounded-lg text-[8px] font-black flex items-center justify-center gap-2 uppercase tracking-tighter`}>
              <i className="fas fa-power-off"></i> Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className={`flex-1 flex flex-col h-full overflow-hidden relative transition-all duration-500`}>
        
        {/* TOP HEADER */}
        <header className={`h-16 bg-white/60 backdrop-blur-2xl border-b border-white/40 px-4 lg:px-6 flex items-center justify-between z-40 shadow-sm shrink-0`}>
            <div className="flex items-center gap-3">
                <button 
                    onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
                    className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all shadow-sm border ${isSidebarOpen ? 'bg-white text-indigo-600 border-indigo-100' : 'bg-indigo-600 text-white border-indigo-500'}`}
                >
                    <i className={`fas ${isSidebarOpen ? 'fa-indent' : 'fa-bars'}`}></i>
                </button>
                <div className="lg:hidden"><Logo size={28} /></div>
                <div>
                    <h1 className="text-base lg:text-lg font-black text-slate-800 tracking-tight uppercase flex items-center gap-2">
                        {currentTab.replace(/([A-Z])/g, ' $1').trim()}
                        <button 
                            onClick={() => setShowAmbianceBar(!showAmbianceBar)}
                            className={`px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 border shadow-sm ${showAmbianceBar ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-white/80 text-indigo-600 border-indigo-100'}`}
                        >
                            <i className="fas fa-palette"></i>
                            {ambiance.replace('_', ' ')}
                        </button>
                    </h1>
                </div>
            </div>

            <div className="flex items-center gap-2.5">
                <div className="hidden md:flex flex-col items-end text-right pr-3 border-r border-slate-200">
                    <div className="flex items-center gap-1.5">
                         <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Net</span>
                         <span className={`text-[9px] font-black ${getNetworkColor()}`}>{latency || 0}ms</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                         <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">DB</span>
                         <span className="text-[9px] font-black text-indigo-600">{storageUsage.percent.toFixed(1)}%</span>
                    </div>
                </div>
                <div className="flex items-center gap-1">
                    <button onClick={cycleFontSize} className="w-8 h-8 flex items-center justify-center rounded-lg bg-white shadow-sm border border-gray-100 active:scale-90 transition-all"><i className="fas fa-text-height text-[10px]"></i></button>
                    <button onClick={toggleFullscreen} className="w-8 h-8 flex items-center justify-center rounded-lg bg-white shadow-sm border border-gray-100 active:scale-90 transition-all"><i className={`fas ${isFullscreen ? 'fa-compress' : 'fa-expand'} text-[10px]`}></i></button>
                </div>
            </div>
        </header>

        <StyleBar />

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 md:p-6 lg:p-8 scroll-smooth pb-24 lg:pb-12">
            <div className="max-w-7xl mx-auto space-y-6">
                {currentTab === 'dashboard' && <Dashboard transactions={transactions} accountType={accountType} fiscalYear={fiscalYear} currentProfile={currentProfile} />}
                {currentTab === 'transactions' && <TransactionList transactions={transactions} accountType={accountType} fiscalYear={fiscalYear} onEdit={(t) => {setEditingTransaction(t); setShowForm(true);}} onNotify={handleNotify} currentProfile={currentProfile} />}
                {isAdmin && currentTab === 'accountSets' && <AccountSetList accountSets={accountSets} transactions={transactions} accountType={accountType} onEdit={(a) => {setEditingAccountSet(a); setShowAccountSetForm(true);}} onAdd={() => {setEditingAccountSet(null); setShowAccountSetForm(true);}} onNotify={handleNotify} />}
                {isAdmin && currentTab === 'profiles' && <AccountProfileList profiles={accountProfiles} transactions={transactions} accountSets={accountSets} onNotify={handleNotify} />}
            </div>
        </div>

        {/* MOBILE BOTTOM NAVIGATION */}
        <nav className={`lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-white/90 backdrop-blur-2xl border-t border-white/50 flex items-center justify-around z-40 safe-bottom shadow-lg`}>
          <BottomNavItem active={currentTab === 'dashboard'} onClick={() => setCurrentTab('dashboard')} icon="fa-chart-pie" label="Analysis" />
          <BottomNavItem active={currentTab === 'transactions'} onClick={() => setCurrentTab('transactions')} icon="fa-receipt" label="Ledger" />
          <button onClick={handleNewTransaction} className="w-14 h-14 bg-gradient-to-br from-indigo-600 to-blue-700 rounded-full flex items-center justify-center text-white text-xl shadow-xl -translate-y-4 border-4 border-white active:scale-95 transition-all"><i className="fas fa-plus"></i></button>
          {isAdmin ? <BottomNavItem active={currentTab === 'profiles' || currentTab === 'accountSets'} onClick={() => setCurrentTab('profiles')} icon="fa-user-shield" label="Admin" /> : <BottomNavItem active={false} onClick={handleLogout} icon="fa-power-off" label="Logout" />}
          <BottomNavItem active={false} onClick={cycleFontSize} icon="fa-text-height" label="Zoom" />
        </nav>

        {/* DESKTOP FAB */}
        <button onClick={handleNewTransaction} className={`hidden lg:flex fixed bottom-10 right-10 z-30 w-16 h-16 bg-gradient-to-br from-indigo-700 to-blue-800 rounded-2xl shadow-xl items-center justify-center text-white text-3xl hover:scale-110 active:scale-95 transition-all border-2 border-white/40`}><i className="fas fa-plus"></i></button>
      </main>

      {showAdminLogin && (
        <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
            <div className="bg-white/90 backdrop-blur-xl rounded-2xl p-6 w-full max-w-xs shadow-2xl animate-pop-in border border-white/40">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-user-shield text-indigo-600"></i> Admin Access</h3>
                    <button onClick={() => setShowAdminLogin(false)} className="text-gray-400 hover:text-red-500"><i className="fas fa-times-circle text-xl"></i></button>
                </div>
                <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                    <input type="password" value={adminCodeInput} onChange={(e) => setAdminCodeInput(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-4 focus:ring-indigo-200 outline-none text-center font-mono text-lg tracking-[0.3em]" placeholder="••••••••" autoFocus />
                    <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-lg active:scale-95 transition-all">Verify & Unlock</button>
                </form>
            </div>
        </div>
      )}

      {toast.show && (
        <div className={`fixed bottom-24 lg:bottom-8 left-1/2 transform -translate-x-1/2 z-[200] px-6 py-4 rounded-2xl shadow-2xl backdrop-blur-xl border border-white/40 flex items-center gap-4 animate-pop-in ${toast.type === 'success' ? 'bg-emerald-500/90 text-white' : toast.type === 'error' ? 'bg-rose-500/90 text-white' : 'bg-indigo-500/90 text-white'}`}>
           <span className="font-black text-[10px] uppercase tracking-widest">{toast.message}</span>
        </div>
      )}

      {showForm && <TransactionForm accountSets={accountSets} editingTransaction={editingTransaction} currentUserType={accountType} onClose={() => { setShowForm(false); setEditingTransaction(null); }} onNotify={handleNotify} />}
      {showAccountSetForm && <AccountSetForm editingData={editingAccountSet} accountProfiles={accountProfiles} currentProfileId={currentProfileId} onClose={() => { setShowAccountSetForm(false); setEditingAccountSet(null); }} onNotify={handleNotify} />}
    </div>
  );
}

interface NavItemProps { active: boolean; onClick: () => void; icon: string; label: string; expanded: boolean; color: string; }
const NavItem: React.FC<NavItemProps> = ({ active, onClick, icon, label, expanded, color }) => (
    <button onClick={onClick} className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-all duration-300 group ${active ? 'bg-white/60 text-slate-800 shadow-sm border border-white' : 'text-slate-500 hover:bg-white/30'}`}>
        <div className={`w-7 h-7 flex-shrink-0 flex items-center justify-center rounded-lg transition-all duration-300 ${active ? 'bg-white shadow-sm ' + color : 'bg-slate-100/50 group-hover:bg-white text-slate-400 group-hover:' + color}`}>
            <i className={`fas ${icon} text-xs`}></i>
        </div>
        {expanded && <span className={`text-[8.5px] font-black uppercase tracking-wider truncate transition-colors duration-300 ${active ? 'text-slate-800' : 'text-slate-500'}`}>{label}</span>}
    </button>
);

interface BottomNavItemProps { active: boolean; onClick: () => void; icon: string; label: string; }
const BottomNavItem: React.FC<BottomNavItemProps> = ({ active, onClick, icon, label }) => (
    <button onClick={onClick} className={`flex flex-col items-center justify-center gap-1 transition-all ${active ? 'text-indigo-700' : 'text-slate-400'}`}>
        <i className={`fas ${icon} text-lg`}></i>
        <span className="text-[8px] font-black uppercase tracking-tighter">{label}</span>
    </button>
);

interface SceneryBtnProps { active: boolean; icon: string; label: string; onClick: () => void; }
const SceneryBtn: React.FC<SceneryBtnProps> = ({ active, icon, label, onClick }) => (
    <button onClick={onClick} className={`flex items-center gap-3 px-5 py-3 rounded-2xl transition-all border whitespace-nowrap shrink-0 ${active ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg scale-105' : 'bg-white/50 text-slate-600 border-white/20 hover:bg-white'}`}>
        <i className={`fas ${icon} text-sm`}></i>
        <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
    </button>
);

export default App;
