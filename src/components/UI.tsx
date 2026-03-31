import React, { useState, useEffect } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { CheckCircle2, Trash2 } from 'lucide-react';

// Utility for tailwind classes
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- UI COMPONENTS ---
export const Card = ({ children, className, onClick, ...props }: { children: React.ReactNode; className?: string; onClick?: () => void; [key: string]: any }) => (
  <div 
    onClick={onClick}
    className={cn("bg-brand-card border border-white/10 rounded-2xl p-6 shadow-xl", className)}
    {...props}
  >
    {children}
  </div>
);

export const Button = ({ children, onClick, variant = 'primary', className, disabled, size = 'md' }: any) => {
  const variants = {
    primary: "bg-brand-green text-brand-dark hover:bg-brand-green/90 shadow-lg shadow-brand-green/20",
    secondary: "bg-white/5 text-white hover:bg-white/10 border border-white/10",
    danger: "bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20"
  };
  
  const sizes = {
    sm: "px-4 py-2 text-xs",
    md: "px-6 py-3 text-sm",
    lg: "px-8 py-4 text-base"
  };

  return (
    <button 
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-xl font-semibold transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2",
        variants[variant as keyof typeof variants],
        sizes[size as keyof typeof sizes],
        className
      )}
    >
      {children}
    </button>
  );
};

export const Input = ({ label, type = 'text', value, onChange, placeholder, required }: any) => (
  <div className="space-y-2">
    <label className="text-sm font-medium text-white/60 flex items-center gap-1">
      {label} {required && <span className="text-brand-green">*</span>}
    </label>
    <input 
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-brand-green/50 transition-colors text-white"
    />
  </div>
);

export const DeleteButton = ({ onDelete, size = 16, className }: { onDelete: () => void, size?: number, className?: string }) => {
  const [confirming, setConfirming] = useState(false);
  
  useEffect(() => {
    if (confirming) {
      const timer = setTimeout(() => setConfirming(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [confirming]);

  if (confirming) {
    return (
      <button 
        onClick={(e) => { 
          e.stopPropagation(); 
          onDelete(); 
          setConfirming(false); 
        }}
        className={cn("bg-red-600 text-white px-4 py-2 rounded-xl text-[10px] font-bold animate-bounce flex items-center gap-2 shadow-lg shadow-red-500/40", className)}
      >
        <CheckCircle2 size={14} /> ¡CONFIRMAR!
      </button>
    );
  }

  return (
    <button 
      onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
      className={cn("p-2 text-white/20 hover:text-red-500 transition-colors", className)}
    >
      <Trash2 size={size} />
    </button>
  );
};
