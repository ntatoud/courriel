export const labelTints = {
  blue: "bg-label-blue-tint text-secondary-foreground",
  green: "bg-label-green-tint text-secondary-foreground",
  orange: "bg-label-orange-tint text-secondary-foreground",
  pink: "bg-label-pink-tint text-secondary-foreground",
  purple: "bg-label-purple-tint text-secondary-foreground",
  red: "bg-label-red-tint text-secondary-foreground",
  teal: "bg-label-teal-tint text-secondary-foreground",
  yellow: "bg-label-yellow-tint text-secondary-foreground",
} as const;

export type LabelTint = keyof typeof labelTints;
