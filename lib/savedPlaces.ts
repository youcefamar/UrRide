export const labels = ["residence", "work", "university"] as const;
export type Label = (typeof labels)[number];
export type Place = { address: string; latitude: number; longitude: number };
export type SavedPlace = Place & { label: Label };
