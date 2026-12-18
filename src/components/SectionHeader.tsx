import React from 'react';
import { motion } from 'motion/react';

interface SectionHeaderProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  gradientClass?: string;
  rightContent?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  icon,
  gradientClass = 'from-[#154388] to-[#2563eb]',
  rightContent,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="saas-card relative overflow-hidden rounded-2xl p-6 no-print"
    >
      <div
        className={`pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-gradient-to-br ${gradientClass} opacity-[0.07] blur-2xl`}
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className={`icon-3d flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradientClass} text-white`}
          >
            {icon}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
              {subtitle}
            </p>
          </div>
        </div>
        {rightContent && <div className="shrink-0">{rightContent}</div>}
      </div>
    </motion.div>
  );
};
