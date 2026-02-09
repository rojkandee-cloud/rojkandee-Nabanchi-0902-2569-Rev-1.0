
import React, { useState } from 'react';
import { AccountSet, AccountSetUserType, AccountSetCategory, Transaction } from '../types';

interface Props {
  accountSets: AccountSet[];
  transactions: Transaction[];
  accountType: AccountSetUserType;
  onEdit: (data: AccountSet) => void;
  onAdd: () => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
}

const AccountSetList: React.FC<Props> = ({ accountSets, transactions, accountType, onEdit, onAdd, onNotify }) => {
  const [filterCategory, setFilterCategory] = useState<AccountSetCategory | 'all'>('all');

  const getUserTypeLabel = (type: AccountSetUserType) => {
    switch(type) {
      case 'monk': return 'พระภิกษุ';
      case 'temple': return 'วัด/สำนักสงฆ์';
      case 'personal': return 'บุคคลทั่วไป (Personal)';
      case 'household': return 'ครัวเรือน (Household)';
      case 'shop': return 'ร้านค้าทั่วไป';
      default: return type; // Default to the custom string
    }
  };

  const getCategoryIconInfo = (cat: AccountSetCategory) => {
     switch(cat) {
        case 'income': return { icon: "fa-sack-dollar", color: "text-emerald-600", bg: "bg-emerald-100/60 border-emerald-200" };
        case 'expense': return { icon: "fa-file-invoice-dollar", color: "text-rose-600", bg: "bg-rose-100/60 border-rose-200" };
        case 'asset': return { icon: "fa-vault", color: "text-blue-600", bg: "bg-blue-100/60 border-blue-200" };
        default: return { icon: "fa-folder", color: "text-gray-500", bg: "bg-gray-100/60 border-gray-200" };
     }
  };

  const filteredSets = accountSets.filter(item => {
    const matchUser = item.userType === accountType;
    const matchCat = filterCategory === 'all' || item.accountCategory === filterCategory;
    return matchUser && matchCat;
  });

  const getStats = (setName: string) => {
    const relevant = transactions.filter(t => 
        t.userType === accountType && 
        t.category === setName &&
        t.status !== 'nonActive'
    );
    const count = relevant.length;
    const total = relevant.reduce((sum, t) => sum + t.amount, 0);
    return { count, total };
  };

  const glassContainer = "bg-white/40 backdrop-blur-xl rounded-2xl shadow-xl border border-white/50";

  return (
    <div className="space-y-4 animate-fade-in">
      
      {/* Filters Bar */}
      <div className={`${glassContainer} p-2 px-4 flex flex-wrap gap-4 items-center justify-between`}>
          
          {/* Active Profile Info */}
          <div className="flex items-center gap-2">
             <i className="fas fa-user-tag text-gray-500 text-sm"></i>
             <span className="text-sm font-bold text-gray-700 bg-white/50 px-2 py-1 rounded-lg border border-white/40">
                {getUserTypeLabel(accountType)}
             </span>
          </div>

          {/* Category Filter & Add Button */}
          <div className="flex items-center gap-3 ml-auto">
             <div className="flex items-center gap-2">
                 <i className="fas fa-filter text-gray-400 text-xs"></i>
                 <div className="flex bg-white/40 rounded-lg p-0.5 border border-white/40 shadow-sm">
                    <button 
                        onClick={() => setFilterCategory('all')} 
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${filterCategory === 'all' ? 'bg-gray-700 text-white shadow' : 'text-gray-500 hover:bg-white/60'}`}
                    >
                        All
                    </button>
                    <button 
                        onClick={() => setFilterCategory('income')} 
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${filterCategory === 'income' ? 'bg-green-600 text-white shadow' : 'text-gray-500 hover:bg-green-50 hover:text-green-600'}`}
                    >
                        In
                    </button>
                    <button 
                        onClick={() => setFilterCategory('expense')} 
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${filterCategory === 'expense' ? 'bg-red-600 text-white shadow' : 'text-gray-500 hover:bg-red-50 hover:text-red-600'}`}
                    >
                        Ex
                    </button>
                     <button 
                        onClick={() => setFilterCategory('asset')} 
                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${filterCategory === 'asset' ? 'bg-blue-600 text-white shadow' : 'text-gray-500 hover:bg-blue-50 hover:text-blue-600'}`}
                    >
                        Asset
                    </button>
                 </div>
             </div>
             
             {/* NEW SET BUTTON */}
             <button onClick={onAdd} className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-md transition-transform transform active:scale-95 flex items-center gap-2">
                <i className="fas fa-plus-circle"></i>
                <span className="hidden sm:inline">New Set</span>
             </button>
          </div>
      </div>

      <div className={`${glassContainer} overflow-hidden`}>
        <div className="overflow-x-auto">
          {filteredSets.length === 0 ? (
             <div className="text-center py-12 text-gray-500">
                <i className="fas fa-search mb-2 text-3xl opacity-20"></i>
                <p className="text-sm">ไม่พบหมวดบัญชีสำหรับ {getUserTypeLabel(accountType)}</p>
                <p className="text-xs opacity-60">กดปุ่ม + New Set ด้านบนเพื่อเพิ่มข้อมูล</p>
             </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200/30">
              <thead className="bg-white/40">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider w-12">
                    สถานะ
                  </th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                    ชื่อหมวดบัญชี
                  </th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-bold text-gray-700 uppercase tracking-wider">
                    รายการ
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">
                    ยอดรวม
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">
                    งบประมาณ
                  </th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/30 bg-transparent">
                {filteredSets.map((item, index) => {
                  const isActive = (item.status || 'Active') === 'Active';
                  const iconInfo = getCategoryIconInfo(item.accountCategory);
                  const stats = getStats(item.name);
                  
                  // Determine text color for total based on category type
                  const totalColorClass = item.accountCategory === 'income' ? 'text-green-700' : 
                                          item.accountCategory === 'expense' ? 'text-red-700' : 'text-blue-700';

                  return (
                    <tr key={item.id} className={`hover:bg-white/40 transition-colors ${!isActive ? 'opacity-60 bg-gray-50/30' : ''}`}>
                        <td className="px-4 py-3 whitespace-nowrap text-center">
                            {isActive ? (
                                <i className="fas fa-check-circle text-green-500 text-lg shadow-sm" title="Active"></i>
                            ) : (
                                <i className="fas fa-times-circle text-gray-400 text-lg" title="nonActive"></i>
                            )}
                        </td>
                        
                        {/* Name Column */}
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 font-bold">
                            <div className="flex items-center">
                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center mr-3 shadow-sm border ${iconInfo.bg}`}>
                                    <i className={`fas ${iconInfo.icon} ${iconInfo.color} text-sm`}></i>
                                </div>
                                <div className="flex flex-col justify-center">
                                    <span className="text-gray-900 truncate max-w-[150px] sm:max-w-[200px]">{item.name}</span>
                                    {!isActive && <span className="text-[10px] text-red-500 font-normal leading-none">(ปิดใช้งาน)</span>}
                                </div>
                            </div>
                        </td>

                        {/* Count Column */}
                        <td className="px-4 py-3 whitespace-nowrap text-center">
                            <span className="bg-gray-100 text-gray-600 text-[10px] font-bold px-2 py-0.5 rounded-full border border-gray-200">
                                {stats.count}
                            </span>
                        </td>

                        {/* Total Amount Column */}
                        <td className={`px-4 py-3 whitespace-nowrap text-sm text-right font-extrabold ${totalColorClass}`}>
                            ฿{stats.total.toLocaleString()}
                        </td>

                        {/* Budget Column */}
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 text-right font-medium">
                            <span className="border-b border-gray-300 border-dashed">
                                {item.budget > 0 ? `฿${item.budget.toLocaleString()}` : '-'}
                            </span>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
                            <button onClick={() => onEdit(item)} className="text-indigo-600 hover:text-indigo-800 bg-indigo-50/50 p-1.5 rounded-lg hover:bg-indigo-100/50 transition-colors">
                                <i className="fas fa-pen text-xs"></i>
                            </button>
                        </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountSetList;
