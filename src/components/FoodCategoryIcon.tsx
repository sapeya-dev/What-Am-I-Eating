import {
  Apple,
  Candy,
  Coffee,
  Cookie,
  Milk,
  Package,
  Salad,
  Utensils,
} from 'lucide-react';

interface FoodCategoryIconProps {
  name: string;
  category?: string | null;
}

export function FoodCategoryIcon({ name, category }: FoodCategoryIconProps) {
  const haystack = `${name} ${category ?? ''}`.toLowerCase();

  if (/milk|curd|yogurt|cheese|paneer|dairy|ghee/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]" aria-hidden="true">
        <Milk className="h-4 w-4" />
      </span>
    );
  }
  if (/chocolate|sweet|candy|cake|dessert|sugar|gulab|laddu|mysore|rasgulla/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF1F2] text-[#E11D48]" aria-hidden="true">
        <Candy className="h-4 w-4" />
      </span>
    );
  }
  if (/tea|coffee|juice|drink|soda|cola|shake|water/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F0FDFA] text-[#0D9488]" aria-hidden="true">
        <Coffee className="h-4 w-4" />
      </span>
    );
  }
  if (/guava|banana|apple|mango|orange|grape|berry|fruit|melon|papaya|pomegranate/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#059669]" aria-hidden="true">
        <Apple className="h-4 w-4" />
      </span>
    );
  }
  if (/salad|vegetable|veggie|broccoli|spinach|carrot|greens|cabbage/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#10B981]" aria-hidden="true">
        <Salad className="h-4 w-4" />
      </span>
    );
  }
  if (/cookie|biscuit|chip|crisp|snack|murukku|mixture|namkeen/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF7ED] text-[#EA580C]" aria-hidden="true">
        <Cookie className="h-4 w-4" />
      </span>
    );
  }
  if (/noodle|instant|packaged|maggi|pasta|bread|bar|cereal/.test(haystack)) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#7C3AED]" aria-hidden="true">
        <Package className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F4F6] text-[#4B5563]" aria-hidden="true">
      <Utensils className="h-4 w-4" />
    </span>
  );
}
