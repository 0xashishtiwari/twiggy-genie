import { describe, expect, it } from "vitest";
import { groupDishesByRestaurant } from "./recommendations";
import { mapDish } from "./api/catalogue";
import type { Dish } from "./types";

function dish(
  partial: Partial<Dish> & Pick<Dish, "id" | "name" | "restaurantId">,
): Dish {
  return {
    description: "",
    price: 200,
    vegType: "veg",
    isVegetarian: true,
    jainFriendly: false,
    rating: 4.2,
    spiceLevelValue: 2,
    allergens: [],
    tags: [],
    prepMinutes: 15,
    ...partial,
  };
}

describe("groupDishesByRestaurant", () => {
  it("groups by restaurant preserving first-appearance order", () => {
    const groups = groupDishesByRestaurant([
      dish({
        id: "D1",
        name: "Paneer A",
        restaurantId: "R1",
        restaurantName: "Alpha",
      }),
      dish({
        id: "D2",
        name: "Dosa B",
        restaurantId: "R2",
        restaurantName: "Beta",
      }),
      dish({
        id: "D3",
        name: "Paneer C",
        restaurantId: "R1",
        restaurantName: "Alpha",
      }),
    ]);
    expect(groups.map((g) => g.restaurantId)).toEqual(["R1", "R2"]);
    expect(groups[0]?.dishes.map((d) => d.id)).toEqual(["D1", "D3"]);
    expect(groups[0]?.restaurantName).toBe("Alpha");
  });

  it("falls back to a generic restaurant label", () => {
    const groups = groupDishesByRestaurant([
      dish({ id: "D1", name: "X", restaurantId: "R9" }),
    ]);
    expect(groups[0]?.restaurantName).toBe("Restaurant");
  });
});

describe("mapDish restaurant name", () => {
  it("carries restaurantName from recommendation payloads", () => {
    const mapped = mapDish({
      id: "D1",
      restaurantId: "R1",
      name: "Kadai Paneer",
      vegType: "veg",
      jainFriendly: false,
      spiceLevel: 4,
      allergens: ["dairy"],
      price: 272,
      prepMinutes: 18,
      rating: 4.4,
      restaurantName: "Dosa Co 25",
    } as Parameters<typeof mapDish>[0] & { restaurantName?: string });
    expect(mapped.restaurantName).toBe("Dosa Co 25");
    expect(mapped.vegType).toBe("veg");
    expect(mapped.price).toBe(272);
  });
});
