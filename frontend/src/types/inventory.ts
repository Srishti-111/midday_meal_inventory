/** Record exactly as returned by GET /api/inventory */
export interface InventoryItem {
  /** Real DB id - the only value valid for PUT /api/inventory/{id} */
  id: number;
  /** Stable ingredient code (1 Dal, 2 Rice, 3 Wheat, 4 Oil) */
  ingredient_code: number;
  ingredient: string;
  current_stock: number;
  minimum_stock: number;
  unit: string;
}
