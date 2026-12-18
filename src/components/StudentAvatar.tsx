import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';

interface StudentAvatarProps {
  name: string;
  photoData?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_CLASSES: Record<NonNullable<StudentAvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-base',
  xl: 'h-24 w-24 text-xl',
};

export const StudentAvatar: React.FC<StudentAvatarProps> = ({
  name,
  photoData,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [photoData]);

  if (photoData && !imgError) {
    return (
      <img
        src={photoData}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-lg border border-slate-200 object-cover bg-slate-100`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-500`}
      aria-label={name}
    >
      <User className="h-1/2 w-1/2" />
    </div>
  );
};
