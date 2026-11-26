/**
 * Central ingredient configuration.
 *
 * `code` is the STABLE identifier shared with the backend / ML service.
 * `name` MUST match the backend ingredient name exactly (spelling + case);
 * it is also what the ESP32 sends. Never use Daal / RICE / Atta etc.
 *
 * Do NOT use backend inventory IDs (currently 14-17) here: they change when
 * DB records are recreated. Resolve the real ID at runtime from
 * GET /api/inventory (matched by `ingredient_code`).
 */
export interface IngredientConfig {
  code: number;
  /** Must match backend spelling exactly (also sent to the ML API). */
  name: string;
  unit: string;
}

export const INGREDIENTS: readonly IngredientConfig[] = [
  { code: 1, name: "Dal", unit: "kg" },
  { code: 2, name: "Rice", unit: "kg" },
  { code: 3, name: "Wheat", unit: "kg" },
  { code: 4, name: "Oil", unit: "kg" },
];

export const getIngredientByCode = (
  code: number
): IngredientConfig | undefined =>
  INGREDIENTS.find((ingredient) => ingredient.code === code);

export const getIngredientByName = (
  name: string
): IngredientConfig | undefined =>
  INGREDIENTS.find((ingredient) => ingredient.name === name);

/** On-screen label, e.g. "1 – Dal". Use this everywhere an ingredient is shown. */
export const getIngredientLabel = (code: number): string => {
  const ingredient = getIngredientByCode(code);
  return ingredient ? `${ingredient.code} – ${ingredient.name}` : `${code}`;
};
