import { Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';

export function BrandLogo({ to = '/', dark = false, size = 'md' }) {
  const iconSize = size === 'sm' ? 'w-8 h-8 rounded-xl' : 'w-9 h-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group">
      <div
        className={`${iconSize} ${
          dark ? 'bg-coral-500 text-white' : 'bg-navy-900 text-white'
        } flex items-center justify-center shadow-soft transition-transform group-hover:scale-105`}
      >
        <Wallet className="w-5 h-5" />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-extrabold tracking-tight ${
            dark ? 'text-white' : 'text-navy-900'
          }`}
        >
          Spend<span className="text-coral-500">Wise</span>
        </span>
      </div>
    </Link>
  );
}
