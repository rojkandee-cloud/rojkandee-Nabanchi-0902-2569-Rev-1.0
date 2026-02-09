
import React, { useState, useMemo } from 'react';
import { Transaction, AccountType, AccountProfile } from '../types';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, ComposedChart, Line, LabelList } from 'recharts';
import { generateFinancialInsight, searchTransactionsWithAI } from '../services/geminiService';

interface Props {
  transactions: Transaction[];
  accountType: AccountType;
  fiscalYear: number;
  currentProfile?: AccountProfile;
}

const CATEGORY_COLORS = [
  '#6366F1', '#10B981', '#F59E0B', '#F43F5E', 
  '#8B5CF6', '#EC4899', '#06B6D4', '#14B8A6',
  '#84CC16', '#EAB308', '#F97316', '#A855F7',
  '#3B82F6', '#6B7280', '#9CA3AF'
];

const SUMMARY_COLORS = {
  income: '#10B981',
  expense: '#F43F5E',
  balance: '#3B82F6'
};

const thaiMonthsShort = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

const Dashboard: React.FC<Props> = ({ transactions, accountType, fiscalYear, currentProfile }) => {
  const [insight, setInsight] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>(new Date().getMonth());
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAccountType, setSelectedAccountType] = useState<'all' | 'income' | 'expense'>('all');
  
  const [dashboardMode, setDashboardMode] = useState<'amount' | 'count'>('amount');

  const [searchQuery, setSearchQuery] = useState('');
  const [isAiSearching, setIsAiSearching] = useState(false);
  const [aiResultIds, setAiResultIds] = useState<string[] | null>(null);
  const [agentMessage, setAgentMessage] = useState<string | null>(null);

  const aiStatus = useMemo(() => {
    if (isAiSearching) return { label: 'Thinking...', color: 'bg-blue-500/10 text-blue-600 border-blue-200/50', icon: 'fa-circle-notch fa-spin' };
    if (aiResultIds !== null || agentMessage !== null) return { label: 'Results Ready', color: 'bg-emerald-500/10 text-emerald-600 border-emerald-200/50', icon: 'fa-check-circle' };
    return { label: 'Idle', color: 'bg-slate-100/50 text-slate-400 border-slate-200/50', icon: 'fa-robot' };
  }, [isAiSearching, aiResultIds, agentMessage]);

  const targetYearAD = fiscalYear - 543;

  const getValue = (t: Transaction) => dashboardMode === 'amount' ? t.amount : 1;
  
  const formatValue = (val: number) => {
      if (dashboardMode === 'amount') return `฿${val.toLocaleString()}`;
      return `${val.toLocaleString()} รายการ`;
  };

  const formatUnit = () => dashboardMode === 'amount' ? '฿' : 'Items';

  const availableCategories = useMemo(() => {
    const cats = transactions
      .filter(t => t.userType === accountType && t.status !== 'nonActive')
      .map(t => t.category);
    return Array.from(new Set(cats)).sort();
  }, [transactions, accountType]);

  const yearlyActiveTransactions = useMemo(() => {
    return transactions.filter(t => 
      (t.status !== 'nonActive') && 
      (t.userType === accountType) &&
      (t.date.startsWith(String(targetYearAD)))
    );
  }, [transactions, accountType, targetYearAD]);

  const filteredTransactions = useMemo(() => {
    let base = yearlyActiveTransactions;
    if (aiResultIds !== null) base = base.filter(t => aiResultIds.includes(t.id));
    if (selectedMonth !== 'all') {
      base = base.filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === selectedMonth;
      });
    }
    if (selectedCategory !== 'all') base = base.filter(t => t.category === selectedCategory);
    if (selectedAccountType !== 'all') base = base.filter(t => t.type === selectedAccountType);
    return base;
  }, [yearlyActiveTransactions, selectedMonth, selectedCategory, selectedAccountType, aiResultIds]);

  const handleAiSearch = async () => {
    if (!searchQuery.trim()) {
      setAiResultIds(null);
      setAgentMessage(null);
      return;
    }
    setIsAiSearching(true);
    const result = await searchTransactionsWithAI(yearlyActiveTransactions, searchQuery);
    setAiResultIds(result.ids);
    setAgentMessage(result.message || null);
    setIsAiSearching(false);
  };

  const clearSearch = () => {
    setSearchQuery('');
    setAiResultIds(null);
    setAgentMessage(null);
    setSelectedCategory('all');
    setSelectedAccountType('all');
  };

  const totalIncome = filteredTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + getValue(t), 0);
  const totalExpense = filteredTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + getValue(t), 0);
  const balance = totalIncome - totalExpense;

  const summaryPieData = [
    { name: 'รายรับ', value: totalIncome, color: SUMMARY_COLORS.income },
    { name: 'รายจ่าย', value: totalExpense, color: SUMMARY_COLORS.expense },
    { name: 'คงเหลือ', value: Math.max(0, balance), color: SUMMARY_COLORS.balance }
  ].filter(d => d.value > 0);

  const getCategoryData = (type: 'income' | 'expense') => {
    const filtered = filteredTransactions.filter(t => t.type === type);
    const grouped = filtered.reduce((acc, t) => {
      const cat = t.category || 'ไม่ระบุ';
      acc[cat] = (acc[cat] || 0) + getValue(t);
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(grouped)
      .map(([name, value]) => ({ name, value: value as number }))
      .filter(item => item.value > 0)
      .sort((a, b) => b.value - a.value);
  };

  const incomeCategoryData = getCategoryData('income');
  const expenseCategoryData = getCategoryData('expense');

  const getLast7DaysData = () => {
    const data: any[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      const tempDate = new Date();
      tempDate.setDate(d.getDate() - i);
      const dateStr = tempDate.toISOString().split('T')[0];
      const source = (aiResultIds !== null || selectedCategory !== 'all' || selectedAccountType !== 'all') ? filteredTransactions : yearlyActiveTransactions;
      const dayIncome = source.filter(t => t.date === dateStr && t.type === 'income').reduce((sum, t) => sum + getValue(t), 0);
      const dayExpense = source.filter(t => t.date === dateStr && t.type === 'expense').reduce((sum, t) => sum + getValue(t), 0);
      data.push({
        name: tempDate.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }),
        income: dayIncome,
        expense: dayExpense
      });
    }
    return data;
  };

  const getMonthlyData = () => {
    const data = thaiMonthsShort.map((month, idx) => ({ 
      name: month, income: 0, expense: 0, balance: 0 
    }));
    let source = yearlyActiveTransactions;
    if (aiResultIds !== null) source = source.filter(t => aiResultIds.includes(t.id));
    if (selectedCategory !== 'all') source = source.filter(t => t.category === selectedCategory);
    if (selectedAccountType !== 'all') source = source.filter(t => t.type === selectedAccountType);
    source.forEach(t => {
      const dateObj = new Date(t.date);
      const monthIndex = dateObj.getMonth();
      if (t.type === 'income') data[monthIndex].income += getValue(t);
      else data[monthIndex].expense += getValue(t);
    });
    data.forEach(item => { item.balance = item.income - item.expense; });
    return data;
  };

  const handleAiAnalysis = async () => {
    setLoadingAi(true);
    const profileName = currentProfile?.profileName || 'User';
    const result = await generateFinancialInsight(filteredTransactions, accountType, profileName);
    setInsight(result);
    setLoadingAi(false);
  };

  const glassCardClass = "bg-white/40 backdrop-blur-xl p-6 rounded-2xl shadow-lg border border-white/50 transition-all duration-300 hover:shadow-xl scroll-smooth";
  const glassContainer = "bg-white/40 backdrop-blur-xl rounded-xl shadow-sm border border-white/50";

  const renderCategoryDonut = (title: string, total: number, data: any[], icon: string, iconColor: string) => (
    <div className={glassCardClass}>
      <h3 className="text-xs font-black mb-6 text-gray-500 uppercase tracking-widest flex items-center gap-2">
        <i className={`fas ${icon} ${iconColor}`}></i> {title} ({formatUnit()})
      </h3>
      
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="w-full sm:w-1/2 space-y-2 max-h-[180px] overflow-y-auto custom-scrollbar pr-2 scroll-smooth">
           {data.length === 0 ? (
             <p className="text-xs text-gray-400 italic">ไม่มีข้อมูล</p>
           ) : (
             data.map((entry, index) => (
               <div key={entry.name} className="flex items-center justify-between group">
                 <div className="flex items-center gap-2 overflow-hidden">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}></div>
                    <span className="text-[10px] font-bold text-gray-700 truncate">{entry.name}</span>
                 </div>
                 <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono font-black text-gray-800">
                        {formatValue(entry.value)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-white/60 text-[9px] text-indigo-700 font-black border border-indigo-100/50 shadow-sm min-w-[32px] text-center">
                        {total > 0 ? ((entry.value / total) * 100).toFixed(0) : 0}%
                    </span>
                 </div>
               </div>
             ))
           )}
        </div>

        <div className="w-full sm:w-1/2 h-[170px] relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={45}
                outerRadius={65}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
                label={({ percent }) => `${(percent * 100).toFixed(0)}%`}
                labelLine={false}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 20px rgba(0,0,0,0.15)', fontSize: '11px', fontWeight: 'bold' }} 
                formatter={(v: number, name: string, props: any) => {
                    const pct = total > 0 ? ((v / total) * 100).toFixed(1) : 0;
                    return [`${formatValue(v)} (${pct}%)`, name];
                }} 
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
             <p className="text-[8px] text-gray-400 font-black uppercase tracking-tighter">รวม</p>
             <p className="text-[10px] font-black text-gray-700">{formatValue(total)}</p>
          </div>
        </div>
      </div>
    </div>
  );
  
  return (
    <div className="space-y-6 scroll-smooth">
      
      {/* AI Agentic Bar */}
      <div className={`${glassContainer} p-2 flex flex-col sm:flex-row items-center gap-2 shadow-inner`}>
         <div className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 shrink-0 transition-all duration-300 ${aiStatus.color}`}>
             <i className={`fas ${aiStatus.icon} text-[10px]`}></i>
             <span className="text-[9px] font-black uppercase tracking-widest">{aiStatus.label}</span>
         </div>
         <div className="flex-1 relative w-full">
            <input 
                type="text" 
                placeholder="AI Agentic: ถาม 'เดือนนี้สรุปค่าน้ำไฟเท่าไหร่'..." 
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-white/50 border border-white/40 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none placeholder-gray-500 shadow-inner"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAiSearch()}
            />
            <i className="fas fa-wand-magic-sparkles absolute left-3 top-3 text-indigo-500 text-sm animate-pulse"></i>
            {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600">
                    <i className="fas fa-times-circle"></i>
                </button>
            )}
         </div>
         <div className="flex items-center gap-2 w-full sm:w-auto">
             <button onClick={handleAiSearch} disabled={isAiSearching} className="flex-1 sm:flex-none bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg transition-all flex items-center gap-2 active:scale-95 disabled:opacity-70">
                {isAiSearching ? <i className="fas fa-circle-notch fa-spin"></i> : <i className="fas fa-brain"></i>}
                <span className="hidden sm:inline">AI Agentic</span>
             </button>
             {(searchQuery || aiResultIds !== null || selectedCategory !== 'all' || selectedAccountType !== 'all') && (
                <button onClick={clearSearch} className="flex-1 sm:flex-none bg-white/60 hover:bg-red-50 text-gray-600 border border-white/50 px-4 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all flex items-center gap-2 active:scale-95">
                    <i className="fas fa-eraser text-red-500"></i>
                    <span className="hidden sm:inline">ล้าง</span>
                </button>
             )}
         </div>
      </div>

      {(aiResultIds !== null || agentMessage) && (
         <div className="bg-indigo-600/90 backdrop-blur-md text-white px-5 py-3 rounded-2xl flex flex-col gap-2 animate-fade-in shadow-lg border border-white/20">
             <div className="flex justify-between items-center">
                <span className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                    <i className="fas fa-bolt text-amber-300"></i>
                    Agent Active
                </span>
                <span className="text-[10px] font-bold opacity-80">Match: {filteredTransactions.length} items</span>
             </div>
             {agentMessage && <div className="text-xs font-bold leading-relaxed bg-black/20 p-2.5 rounded-xl border border-white/10">{agentMessage}</div>}
         </div>
      )}

      {/* Navigation & Context */}
      <div className="bg-white/30 backdrop-blur-md border border-white/40 rounded-xl p-3 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
         <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <i className="fas fa-id-card text-primary opacity-60"></i>
                <span className="text-sm font-bold text-gray-700">โปรไฟล์: {currentProfile?.profileName}</span>
            </div>
            <div className="px-3 py-1 rounded-full bg-white/50 border border-white/40 text-[10px] font-black text-primary">พ.ศ. {fiscalYear}</div>
         </div>
         <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
            <div className={`${glassContainer} px-3 py-1.5 flex items-center gap-2 shadow-sm mr-1`}>
                <i className="fas fa-exchange-alt text-emerald-500 text-[10px]"></i>
                <select value={selectedAccountType} onChange={(e) => setSelectedAccountType(e.target.value as any)} className="bg-transparent text-xs font-black text-slate-700 focus:outline-none focus:ring-0 cursor-pointer">
                    <option value="all">ทุกประเภท</option>
                    <option value="income">รายรับ</option>
                    <option value="expense">รายจ่าย</option>
                </select>
            </div>
            <div className={`${glassContainer} px-3 py-1.5 flex items-center gap-2 shadow-sm mr-2`}>
                <i className="fas fa-tags text-indigo-500 text-[10px]"></i>
                <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="bg-transparent text-xs font-black text-slate-700 focus:outline-none focus:ring-0 cursor-pointer max-w-[120px] truncate">
                    <option value="all">ทุกหมวดหมู่</option>
                    {availableCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
            </div>
            <div className="flex bg-white/60 p-1 rounded-xl border border-white/40 mr-2 shadow-inner">
                 <button onClick={() => setDashboardMode('amount')} className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${dashboardMode === 'amount' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400'}`}>ยอดเงิน</button>
                 <button onClick={() => setDashboardMode('count')} className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${dashboardMode === 'count' ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-400'}`}>รายการ</button>
            </div>
            <div className="h-4 w-px bg-gray-300 mx-1"></div>
            <button onClick={() => setSelectedMonth('all')} className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedMonth === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white/40 text-gray-600 border border-white/50'}`}>ทั้งปี</button>
            <div className="h-4 w-px bg-gray-300 mx-1"></div>
            {thaiMonthsShort.map((m, idx) => <button key={m} onClick={() => setSelectedMonth(idx)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedMonth === idx ? 'bg-emerald-600 text-white shadow-md' : 'bg-white/40 text-gray-600 border border-white/50'}`}>{m}</button>)}
         </div>
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
         <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-4 h-full content-start">
            <div className="bg-white/40 backdrop-blur-md p-5 rounded-2xl border-l-4 border-green-500 shadow-sm transition-transform hover:scale-[1.02] flex flex-col justify-center">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{dashboardMode === 'amount' ? 'รายรับ' : 'รายการรับ'}</p>
                <p className="text-3xl font-black text-green-700">{formatValue(totalIncome)}</p>
            </div>
            <div className="bg-white/40 backdrop-blur-md p-5 rounded-2xl border-l-4 border-red-500 shadow-sm transition-transform hover:scale-[1.02] flex flex-col justify-center">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{dashboardMode === 'amount' ? 'รายจ่าย' : 'รายการจ่าย'}</p>
                <p className="text-3xl font-black text-red-700">{formatValue(totalExpense)}</p>
            </div>
            <div className="bg-white/40 backdrop-blur-md p-5 rounded-2xl border-l-4 border-blue-500 shadow-sm transition-transform hover:scale-[1.02] flex flex-col justify-center">
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{dashboardMode === 'amount' ? 'คงเหลือ' : 'ผลต่าง'}</p>
                <p className="text-3xl font-black text-blue-700">{formatValue(balance)}</p>
            </div>
            <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                {renderCategoryDonut("รายรับตามหมวดหมู่", totalIncome, incomeCategoryData, "fa-chart-pie", "text-emerald-500")}
                {renderCategoryDonut("รายจ่ายตามหมวดหมู่", totalExpense, expenseCategoryData, "fa-chart-pie", "text-rose-500")}
            </div>
         </div>
         <div className="lg:col-span-4 h-full">
            <div className={`${glassCardClass} h-full flex flex-col`}>
                <h3 className="text-xs font-black mb-6 text-gray-500 uppercase tracking-widest flex items-center gap-2"><i className="fas fa-chart-pie text-indigo-500"></i> สรุปภาพรวม</h3>
                <div className="flex-1 min-h-[250px] relative flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={summaryPieData} cx="50%" cy="50%" innerRadius={70} outerRadius={100} paddingAngle={5} dataKey="value" stroke="none">
                                {summaryPieData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.1)]" />)}
                            </Pie>
                            <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }} formatter={(v: number) => formatValue(v)} />
                        </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">{dashboardMode === 'amount' ? 'คงเหลือ' : 'ผลต่าง'}</p>
                        <p className={`text-2xl font-black ${balance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>{formatValue(balance)}</p>
                    </div>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                    {summaryPieData.map((d) => (
                        <div key={d.name} className="flex flex-col items-center">
                            <div className="flex items-center gap-1.5 mb-0.5">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }}></div>
                                <span className="text-[9px] font-black text-gray-500 uppercase">{d.name}</span>
                            </div>
                            <span className="text-[10px] font-bold text-gray-700">{formatValue(d.value)}</span>
                        </div>
                    ))}
                </div>
            </div>
         </div>
      </div>

      {/* Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={glassCardClass}>
          <h3 className="text-xs font-black mb-6 text-gray-500 uppercase tracking-widest flex items-center gap-2"><i className="fas fa-history text-emerald-500"></i> 7 วันล่าสุด</h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={getLast7DaysData()} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{fontSize: 10, fontWeight: 'bold'}} axisLine={false} tickLine={false} />
                    <YAxis tick={{fontSize: 10}} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{borderRadius: '12px'}} formatter={(v: number) => formatValue(v)} />
                    <Bar dataKey="income" name="รายรับ" fill="#10B981" radius={[4, 4, 0, 0]}><LabelList dataKey="income" position="top" formatter={(v: number) => v > 0 ? v.toLocaleString() : ''} style={{ fontSize: 9, fontWeight: 'bold', fill: '#059669' }} /></Bar>
                    <Bar dataKey="expense" name="รายจ่าย" fill="#F43F5E" radius={[4, 4, 0, 0]}><LabelList dataKey="expense" position="top" formatter={(v: number) => v > 0 ? v.toLocaleString() : ''} style={{ fontSize: 9, fontWeight: 'bold', fill: '#be123c' }} /></Bar>
                </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className={`${glassCardClass} lg:col-span-2`}>
          <h3 className="text-xs font-black mb-6 text-gray-500 uppercase tracking-widest flex items-center gap-2"><i className="fas fa-calendar-check text-blue-500"></i> รายเดือน ({fiscalYear})</h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={getMonthlyData()} margin={{ top: 25, right: 0, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{fontSize: 11, fontWeight: 'bold'}} axisLine={false} tickLine={false} />
                    <YAxis tick={{fontSize: 11}} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{borderRadius: '16px'}} formatter={(v: number) => formatValue(v)} />
                    <Bar dataKey="income" fill="#10B981" barSize={15} radius={[3, 3, 0, 0]}><LabelList dataKey="income" position="top" formatter={(v: number) => v > 0 ? v.toLocaleString() : ''} style={{ fontSize: 8, fontWeight: 'black', fill: '#059669' }} /></Bar>
                    <Bar dataKey="expense" fill="#F43F5E" barSize={15} radius={[3, 3, 0, 0]}><LabelList dataKey="expense" position="top" formatter={(v: number) => v > 0 ? v.toLocaleString() : ''} style={{ fontSize: 8, fontWeight: 'black', fill: '#be123c' }} /></Bar>
                    <Line type="monotone" dataKey="balance" stroke="#3B82F6" strokeWidth={3} dot={{r: 4}}><LabelList dataKey="balance" position="top" style={{ fontSize: 9, fontWeight: 'black', fill: '#1d4ed8' }} /></Line>
                    <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* AI Insight */}
      <div className="bg-white/40 backdrop-blur-md p-6 rounded-2xl border border-white/50 shadow-sm relative overflow-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
          <div>
            <h3 className="text-sm font-black text-gray-700 flex items-center gap-2"><i className="fas fa-microchip text-indigo-500"></i> AI Insight</h3>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-1">{aiResultIds ? "วิเคราะห์จากการคัดกรองปัจจุบัน" : "วิเคราะห์พฤติกรรมภาพรวม"}</p>
          </div>
          <button onClick={handleAiAnalysis} disabled={loadingAi} className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] px-6 py-2.5 rounded-xl font-black shadow-lg transition-all active:scale-95 disabled:opacity-50">
            {loadingAi ? <i className="fas fa-spinner fa-spin mr-2"></i> : <i className="fas fa-sparkles mr-2"></i>} วิเคราะห์
          </button>
        </div>
        {insight && <div className="animate-fade-in text-sm text-gray-700 bg-white/30 p-5 rounded-xl leading-relaxed border-l-4 border-indigo-500 backdrop-blur-sm whitespace-pre-wrap">{insight}</div>}
      </div>
    </div>
  );
};

export default Dashboard;
