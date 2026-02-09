
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Transaction, AccountType, AccountProfile, AccountSet } from '../types';
import { searchTransactionsWithAI } from '../services/geminiService';
import { subscribeToAccountSets } from '../services/dbService';
import Logo from './Logo';
// @ts-ignore
import html2canvas from 'html2canvas';

interface Props {
  transactions: Transaction[];
  accountType: AccountType;
  fiscalYear: number;
  onEdit: (t: Transaction) => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
  currentProfile?: AccountProfile;
}

interface DailyReportItem {
  date: string;
  income: number;
  expense: number;
  transactions: Transaction[];
}

const TransactionList: React.FC<Props> = ({ transactions, accountType, onEdit, onNotify, fiscalYear, currentProfile }) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [viewStatus, setViewStatus] = useState<'Active' | 'nonActive'>('Active');
  const [viewMode, setViewMode] = useState<'list' | 'report' | 'yearly' | 'gallery'>('list'); 
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>(new Date().getMonth());
  const [accountSets, setAccountSets] = useState<AccountSet[]>([]);

  // AI Agentic States
  const [searchQuery, setSearchQuery] = useState('');
  const [isAiSearching, setIsAiSearching] = useState(false);
  const [aiResultIds, setAiResultIds] = useState<string[] | null>(null);
  const [agentMessage, setAgentMessage] = useState<string | null>(null);

  // --- REPORT & SHARING STATE ---
  const [showShareModal, setShowShareModal] = useState(false);
  const [reportStart, setReportStart] = useState('');
  const [reportEnd, setReportEnd] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  const showIncomeCol = filter === 'all' || filter === 'income';
  const showExpenseCol = filter === 'all' || filter === 'expense';

  const targetYearAD = fiscalYear - 543;

  useEffect(() => {
    const unsub = subscribeToAccountSets(setAccountSets);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (selectedMonth === 'all') {
        setReportStart(`${targetYearAD}-01-01`);
        setReportEnd(`${targetYearAD}-12-31`);
    } else {
        const year = targetYearAD;
        const month = selectedMonth; 
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        
        const f = (n: number) => n < 10 ? '0' + n : n;
        setReportStart(`${year}-${f(month + 1)}-01`);
        setReportEnd(`${year}-${f(month + 1)}-${f(lastDay.getDate())}`);
    }
  }, [selectedMonth, targetYearAD]);

  const currentCategories = useMemo(() => {
    const categories = accountSets
      .filter(s => {
        const matchesUser = s.userType === accountType;
        const matchesType = filter === 'all' || s.accountCategory === filter;
        return matchesUser && matchesType;
      })
      .map(s => s.name);
    return Array.from(new Set(categories)).sort();
  }, [accountSets, accountType, filter]);

  useEffect(() => {
    if (selectedCategory !== 'all' && !currentCategories.includes(selectedCategory)) {
        setSelectedCategory('all');
    }
  }, [currentCategories, selectedCategory]);

  const handleAiSearch = async () => {
    if (!searchQuery.trim()) {
      setAiResultIds(null);
      setAgentMessage(null);
      return;
    }

    setIsAiSearching(true);
    const contextTransactions = transactions.filter(t => 
      t.userType === accountType && 
      (t.status || 'Active') !== 'nonActive'
    );

    const result = await searchTransactionsWithAI(contextTransactions, searchQuery);
    setAiResultIds(result.ids);
    setAgentMessage(result.message || null);
    setIsAiSearching(false);

    if (result.ids.length === 0) {
        onNotify("Agent: ไม่พบข้อมูลที่ตรงตามความต้องการครับ", "info");
    } else {
        if (result.message) {
            onNotify(`Agent: ${result.message}`, "success");
        } else {
            onNotify(`Agent: พบ ${result.ids.length} รายการที่เกี่ยวข้องครับ`, "success");
        }
    }
  };

  const clearSearch = () => {
    setSearchQuery('');
    setAiResultIds(null);
    setAgentMessage(null);
  };

  const getUserTypeLabel = (t: string) => {
    const map: Record<string, string> = {
      monk: 'พระภิกษุ',
      temple: 'วัด/สำนักสงฆ์',
      personal: 'บุคคลทั่วไป (Personal)',
      household: 'ครัวเรือน (Household)',
      shop: 'ร้านค้า'
    };
    return map[t] || t;
  };

  const thaiMonths = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      if (aiResultIds !== null) {
          return aiResultIds.includes(t.id);
      }
      const matchesType = filter === 'all' || t.type === filter;
      const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory;
      const matchesUserType = t.userType === accountType;
      const itemStatus = t.status || 'Active';
      const matchesStatus = itemStatus === viewStatus;
      const matchesYear = t.date.startsWith(String(targetYearAD));

      const d = new Date(t.date);
      const matchesMonth = selectedMonth === 'all' || d.getMonth() === selectedMonth;

      return matchesType && matchesCategory && matchesUserType && matchesStatus && matchesYear && matchesMonth;
    });
  }, [transactions, aiResultIds, filter, selectedCategory, accountType, viewStatus, targetYearAD, selectedMonth]);

  const reportTransactions = useMemo(() => {
     if (!reportStart || !reportEnd) return [];
     return transactions.filter(t => {
         if (aiResultIds !== null && !aiResultIds.includes(t.id)) {
            return false;
         }
         const matchesUserType = t.userType === accountType;
         const matchesStatus = (t.status || 'Active') === 'Active';
         const inRange = t.date >= reportStart && t.date <= reportEnd;
         const matchesType = filter === 'all' || t.type === filter;
         const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory;
         return matchesUserType && matchesStatus && inRange && matchesType && matchesCategory;
     }).sort((a, b) => a.date.localeCompare(b.date));
  }, [transactions, accountType, reportStart, reportEnd, filter, selectedCategory, aiResultIds]);

  const groupedByCategory = useMemo(() => {
    const groups: Record<string, { transactions: Transaction[], totalIn: number, totalOut: number }> = {};
    filteredTransactions.forEach(t => {
        const cat = t.category || 'Uncategorized';
        if (!groups[cat]) groups[cat] = { transactions: [], totalIn: 0, totalOut: 0 };
        groups[cat].transactions.push(t);
        if (t.type === 'income') groups[cat].totalIn += t.amount;
        else groups[cat].totalOut += t.amount;
    });
    return Object.keys(groups).sort().map(cat => ({
        category: cat,
        ...groups[cat]
    }));
  }, [filteredTransactions]);

  const groupedReportByCategory = useMemo(() => {
      const groups: Record<string, { transactions: Transaction[], totalIn: number, totalOut: number }> = {};
      reportTransactions.forEach(t => {
          const cat = t.category || 'Uncategorized';
          if (!groups[cat]) groups[cat] = { transactions: [], totalIn: 0, totalOut: 0 };
          groups[cat].transactions.push(t);
          if (t.type === 'income') groups[cat].totalIn += t.amount;
          else groups[cat].totalOut += t.amount;
      });
      return Object.keys(groups).sort().map(cat => ({
          category: cat,
          ...groups[cat]
      }));
  }, [reportTransactions]);

  const dailyReportTransactions = useMemo(() => {
      const dailyMap = reportTransactions.reduce((acc, t) => {
          const date = t.date;
          if (!acc[date]) acc[date] = { date, income: 0, expense: 0, transactions: [] };
          if (t.type === 'income') acc[date].income += t.amount;
          else acc[date].expense += t.amount;
          acc[date].transactions.push(t);
          return acc;
      }, {} as Record<string, DailyReportItem>);
      return (Object.values(dailyMap) as DailyReportItem[]).sort((a, b) => a.date.localeCompare(b.date));
  }, [reportTransactions]);

  const galleryGroupedByMonth = useMemo(() => {
    const items = filteredTransactions.filter(t => t.documentImage || t.actionImage);
    const groups: Record<string, Transaction[]> = {};
    items.forEach(t => {
      const d = new Date(t.date);
      const key = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return Object.keys(groups).sort((a, b) => b.localeCompare(a)).map(key => {
      const [year, month] = key.split('-').map(Number);
      return {
        monthName: thaiMonths[month - 1],
        yearBE: year + 543,
        transactions: groups[key].sort((a, b) => b.date.localeCompare(a.date))
      };
    });
  }, [filteredTransactions]);

  const reportIncome = reportTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const reportExpense = reportTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const reportBalance = reportIncome - reportExpense;

  const yearlyReportData = useMemo(() => {
    const data = thaiMonths.map((m, i) => ({ 
        month: m, 
        monthNum: i + 1, // เพิ่มลำดับที่ของเดือน
        income: 0, 
        expense: 0, 
        balance: 0,
        incomeCount: 0,
        expenseCount: 0 
    }));
    const sourceData = aiResultIds !== null ? filteredTransactions : transactions;

    sourceData.forEach(t => {
       const isYearMatch = t.date.startsWith(String(targetYearAD));
       const isAccountMatch = t.userType === accountType;
       const isStatusMatch = (t.status || 'Active') === viewStatus;
       const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory;
       const shouldUse = aiResultIds !== null ? true : (isYearMatch && isAccountMatch && isStatusMatch && matchesCategory);

       if (shouldUse) {
          const d = new Date(t.date);
          if (!isNaN(d.getTime())) {
            const monthIdx = d.getMonth();
            if (t.type === 'income') {
                data[monthIdx].income += t.amount;
                data[monthIdx].incomeCount += 1;
            }
            else if (t.type === 'expense') {
                data[monthIdx].expense += t.amount;
                data[monthIdx].expenseCount += 1;
            }
          }
       }
    });

    data.forEach(d => d.balance = d.income - d.expense);
    
    // กรองเอาเฉพาะเดือนที่มีข้อมูลรายการรับหรือจ่ายเท่านั้น
    return data.filter(d => d.incomeCount > 0 || d.expenseCount > 0);
  }, [transactions, accountType, viewStatus, targetYearAD, aiResultIds, filteredTransactions, selectedCategory]);

  const totalYearlyIncome = yearlyReportData.reduce((sum, d) => sum + d.income, 0);
  const totalYearlyExpense = yearlyReportData.reduce((sum, d) => sum + d.expense, 0);
  const totalYearlyBalance = totalYearlyIncome - totalYearlyExpense;
  const totalYearlyIncomeCount = yearlyReportData.reduce((sum, d) => sum + d.incomeCount, 0);
  const totalYearlyExpenseCount = yearlyReportData.reduce((sum, d) => sum + d.expenseCount, 0);

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) {
        onNotify("ไม่พบข้อมูลสำหรับส่งออก", "info");
        return;
    }
    const headers = ["Date", "Time", "Type (ประเภท)", "Category (หมวด)", "Description (รายการ)", "Amount (จำนวนเงิน)", "User Type", "Status"];
    const csvRows = filteredTransactions.map(t => {
        const dateStr = t.date;
        const timeStr = new Date(t.timestamp).toLocaleTimeString('th-TH');
        const typeStr = t.type === 'income' ? 'รายรับ' : 'รายจ่าย';
        const catStr = t.category.replace(/"/g, '""');
        const descStr = (t.description || "").replace(/"/g, '""');
        const amtStr = t.amount.toString();
        const userStr = t.userType;
        const statusStr = t.status || 'Active';
        return `"${dateStr}","${timeStr}","${typeStr}","${catStr}","${descStr}","${amtStr}","${userStr}","${statusStr}"`;
    });
    const csvString = "\uFEFF" + [headers.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Naibunchi_Export_${fiscalYear}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify("ส่งออกไฟล์ CSV เรียบร้อยแล้ว", "success");
  };

  const handleShareReport = async (share: boolean) => {
    if (!reportRef.current) return;
    setIsExporting(true);
    try {
        await new Promise(r => setTimeout(r, 1000)); // Delay to ensure all dynamic images loaded
        const canvas = await html2canvas(reportRef.current, {
            scale: 2,
            backgroundColor: '#ffffff',
            useCORS: true,
            logging: false,
            allowTaint: true
        });
        const imageBlob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png', 0.95));
        if (!imageBlob) throw new Error("Canvas to Blob failed");
        let fileName = `NBC_Report_${currentProfile?.profileName}_${new Date().getTime()}.png`;
        
        if (share && navigator.share) {
             const file = new File([imageBlob], fileName, { type: 'image/png' });
             if (navigator.canShare && navigator.canShare({ files: [file] })) {
                 await navigator.share({
                     title: 'รายงานบัญชี Naibunchi',
                     text: `รายงานสรุปบัญชี - ${currentProfile?.profileName}`,
                     files: [file]
                 });
                 onNotify("แชร์รายงานสำเร็จ", "success");
             } else {
                 throw new Error("Sharing not supported");
             }
        } else {
             const link = document.createElement('a');
             link.href = URL.createObjectURL(imageBlob);
             link.download = fileName;
             link.click();
             onNotify("บันทึกรูปภาพเรียบร้อย", "success");
        }
    } catch (e) {
        console.error("Export Error", e);
        onNotify("ไม่สามารถส่งออกรายงานได้", "error");
    } finally {
        setIsExporting(false);
    }
  };

  const dailyReportDataUI = (Object.values(filteredTransactions.reduce((acc, t) => {
    const date = t.date;
    if (!acc[date]) {
      acc[date] = { date, income: 0, expense: 0, transactions: [] };
    }
    if (t.type === 'income') acc[date].income += t.amount;
    if (t.type === 'expense') acc[date].expense += t.amount;
    acc[date].transactions.push(t);
    return acc;
  }, {} as Record<string, DailyReportItem>)) as DailyReportItem[])
  .sort((a, b) => b.date.localeCompare(a.date));

  const totalFilteredIncome = filteredTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
  const totalFilteredExpense = filteredTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const netFiltered = totalFilteredIncome - totalFilteredExpense;

  const glassContainer = "bg-white/40 backdrop-blur-xl rounded-xl shadow-sm border border-white/50";

  return (
    <div className="space-y-4 pb-20 relative scroll-smooth">
      
      {/* STICKY HEADER SECTION */}
      <div className="sticky top-0 z-[40] -mx-4 px-4 pt-1 pb-4 bg-white/10 backdrop-blur-2xl border-b border-white/20 shadow-md space-y-4">
          {/* AI Agentic Bar */}
          <div className={`${glassContainer} p-2 flex items-center gap-2 shadow-inner`}>
             <div className="flex-1 relative">
                <input 
                    type="text" 
                    placeholder="AI Agentic: ลองสั่ง 'สรุปค่าอาหารเดือนนี้' หรือ 'หาบิลน้ำไฟล่าสุด'..." 
                    className="w-full pl-9 pr-8 py-2 rounded-lg bg-white/50 border border-white/40 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none placeholder-gray-500"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
                />
                <i className="fas fa-wand-magic-sparkles absolute left-3 top-2.5 text-indigo-500 text-sm animate-pulse"></i>
                {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-2 top-2 text-gray-400 hover:text-gray-600">
                        <i className="fas fa-times-circle"></i>
                    </button>
                )}
             </div>
             <button onClick={handleAiSearch} disabled={isAiSearching} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm transition-all flex items-center gap-2">
                {isAiSearching ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-brain"></i>}
                <span className="hidden sm:inline">AI Agentic</span>
             </button>
             {(searchQuery || aiResultIds !== null) && (
                <button onClick={clearSearch} className="bg-gray-100 hover:bg-gray-200 text-gray-600 border border-gray-300 px-3 py-2 rounded-lg text-sm font-bold shadow-sm transition-all flex items-center gap-2">
                    <i className="fas fa-eraser text-red-500"></i>
                    <span className="hidden sm:inline">ล้าง</span>
                </button>
             )}
          </div>

          {(aiResultIds !== null || agentMessage) && (
             <div className="bg-indigo-50/80 border border-indigo-100 px-4 py-3 rounded-xl flex flex-col gap-2 animate-fade-in shadow-sm">
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-indigo-800 uppercase tracking-widest flex items-center gap-1.5">
                        <i className="fas fa-check-circle"></i>
                        Agent Active
                    </span>
                    <span className="text-[10px] font-bold text-gray-400">Match: {filteredTransactions.length} items</span>
                 </div>
                 {agentMessage && (
                     <div className="text-xs text-gray-700 font-medium leading-relaxed bg-white/40 p-2 rounded-lg border border-white/50">
                        {agentMessage}
                     </div>
                 )}
             </div>
          )}

          {/* Controls Section */}
          <div className="flex flex-wrap gap-2 items-center">
            {viewMode !== 'yearly' && (
                <div className={`${glassContainer} px-2 py-1.5 flex items-center gap-1`}>
                    <i className="fas fa-calendar-alt text-indigo-500 text-xs ml-1"></i>
                    <select
                        value={selectedMonth}
                        onChange={(e) => setSelectedMonth(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                        className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer border-none p-1 pr-6 focus:ring-0 w-28 sm:w-auto"
                    >
                        <option value="all">ทั้งปี ({fiscalYear})</option>
                        {thaiMonths.map((m, i) => (
                            <option key={i} value={i}>{m}</option>
                        ))}
                    </select>
                </div>
            )}

            <button 
                onClick={() => setViewStatus(viewStatus === 'Active' ? 'nonActive' : 'Active')}
                className={`${glassContainer} px-3 py-1.5 flex items-center justify-center gap-2 text-xs font-bold transition-all hover:bg-white/60 active:scale-95 ${viewStatus === 'Active' ? 'text-gray-700' : 'bg-red-50/50 text-red-600 border-red-200'}`}
            >
                <i className={`fas ${viewStatus === 'Active' ? 'fa-archive' : 'fa-box-open'}`}></i>
                <span className="hidden sm:inline">{viewStatus === 'Active' ? 'Archive' : 'Active'}</span>
            </button>

            <div className="w-px h-6 bg-gray-400/20 mx-1 hidden sm:block"></div>

            <div className={`${glassContainer} p-0.5 flex gap-0.5`}>
                <button onClick={() => setViewMode('list')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'list' ? 'bg-indigo-600/90 text-white shadow-sm' : 'text-gray-500 hover:bg-white/40 hover:text-indigo-600'}`}>
                    <i className="fas fa-list-ul"></i>
                    <span className="hidden sm:inline">รายละเอียด</span>
                </button>
                <button onClick={() => setViewMode('report')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'report' ? 'bg-indigo-600/90 text-white shadow-sm' : 'text-gray-500 hover:bg-white/40 hover:text-indigo-600'}`}>
                    <i className="fas fa-table"></i>
                    <span className="hidden sm:inline">รายวัน</span>
                </button>
                <button onClick={() => setViewMode('gallery')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'gallery' ? 'bg-indigo-600/90 text-white shadow-sm' : 'text-gray-500 hover:bg-white/40 hover:text-indigo-600'}`}>
                    <i className="fas fa-images"></i>
                    <span className="hidden sm:inline">รูปภาพ</span>
                </button>
                <button onClick={() => setViewMode('yearly')} className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'yearly' ? 'bg-amber-600/90 text-white shadow-sm' : 'text-gray-500 hover:bg-white/40 hover:text-amber-600'}`}>
                    <i className="fas fa-calendar-alt"></i>
                    <span className="hidden sm:inline">รายปี</span>
                </button>
            </div>

            <button onClick={() => setShowShareModal(true)} className="bg-teal-600/90 hover:bg-teal-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all flex items-center gap-2 ml-auto sm:ml-2">
                <i className="fas fa-share-square"></i>
                <span className="hidden sm:inline">แชร์รายงาน</span>
            </button>

            <button onClick={handleExportCSV} className="bg-emerald-600/90 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all flex items-center gap-2 sm:ml-2" title="Export to CSV">
                <i className="fas fa-file-csv"></i>
                <span className="hidden sm:inline">CSV</span>
            </button>

            {viewMode !== 'yearly' && (
                <div className="flex items-center gap-2 ml-auto">
                    <div className={`${glassContainer} px-2 py-1.5 flex items-center gap-1.5 shadow-sm`}>
                        <i className="fas fa-tag text-indigo-400 text-[10px] ml-1"></i>
                        <select
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="bg-transparent text-xs font-bold text-gray-700 outline-none cursor-pointer border-none p-0 pr-6 focus:ring-0 max-w-[100px] sm:max-w-[140px] truncate"
                        >
                            <option value="all">ทุกหมวด (All)</option>
                            {currentCategories.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                    </div>

                    <div className={`${glassContainer} p-0.5 flex gap-0.5`}>
                        <button onClick={() => setFilter('all')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${filter === 'all' ? 'bg-gray-700/90 text-white shadow-sm' : 'text-gray-500 hover:bg-white/40'}`}>All</button>
                        <button onClick={() => setFilter('income')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${filter === 'income' ? 'bg-green-600/90 text-white shadow-sm' : 'text-gray-500 hover:bg-green-50/40 hover:text-green-700'}`}>In</button>
                        <button onClick={() => setFilter('expense')} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${filter === 'expense' ? 'bg-red-600/90 text-white shadow-sm' : 'text-gray-500 hover:bg-red-50/40 hover:text-red-700'}`}>Ex</button>
                    </div>
                </div>
            )}
          </div>

          {/* Account Summary Bar */}
          {viewMode !== 'yearly' && (
            <div className="flex justify-end w-full">
                <div className="bg-white/60 backdrop-blur-md border border-white/60 rounded-full pl-4 pr-6 py-2 shadow-lg flex items-center gap-4 sm:gap-6 transition-all duration-300">
                    <div className="flex items-center gap-1.5 bg-gray-700/10 px-3 py-1 rounded-full border border-gray-700/5">
                        <i className="fas fa-chart-line text-[10px] text-gray-600"></i>
                        <span className="text-[10px] font-black text-gray-600 uppercase tracking-tighter">
                            {selectedCategory === 'all' ? 'สรุปยอดบัญชี' : `สรุปหมวด: ${selectedCategory}`}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">In</span>
                        <span className="text-sm font-black text-green-700">
                          {totalFilteredIncome > 0 ? `฿${totalFilteredIncome.toLocaleString()}` : ''}
                        </span>
                    </div>
                    <div className="h-3 w-[1px] bg-gray-300/50"></div>
                    <div className="flex items-center gap-2">
                        <span className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">Ex</span>
                        <span className="text-sm font-black text-red-700">
                          {totalFilteredExpense > 0 ? `฿${totalFilteredExpense.toLocaleString()}` : ''}
                        </span>
                    </div>
                    {filter === 'all' && (
                        <>
                            <div className="h-3 w-[1px] bg-gray-300/50"></div>
                            <div className="flex items-center gap-2">
                                <span className="text-[9px] font-black text-gray-400 uppercase tracking-tighter">Net</span>
                                <span className={`text-sm font-black ${netFiltered >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                                    {netFiltered !== 0 ? `฿${netFiltered.toLocaleString()}` : ''}
                                </span>
                            </div>
                        </>
                    )}
                </div>
            </div>
          )}
      </div>

      {/* CONTENT AREA */}
      <div className="pt-2 scroll-smooth">
          {viewMode === 'list' && (
            <div className="space-y-4">
              {groupedByCategory.map(group => (
                <div key={group.category}>
                  <div className="flex items-center gap-2 mb-2 mt-2 sticky top-0 lg:top-[12px] z-10 py-1">
                    <div className="bg-white/80 backdrop-blur-md px-3 py-1 rounded-full shadow-sm border border-white/50 flex items-center gap-2">
                        <span className="text-orange-900 text-[10px] font-black uppercase flex items-center gap-1">
                            <i className="fas fa-tag text-[9px] opacity-70"></i>
                            {group.category}
                        </span>
                        <div className="h-3 w-px bg-gray-300 mx-1"></div>
                        <div className="flex items-center gap-2 text-[10px] font-bold">
                            {showIncomeCol && group.totalIn > 0 && <span className="text-green-700">รับ: {group.totalIn.toLocaleString()}</span>}
                            {showExpenseCol && group.totalOut > 0 && <span className="text-red-700">จ่าย: {group.totalOut.toLocaleString()}</span>}
                            {filter === 'all' && (group.totalIn - group.totalOut) !== 0 && (
                                 <span className={`font-black ${group.totalIn - group.totalOut >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                                    รวม: {(group.totalIn - group.totalOut).toLocaleString()}
                                 </span>
                            )}
                        </div>
                    </div>
                    <div className="h-px bg-white/40 flex-1"></div>
                  </div>

                  <div className="space-y-1.5">
                    {group.transactions.sort((a, b) => b.timestamp - a.timestamp).map(t => (
                      <div key={t.id} className={`bg-white/40 backdrop-blur-sm px-3 py-2.5 rounded-xl shadow-sm border border-white/40 flex items-center gap-3 group transition-all hover:bg-white/60 ${t.status === 'nonActive' ? 'opacity-75 grayscale border-red-200/50' : ''}`}>
                        <div className="text-[10px] font-bold text-purple-600 w-16 shrink-0 leading-tight">
                            {new Date(t.date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}
                        </div>
                        {(t.documentImage || t.actionImage) && (
                            <div className="flex gap-1 shrink-0">
                                {t.documentImage && (
                                    <button onClick={() => setSelectedImage(t.documentImage!)} className="w-10 h-10 rounded-lg overflow-hidden border border-white/60 shadow-sm transform hover:scale-105 transition-transform">
                                        <img src={t.documentImage} className="w-full h-full object-cover" alt="Doc" crossOrigin="anonymous" />
                                    </button>
                                )}
                                {t.actionImage && (
                                    <button onClick={() => setSelectedImage(t.actionImage!)} className="w-10 h-10 rounded-lg overflow-hidden border border-white/60 shadow-sm transform hover:scale-105 transition-transform">
                                        <img src={t.actionImage} className="w-full h-full object-cover" alt="Act" crossOrigin="anonymous" />
                                    </button>
                                )}
                            </div>
                        )}
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${t.type === 'income' ? 'bg-green-500' : 'bg-red-500'}`}></span>
                            <p className="text-xs sm:text-sm text-gray-800 font-medium truncate">{t.description || '-'}</p>
                        </div>
                        <div className={`text-right font-bold text-sm shrink-0 w-20 ${t.type === 'income' ? 'text-green-700' : 'text-red-700'}`}>
                            {t.type === 'income' ? '+' : '-'} {t.amount.toLocaleString()}
                        </div>
                        <button onClick={() => onEdit(t)} className="text-blue-500 hover:text-blue-700 w-6 h-6 flex items-center justify-center rounded-full hover:bg-blue-50/50 transition-colors">
                          <i className="fas fa-pen text-[10px]"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {viewMode === 'report' && (
            <div className={`${glassContainer} overflow-hidden shadow-xl`}>
              <div className="overflow-x-auto scroll-smooth">
                 <table className="min-w-full divide-y divide-gray-200/30">
                    <thead className="bg-white/40">
                      <tr>
                        <th className="px-1 py-2 text-left text-[10px] font-bold text-gray-600 uppercase tracking-wider w-14 pl-3">เวลา</th>
                        <th className="px-1 py-2 text-left text-[10px] font-bold text-gray-600 uppercase tracking-wider w-36">หมวด</th>
                        <th className="px-1 py-2 text-left text-[10px] font-bold text-gray-600 uppercase tracking-wider">รายการ</th>
                        {showIncomeCol && <th className="px-1 py-2 text-right text-[10px] font-bold text-green-700 uppercase tracking-wider w-16">รับ</th>}
                        {showExpenseCol && <th className="px-1 py-2 text-right text-[10px] font-bold text-red-700 uppercase tracking-wider w-16">จ่าย</th>}
                        <th className="px-1 py-2 text-center text-[10px] font-bold text-gray-600 uppercase tracking-wider w-12">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100/30">
                       {dailyReportDataUI.map((day) => (
                        <React.Fragment key={day.date}>
                            <tr className="bg-white/50 border-t border-white/40">
                               <td className="px-1 py-1.5 whitespace-nowrap text-xs font-bold text-purple-600 pl-3" colSpan={3}>
                                  {new Date(day.date).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: '2-digit' })}
                               </td>
                               {showIncomeCol && <td className="px-1 py-1.5 text-right font-bold text-green-800 bg-green-50/30">{day.income > 0 ? `+${day.income.toLocaleString()}` : ''}</td>}
                               {showExpenseCol && <td className="px-1 py-1.5 text-right font-bold text-red-800 bg-red-50/30">{day.expense > 0 ? `-${day.expense.toLocaleString()}` : ''}</td>}
                               <td></td>
                            </tr>
                            {day.transactions.map(t => (
                                <tr key={t.id} className="hover:bg-white/40 transition-colors border-b border-gray-50/20 last:border-none">
                                    <td className="px-1 py-1.5 text-[10px] text-gray-500 pl-3">{new Date(t.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</td>
                                    <td className="px-1 py-1.5 text-[10px] text-gray-500"><span className="bg-white/60 px-1.5 py-0.5 rounded-md border border-white/40 inline-block truncate max-w-[120px]">{t.category}</span></td>
                                    <td className="px-1 py-1.5 text-xs text-gray-800 flex items-center gap-1.5">
                                        {t.description || '-'}
                                        {(t.documentImage || t.actionImage) && (
                                            <div className="flex gap-0.5">
                                                {t.documentImage && <button onClick={() => setSelectedImage(t.documentImage!)} className="text-[10px] text-indigo-500"><i className="fas fa-file-image"></i></button>}
                                                {t.actionImage && <button onClick={() => setSelectedImage(t.actionImage!)} className="text-[10px] text-amber-500"><i className="fas fa-camera"></i></button>}
                                            </div>
                                        )}
                                    </td>
                                    {showIncomeCol && <td className="px-1 py-1.5 text-xs text-right text-green-700 font-medium">{t.type === 'income' ? t.amount.toLocaleString() : ''}</td>}
                                    {showExpenseCol && <td className="px-1 py-1.5 text-xs text-right text-red-700 font-medium">{t.type === 'expense' ? t.amount.toLocaleString() : ''}</td>}
                                    <td className="px-1 py-1.5 text-center"><button onClick={() => onEdit(t)} className="text-blue-600 hover:text-blue-800"><i className="fas fa-pen text-[10px]"></i></button></td>
                                </tr>
                            ))}
                        </React.Fragment>
                       ))}
                    </tbody>
                 </table>
              </div>
            </div>
          )}

          {viewMode === 'gallery' && (
            <div className="space-y-8 scroll-smooth">
              {galleryGroupedByMonth.length === 0 ? (
                <div className={`${glassContainer} p-12 text-center text-gray-500 italic`}>
                   <i className="fas fa-images text-4xl mb-4 opacity-20 block"></i>
                   ไม่พบข้อมูลที่มีรูปภาพแนบในตัวเลือกปัจจุบัน
                </div>
              ) : (
                galleryGroupedByMonth.map(group => (
                  <div key={`${group.monthName}-${group.yearBE}`} className="space-y-4">
                     <div className="flex items-center gap-4 sticky top-0 lg:top-[12px] z-20 py-2">
                        <div className="bg-indigo-600/90 backdrop-blur-md text-white px-5 py-2 rounded-full shadow-lg border border-indigo-400 font-black text-sm flex items-center gap-2">
                            <i className="fas fa-calendar-alt"></i>
                            {group.monthName} {group.yearBE}
                            <span className="bg-white/20 px-2 py-0.5 rounded-md text-[10px]">{group.transactions.length} รายการ</span>
                        </div>
                        <div className="h-px bg-indigo-200/50 flex-1"></div>
                     </div>

                     <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-4">
                        {group.transactions.map(t => (
                          <div key={t.id} className="bg-white/60 backdrop-blur-md rounded-2xl shadow-lg border border-white/60 overflow-hidden flex flex-col group hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
                             <div className="relative aspect-square bg-gray-200 overflow-hidden flex gap-0.5">
                                 {t.documentImage && (
                                    <div className="flex-1 relative overflow-hidden cursor-pointer" onClick={() => setSelectedImage(t.documentImage!)}>
                                       <img src={t.documentImage} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" alt="Receipt" crossOrigin="anonymous" />
                                       <div className="absolute bottom-1 left-1 bg-indigo-600/80 text-white text-[7px] font-black px-1 py-0.5 rounded backdrop-blur-sm">ใบเสร็จ</div>
                                    </div>
                                 )}
                                 {t.actionImage && (
                                    <div className="flex-1 relative overflow-hidden cursor-pointer" onClick={() => setSelectedImage(t.actionImage!)}>
                                       <img src={t.actionImage} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" alt="Activity" crossOrigin="anonymous" />
                                       <div className="absolute bottom-1 right-1 bg-amber-600/80 text-white text-[7px] font-black px-1 py-0.5 rounded backdrop-blur-sm">กิจกรรม</div>
                                    </div>
                                 )}
                                 <div className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest shadow backdrop-blur-md border border-white/30 ${t.type === 'income' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
                                    {t.type === 'income' ? 'รายรับ' : 'รายจ่าย'}
                                 </div>
                                 <div className="absolute top-2 right-2 flex flex-col gap-1">
                                    <button onClick={() => onEdit(t)} className="bg-white/90 text-indigo-600 w-7 h-7 rounded-full shadow flex items-center justify-center hover:bg-indigo-600 hover:text-white transition-all transform hover:scale-110">
                                       <i className="fas fa-pen text-[9px]"></i>
                                    </button>
                                 </div>
                             </div>

                             <div className="p-3 space-y-2 flex-1 flex flex-col">
                                <div className="flex justify-between items-start gap-1">
                                   <p className="text-[10px] font-black text-gray-800 line-clamp-2 leading-tight flex-1 h-6">{t.description || <span className="text-gray-400 font-normal italic">- ไม่มีรายละเอียด -</span>}</p>
                                </div>
                                <div className="flex items-center justify-between gap-1">
                                   <span className={`text-[12px] font-black whitespace-nowrap ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                      {t.type === 'income' ? '+' : '-'} {t.amount.toLocaleString()}
                                   </span>
                                   <span className="bg-indigo-50 border border-indigo-100 text-[8px] px-1.5 py-0.5 rounded-md text-indigo-500 font-black truncate max-w-[70px] uppercase">{t.category}</span>
                                </div>
                                <div className="mt-auto pt-2 border-t border-gray-100/50 flex justify-between items-center text-[8px] text-gray-400 font-bold uppercase tracking-tighter">
                                   <span><i className="fas fa-calendar-day mr-1 text-purple-400"></i>{new Date(t.date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
                                   <span><i className="fas fa-clock mr-1 text-purple-400"></i>{new Date(t.timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>
                                </div>
                             </div>
                          </div>
                        ))}
                     </div>
                  </div>
                ))
              )}
            </div>
          )}

          {viewMode === 'yearly' && (
             <div className={`${glassContainer} overflow-hidden shadow-xl scroll-smooth`}>
                <div className="p-3 bg-amber-50/50 border-b border-amber-100 flex items-center gap-2 text-amber-900">
                   <i className="fas fa-balance-scale text-sm"></i>
                   <span className="font-bold text-xs">สรุปบัญชีประจำปี พ.ศ. {fiscalYear}</span>
                </div>
                <div className="overflow-x-auto">
                   <table className="min-w-full divide-y divide-gray-200/30">
                      <thead className="bg-white/40">
                         <tr>
                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">เดือน</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-green-700 uppercase tracking-wider">รายรับ (รายการ)</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-red-700 uppercase tracking-wider">รายจ่าย (รายการ)</th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">คงเหลือ</th>
                         </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100/30">
                         {yearlyReportData.map((data) => (
                            <tr key={data.month} className="hover:bg-white/40 transition-colors">
                               <td className="px-4 py-3 text-xs font-medium text-gray-700">{data.monthNum}. {data.month}</td>
                               <td className="px-4 py-3 text-right text-xs font-medium text-green-700">
                                 {data.income > 0 ? (
                                    <span className="flex items-center justify-end gap-1">
                                        <span className="font-bold">{data.income.toLocaleString()}</span>
                                        <span className="text-[9px] text-gray-400 font-bold">({data.incomeCount})</span>
                                    </span>
                                 ) : ''}
                               </td>
                               <td className="px-4 py-3 text-right text-xs font-medium text-red-700">
                                 {data.expense > 0 ? (
                                    <span className="flex items-center justify-end gap-1">
                                        <span className="font-bold">{data.expense.toLocaleString()}</span>
                                        <span className="text-[9px] text-gray-400 font-bold">({data.expenseCount})</span>
                                    </span>
                                 ) : ''}
                               </td>
                               <td className={`px-4 py-3 text-right text-xs font-bold ${data.balance >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
                                 {data.balance !== 0 ? data.balance.toLocaleString() : ''}
                               </td>
                            </tr>
                         ))}
                         {yearlyReportData.length === 0 && (
                            <tr>
                               <td colSpan={4} className="px-4 py-10 text-center text-gray-400 text-xs italic">ไม่พบข้อมูลสรุปรายปีสำหรับเงื่อนไขนี้</td>
                            </tr>
                         )}
                      </tbody>
                      <tfoot className="bg-amber-100/40 font-bold border-t border-amber-200/50">
                          <tr>
                             <td className="px-4 py-3 text-xs">รวมสุทธิ (Grand Total)</td>
                             <td className="px-4 py-3 text-right text-xs text-green-800">
                                 <div className="flex items-center justify-end gap-1">
                                    <span className="font-black">{totalYearlyIncome > 0 ? `+${totalYearlyIncome.toLocaleString()}` : ''}</span>
                                    {totalYearlyIncomeCount > 0 && <span className="text-[9px] font-bold">({totalYearlyIncomeCount})</span>}
                                 </div>
                             </td>
                             <td className="px-4 py-3 text-right text-xs text-red-800">
                                 <div className="flex items-center justify-end gap-1">
                                    <span className="font-black">{totalYearlyExpense > 0 ? `-${totalYearlyExpense.toLocaleString()}` : ''}</span>
                                    {totalYearlyExpenseCount > 0 && <span className="text-[9px] font-bold">({totalYearlyExpenseCount})</span>}
                                 </div>
                             </td>
                             <td className={`px-4 py-3 text-right text-xs ${totalYearlyBalance >= 0 ? 'text-blue-800' : 'text-orange-800'}`}>
                                {totalYearlyBalance !== 0 ? totalYearlyBalance.toLocaleString() : ''}
                             </td>
                          </tr>
                      </tfoot>
                   </table>
                </div>
             </div>
          )}
      </div>

      {/* SHARE MODAL - Updated to A4 Ratio & Compact Footer */}
      {showShareModal && (
        <div className="fixed inset-0 bg-gray-900/95 backdrop-blur-md z-[70] flex flex-col items-center justify-center p-4">
             <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
                 <div className="p-4 border-b flex justify-between items-center bg-gray-50 rounded-t-2xl shrink-0">
                     <h3 className="font-black text-gray-800 flex items-center gap-2 uppercase tracking-tighter text-sm">
                         <i className="fas fa-file-pdf text-red-600"></i>
                         หน้าพรีวิวรายงาน (A4 Portrait)
                     </h3>
                     <button onClick={() => setShowShareModal(false)} className="text-gray-400 hover:text-red-500"><i className="fas fa-times text-lg"></i></button>
                 </div>
                 
                 <div className="flex-1 overflow-auto p-4 bg-gray-200/50 scrollbar-hide scroll-smooth">
                     {/* The Target Content for html2canvas - Designed as A4 Page */}
                     <div 
                        ref={reportRef} 
                        className="bg-white p-10 shadow-sm mx-auto w-full max-w-[595px] min-h-[842px] text-gray-800 border border-gray-100 flex flex-col"
                        style={{ aspectRatio: '1 / 1.414' }}
                    >
                         
                         {/* Header Section */}
                         <div className="flex justify-between items-start mb-8 pb-4 border-b-2 border-slate-100">
                             <div className="space-y-3">
                                 <Logo size={48} showText={true} />
                                 <div className="mt-2">
                                     <p className="text-[8px] text-indigo-500 font-black uppercase tracking-[0.2em]">Profile Info</p>
                                     <h2 className="text-base font-black text-slate-800 uppercase leading-none">{currentProfile?.ownerName}</h2>
                                     <p className="text-[10px] text-slate-500 font-bold mt-1">
                                        <i className="fas fa-id-badge text-indigo-400 mr-1.5"></i>
                                        {currentProfile?.profileName} ({getUserTypeLabel(accountType)})
                                     </p>
                                 </div>
                             </div>
                             <div className="text-right flex flex-col items-end">
                                 <div className="bg-indigo-600 text-white text-[8px] font-black px-3 py-1 rounded-md uppercase tracking-widest shadow-sm">
                                     {viewMode === 'yearly' ? `Annual Summary ${fiscalYear}` : viewMode === 'gallery' ? `Gallery Image Statement` : `Transaction Statement`}
                                 </div>
                                 <p className="text-[8px] text-slate-400 font-bold mt-4 uppercase tracking-tighter opacity-70">
                                    REF: NBC-{currentProfile?.id}-{new Date().getTime().toString().slice(-4)}
                                 </p>
                                 <p className="text-[8px] text-slate-400 font-bold mt-1 uppercase tracking-tighter opacity-70">
                                    Date: {new Date().toLocaleDateString('th-TH')}
                                 </p>
                             </div>
                         </div>

                         {/* AI Agentic Info (If filtered) */}
                         {aiResultIds !== null && (
                            <div className="mb-6 bg-indigo-50/50 border border-indigo-200 rounded-xl p-3 flex gap-3 animate-fade-in">
                                <i className="fas fa-wand-magic-sparkles text-indigo-500 text-sm"></i>
                                <div>
                                    <p className="text-[9px] font-black text-indigo-900 uppercase tracking-widest leading-none">AI Agentic Filtered Results</p>
                                    <p className="text-[9px] text-indigo-700 font-bold mt-1">
                                        เงื่อนไข: "{searchQuery}"
                                    </p>
                                </div>
                            </div>
                         )}

                         {/* Body Content - Optimized for A4 View Modes */}
                         <div className="flex-1 space-y-4">
                             {viewMode === 'yearly' ? (
                                <div className="border border-slate-100 rounded-xl overflow-hidden shadow-sm">
                                    <table className="w-full text-[10px] border-collapse">
                                        <thead className="bg-slate-50 text-slate-600">
                                            <tr>
                                                <th className="py-2 pl-4 text-left font-black">MONTH</th>
                                                <th className="py-2 text-right font-black">INCOME</th>
                                                <th className="py-2 text-right font-black">EXPENSE</th>
                                                <th className="py-2 pr-4 text-right font-black">BALANCE</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50 font-medium text-slate-700">
                                            {yearlyReportData.map((d) => (
                                                <tr key={d.month}>
                                                    <td className="py-2 pl-4 font-bold">{d.monthNum}. {d.month}</td>
                                                    <td className="py-2 text-right text-emerald-600 font-bold">{d.income > 0 ? d.income.toLocaleString() : '-'}</td>
                                                    <td className="py-2 text-right text-rose-600 font-bold">{d.expense > 0 ? d.expense.toLocaleString() : '-'}</td>
                                                    <td className={`py-2 pr-4 text-right font-black ${d.balance >= 0 ? 'text-indigo-600' : 'text-orange-600'}`}>
                                                        {d.balance !== 0 ? d.balance.toLocaleString() : '-'}
                                                    </td>
                                                </tr>
                                            ))}
                                            {yearlyReportData.length === 0 && (
                                                <tr><td colSpan={4} className="py-10 text-center text-slate-400 italic">No yearly summary data available</td></tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                             ) : viewMode === 'report' ? (
                                dailyReportTransactions.map(day => (
                                    <div key={day.date} className="bg-slate-50/50 rounded-xl border border-slate-100 overflow-hidden mb-2">
                                        <div className="bg-slate-100/50 px-3 py-1.5 flex justify-between items-center border-b border-slate-200">
                                            <span className="text-[9px] font-black text-slate-600 uppercase">
                                                {new Date(day.date).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' })}
                                            </span>
                                            <span className="text-[8px] font-black text-slate-400">ยอดรวมประจำวัน: {(day.income - day.expense).toLocaleString()}</span>
                                        </div>
                                        <div className="p-2 space-y-1">
                                            {day.transactions.map(t => (
                                                <div key={t.id} className="flex items-center gap-3 text-[9px] py-1 border-b border-slate-100 last:border-none">
                                                    <span className="text-slate-400 font-mono w-10 shrink-0">{new Date(t.timestamp).toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit'})}</span>
                                                    <span className="text-[7px] bg-slate-100/80 text-slate-500 px-1 py-0.5 rounded border border-slate-200 font-black truncate max-w-[70px] shrink-0 uppercase">{t.category}</span>
                                                    <span className="flex-1 truncate font-medium text-slate-700">{t.description || '-'}</span>
                                                    <span className={`font-black ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                        {t.amount.toLocaleString()}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                             ) : viewMode === 'gallery' ? (
                                <div className="grid grid-cols-3 gap-3">
                                    {reportTransactions.filter(t => t.documentImage || t.actionImage).map(t => (
                                        <div key={t.id} className="bg-slate-50/50 rounded-lg border border-slate-100 p-1.5 flex flex-col gap-1.5 overflow-hidden">
                                            <div className="aspect-[4/3] relative flex gap-0.5 bg-slate-100 rounded overflow-hidden">
                                                {t.documentImage && <img src={t.documentImage} className="w-full h-full object-cover flex-1" crossOrigin="anonymous" />}
                                                {t.actionImage && <img src={t.actionImage} className="w-full h-full object-cover flex-1" crossOrigin="anonymous" />}
                                            </div>
                                            <div className="flex flex-col gap-0.5 px-0.5">
                                                <p className="text-[7px] font-black text-slate-800 leading-tight truncate">{t.description || t.category}</p>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-[6px] text-slate-400 font-bold">{new Date(t.date).toLocaleDateString('th-TH', {day:'2-digit', month:'2-digit'})}</span>
                                                    <span className={`text-[8px] font-black ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                        {t.amount.toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                    {reportTransactions.filter(t => t.documentImage || t.actionImage).length === 0 && (
                                        <p className="col-span-3 text-center text-slate-400 text-xs py-10 font-bold italic">ไม่พบรูปภาพในรายงานปัจจุบัน</p>
                                    )}
                                </div>
                             ) : (
                                groupedReportByCategory.map(group => (
                                    <div key={group.category} className="bg-white border border-slate-100 rounded-xl overflow-hidden mb-3 shadow-sm">
                                        <div className="bg-slate-50 px-3 py-1.5 flex justify-between items-center border-b border-slate-100">
                                            <span className="text-[9px] font-black text-slate-800 uppercase tracking-tight">
                                                <i className="fas fa-tag mr-2 opacity-50"></i>{group.category}
                                            </span>
                                            <div className="flex gap-4">
                                                {group.totalIn > 0 && <span className="text-[9px] font-black text-emerald-600">+{group.totalIn.toLocaleString()}</span>}
                                                {group.totalOut > 0 && <span className="text-[9px] font-black text-rose-600">-{group.totalOut.toLocaleString()}</span>}
                                            </div>
                                        </div>
                                        <div className="p-2.5">
                                            {group.transactions.map(t => (
                                                <div key={t.id} className="flex items-center gap-3 text-[9px] py-1 border-b border-dashed border-slate-100 last:border-none">
                                                    <div className="flex items-center text-slate-400 w-22 shrink-0 gap-1.5">
                                                        <span className="font-bold">{new Date(t.date).toLocaleDateString('th-TH', {day:'numeric', month:'short'})}</span>
                                                        <span className="text-[7px] font-mono opacity-80">{new Date(t.timestamp).toLocaleTimeString('th-TH', {hour:'2-digit', minute:'2-digit'})}</span>
                                                    </div>
                                                    <span className="flex-1 truncate text-slate-600 font-medium">{t.description || '-'}</span>
                                                    <span className={`font-black ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                        {t.amount.toLocaleString()}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))
                             )}
                         </div>

                         {/* COMPACT FOOTER SUMMARY */}
                         <div className="mt-8 pt-6 border-t-2 border-slate-50">
                             <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 flex items-center justify-between shadow-inner">
                                 <div className="space-y-3">
                                     <div className="space-y-1">
                                         <p className="text-[8px] font-black text-slate-400 uppercase tracking-[0.2em]">Reporting Period</p>
                                         <p className="text-[10px] font-black text-slate-800">
                                            {new Date(reportStart).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })} - {new Date(reportEnd).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
                                         </p>
                                     </div>
                                     <div className="pt-2">
                                         <p className="text-[8px] font-black text-indigo-500 uppercase tracking-widest">Digital Verified Signature</p>
                                         <p className="text-[9px] font-black text-slate-600 mt-0.5">{currentProfile?.ownerName}</p>
                                     </div>
                                 </div>

                                 <div className="flex gap-8">
                                     <div className="text-right">
                                         <p className="text-[8px] font-black text-slate-400 uppercase mb-1">Total Income</p>
                                         <p className="text-lg font-black text-emerald-600 tracking-tight">฿{reportIncome.toLocaleString()}</p>
                                     </div>
                                     <div className="w-px h-10 bg-slate-200"></div>
                                     <div className="text-right">
                                         <p className="text-[8px] font-black text-slate-400 uppercase mb-1">Total Expense</p>
                                         <p className="text-lg font-black text-rose-600 tracking-tight">฿{reportExpense.toLocaleString()}</p>
                                     </div>
                                     <div className="w-px h-10 bg-slate-200"></div>
                                     <div className="text-right">
                                         <p className="text-[8px] font-black text-slate-400 uppercase mb-1">Net Balance</p>
                                         <p className={`text-xl font-black tracking-tighter ${reportBalance >= 0 ? 'text-indigo-600' : 'text-orange-600'}`}>
                                             ฿{reportBalance.toLocaleString()}
                                         </p>
                                     </div>
                                 </div>
                             </div>
                             
                             <div className="flex justify-between items-center mt-8 px-2">
                                <div className="flex items-center gap-3">
                                    <Logo size={24} />
                                    <span className="text-[8px] font-black text-slate-300 uppercase tracking-[0.5em]">Naibunchi Digital Platform</span>
                                </div>
                                <span className="text-[7px] text-slate-400 font-bold italic opacity-60">Verified Security Ledger System</span>
                             </div>
                         </div>
                     </div>
                 </div>

                 {/* Action Buttons */}
                 <div className="p-5 bg-white border-t rounded-b-2xl flex gap-4 shrink-0 shadow-lg">
                      <button onClick={() => handleShareReport(true)} disabled={isExporting} className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-black py-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-3 active:scale-95 text-xs uppercase tracking-widest">
                         {isExporting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-paper-plane"></i>}แชร์ไปยังโซเชียล
                      </button>
                      <button onClick={() => handleShareReport(false)} disabled={isExporting} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black py-4 rounded-xl border border-slate-200 transition-all flex items-center justify-center gap-3 active:scale-95 text-xs uppercase tracking-widest">
                         <i className="fas fa-download"></i>บันทึกลงเครื่อง
                      </button>
                 </div>
             </div>
        </div>
      )}

      {selectedImage && (
        <div className="fixed inset-0 bg-gray-900/90 backdrop-blur-md z-[100] flex flex-col items-center justify-center p-4 scroll-smooth">
          <div className="relative max-w-4xl w-full bg-white/10 rounded-2xl overflow-hidden shadow-2xl border border-white/20">
            <button onClick={() => setSelectedImage(null)} className="absolute top-4 right-4 bg-white/20 hover:bg-red-500 text-white w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-all z-10">
                <i className="fas fa-times text-xl"></i>
            </button>
            <img src={selectedImage} alt="Preview" className="w-full h-auto max-h-[85vh] object-contain mx-auto" crossOrigin="anonymous" />
            <div className="p-4 bg-white/20 backdrop-blur-md text-white text-center text-xs font-bold uppercase tracking-widest">
                หลักฐานแนบธุรกรรม - NAIBUNCHI
            </div>
          </div>
          <button onClick={() => setSelectedImage(null)} className="mt-6 text-white/60 hover:text-white flex items-center gap-2 transition-colors uppercase text-[10px] font-black tracking-widest">
            <i className="fas fa-chevron-left"></i> กลับไปยังรายการ
          </button>
        </div>
      )}
    </div>
  );
};

export default TransactionList;
