import { Activity, Dna, Droplet, Heart, Stethoscope, TestTube2 } from 'lucide-react';

interface VitalsEmptyConstellationProps {
  compact?: boolean;
}

export function VitalsEmptyConstellation({ compact = false }: VitalsEmptyConstellationProps) {
  if (compact) {
    return (
      <div className="relative flex h-24 w-28 shrink-0 items-center justify-center" aria-hidden="true">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#F3E8FF] to-[#EDE9FE] text-[#7C3AED] shadow-xs ring-1 ring-[#DDD6FE]">
          <Dna className="h-6 w-6" />
        </span>
        <span className="absolute top-1 left-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#FFE4E6] text-[#E11D48] shadow-xs">
          <Heart className="h-3.5 w-3.5" />
        </span>
        <span className="absolute top-0 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706] shadow-xs">
          <Stethoscope className="h-3.5 w-3.5" />
        </span>
        <span className="absolute bottom-1 left-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#DCFCE7] text-[#059669] shadow-xs">
          <Activity className="h-3.5 w-3.5" />
        </span>
        <span className="absolute right-1 bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#E0F2FE] text-[#0284C7] shadow-xs">
          <TestTube2 className="h-3.5 w-3.5" />
        </span>
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex h-32 w-48 items-center justify-center" aria-hidden="true">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] text-[#7C3AED] shadow-sm ring-1 ring-[#DDD6FE]">
        <Dna className="h-8 w-8" />
      </span>
      <span className="absolute top-1 left-12 flex h-9 w-9 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB] shadow-xs ring-1 ring-[#DBEAFE]">
        <Activity className="h-4 w-4" />
      </span>
      <span className="absolute top-2 right-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF7ED] text-[#EA580C] shadow-xs ring-1 ring-[#FED7AA]">
        <Stethoscope className="h-4 w-4" />
      </span>
      <span className="absolute top-1/2 left-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D48] shadow-xs ring-1 ring-[#FECDD3]">
        <Heart className="h-4 w-4" />
      </span>
      <span className="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#F0FDFA] text-[#0D9488] shadow-xs ring-1 ring-[#CCFBF1]">
        <TestTube2 className="h-4 w-4" />
      </span>
      <span className="absolute bottom-2 left-14 flex h-9 w-9 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669] shadow-xs ring-1 ring-[#A7F3D0]">
        <Activity className="h-4 w-4" />
      </span>
      <span className="absolute right-12 bottom-1 flex h-9 w-9 items-center justify-center rounded-full bg-[#FEF2F2] text-[#DC2626] shadow-xs ring-1 ring-[#FECACA]">
        <Droplet className="h-4 w-4" />
      </span>
    </div>
  );
}
