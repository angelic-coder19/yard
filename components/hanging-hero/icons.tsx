// Category -> icon, shared by the hanging cards and the flyer deck's brand tiles.
import {
  BookOpen, Briefcase, Church, Crown, GraduationCap, HeartHandshake, Music, Palette, PartyPopper,
  Sparkles, Trophy, Users, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  homecoming: Crown, sports: Trophy, greek_life: Users, career: Briefcase, academic: GraduationCap,
  study: BookOpen, worship: Church, parties: PartyPopper, concerts: Music, arts: Palette,
  community: HeartHandshake, campus_life: Sparkles,
};

export function CategoryIcon({ id, size }: { id: string; size: number }) {
  const Icon = ICONS[id] ?? Sparkles;
  return <Icon size={size} strokeWidth={1.75} aria-hidden />;
}
