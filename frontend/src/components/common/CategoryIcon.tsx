import React from 'react';
import {
  BookOpen,
  Briefcase,
  Code2,
  Dumbbell,
  Folder,
  Gamepad2,
  GraduationCap,
  Heart,
  Laptop,
  Lightbulb,
  Music,
  Palette,
  Rocket,
  Target,
  Terminal,
  Wrench,
} from 'lucide-react';

export const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  BookOpen,
  Code2,
  Gamepad2,
  Folder,
  Briefcase,
  Dumbbell,
  GraduationCap,
  Heart,
  Laptop,
  Lightbulb,
  Music,
  Palette,
  Rocket,
  Target,
  Terminal,
  Wrench,
};

export const AVAILABLE_CATEGORY_ICONS = Object.keys(CATEGORY_ICON_MAP);

export function CategoryIcon({
  name,
  className = 'h-4 w-4',
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && CATEGORY_ICON_MAP[name]) || Folder;
  return <Icon className={className} />;
}
