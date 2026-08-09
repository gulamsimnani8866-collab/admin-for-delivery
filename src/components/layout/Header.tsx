import React from 'react';
import { Search, Sun, Moon, Menu, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  title: string;
  isMobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  title,
  isMobileMenuOpen = false,
  onToggleMobileMenu
}) => {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="h-14 sm:h-16 border-b border-[#e6dcce] bg-[#ffffff]/90 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between sticky top-0 z-20 transition-colors shadow-sm">
      {/* Title & Mobile Hamburger Button */}
      <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden p-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:text-orange-600 focus:outline-none transition-colors"
          aria-label="Toggle navigation menu"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5 text-orange-600" /> : <Menu className="w-5 h-5 text-slate-700" />}
        </button>

        <h2 className="text-sm sm:text-base md:text-lg font-heading font-bold text-[#1a1208] capitalize tracking-tight truncate">
          {title}
        </h2>
      </div>

      {/* Search & Actions */}
      <div className="flex items-center space-x-2 sm:space-x-4">
        {/* Search Bar */}
        <div className="relative w-36 sm:w-56 md:w-80">
          <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search..."
            className="w-full pl-8 sm:pl-9 pr-3 sm:pr-4 py-1.5 rounded-xl glass-input text-xs focus:ring-1 focus:ring-orange-500 transition-all placeholder:text-slate-400"
          />
        </div>

        {/* Realtime Sync Status Badge */}
        <div className="hidden xl:flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Realtime Sync</span>
        </div>
      </div>
    </header>
  );
};

