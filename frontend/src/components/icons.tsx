import { Baby, Coffee, Dumbbell, Package, PenTool, Shirt, Smartphone, Sofa, Sparkles } from "lucide-react";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  smartphone: Smartphone, shirt: Shirt, sofa: Sofa, sparkles: Sparkles, dumbbell: Dumbbell, baby: Baby, coffee: Coffee, "pen-tool": PenTool,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Package;
  return <Icon className={className} />;
}

/** A soft colour per top-level category, for tiles and chips. */
export const CATEGORY_TINT: Record<string, string> = {
  electronics: "from-violet-500 to-indigo-500",
  fashion: "from-pink-500 to-rose-500",
  home: "from-amber-500 to-orange-500",
  beauty: "from-fuchsia-500 to-pink-500",
  sports: "from-emerald-500 to-teal-500",
  kids: "from-sky-500 to-cyan-500",
  grocery: "from-orange-500 to-red-500",
  books: "from-blue-500 to-violet-500",
};
