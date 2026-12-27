import fs from "fs";
import path from "path";
import { FALLBACK_ALLERGENS } from "./constants";

export function getAllergensFromDataset(): string[] {
  try {
    const filePath = path.resolve(process.cwd(), "..", "data", "dishes.json");
    const raw = fs.readFileSync(filePath, "utf-8");
    const dishes: Array<{ allergens?: string[] }> = JSON.parse(raw);

    const unique = new Set<string>();
    for (const dish of dishes) {
      for (const allergen of dish.allergens ?? []) {
        unique.add(allergen);
      }
    }

    return unique.size > 0
      ? Array.from(unique).sort()
      : [...FALLBACK_ALLERGENS];
  } catch {
    return [...FALLBACK_ALLERGENS];
  }
}