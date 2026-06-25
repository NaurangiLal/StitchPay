import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: React.ReactNode;
  trend?: {
    value: number; // e.g. 12.5
    isPositive: boolean;
  };
  className?: string;
}

export default function StatCard({
  title,
  value,
  description,
  icon,
  trend,
  className
}: StatCardProps) {
  return (
    <div className={cn(
      "bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft transition-all duration-300 hover:shadow-md",
      className
    )}>
      <div className="flex items-center justify-between gap-4">
        {/* Title */}
        <span className="font-geist text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
          {title}
        </span>
        {/* Icon Wrapper */}
        {icon && (
          <div className="text-primary bg-primary/5 p-2 rounded-lg shrink-0">
            {icon}
          </div>
        )}
      </div>

      {/* Main Value */}
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-geist text-2xl font-bold tracking-tight text-on-surface font-numeric">
          {value}
        </span>
      </div>

      {/* Footer Info (Trend & Description) */}
      {(trend || description) && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs">
          {trend && (
            <span className={cn(
              "flex items-center gap-0.5 px-1.5 py-0.5 rounded-full font-medium shrink-0",
              trend.isPositive 
                ? "text-emerald-700 bg-emerald-50" 
                : "text-rose-700 bg-rose-50"
            )}>
              {trend.isPositive ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {trend.value}%
            </span>
          )}
          {description && (
            <span className="text-on-surface-variant truncate font-sans">
              {description}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
