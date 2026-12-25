import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { VEG_TYPE_VALUES } from "../../menu/menu.schema";
import type { DishResponse } from "../../menu/menu.service";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { dishResponseSchema } from "../mcp.schemas";

const allergenName = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .transform((value) => value.toLowerCase());

export const getMenuInputSchema = z.object({
  restaurantId: z
    .string()
    .trim()
    .min(1, "Restaurant ID is required")
    .describe("Restaurant ID from search_restaurants."),
  search: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe("Only include dishes whose name contains this text."),
  vegType: z
    .enum(VEG_TYPE_VALUES)
    .optional()
    .describe("Filter by dish type: veg, egg or nonveg."),
  jainFriendly: z
    .boolean()
    .optional()
    .describe("Only include Jain-friendly dishes."),
  excludeAllergens: z
    .array(allergenName)
    .max(20)
    .optional()
    .describe(
      "Exclude dishes that declare any of these allergens. Dishes with no declared allergens are not proof of safety for a real allergy.",
    ),
  sortBy: z
    .enum(["rating", "price_asc", "price_desc", "prep_time", "name"])
    .optional()
    .describe(
      "Sort order. Defaults to highest rated. Non-default sorts apply to the full filtered menu before pagination.",
    ),
  page: z.number().int().min(1).default(1).describe("1-based page number."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(25)
    .describe("Maximum number of dishes to return per page."),
});

const dishListOutputSchema = z.object({
  items: z.array(dishResponseSchema),
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
});

const getMenuOutputSchema = dishListOutputSchema.extend({
  restaurantId: z.string(),
});

type MenuSort = NonNullable<z.infer<typeof getMenuInputSchema>["sortBy"]>;

function compareDishes(
  sortBy: MenuSort,
): (a: DishResponse, b: DishResponse) => number {
  switch (sortBy) {
    case "price_asc":
      return (a, b) => a.price - b.price || b.rating - a.rating;
    case "price_desc":
      return (a, b) => b.price - a.price || b.rating - a.rating;
    case "prep_time":
      return (a, b) => a.prepMinutes - b.prepMinutes || b.rating - a.rating;
    case "name":
      return (a, b) => a.name.localeCompare(b.name);
    case "rating":
    default:
      return (a, b) => b.rating - a.rating;
  }
}

function toText(items: DishResponse[], total: number): string {
  if (items.length === 0) {
    return "No dishes match those filters.";
  }
  const lines = items.map(
    (d) =>
      `- ${d.name} (${d.id}) — ₹${d.price}, ${d.vegType}, rating ${d.rating}, ` +
      `${d.prepMinutes} min${d.jainFriendly ? ", Jain-friendly" : ""}` +
      `${d.allergens.length > 0 ? `, allergens: ${d.allergens.join(", ")}` : ""}`,
  );
  return `Menu shows ${items.length} of ${total} dish(es):\n${lines.join("\n")}`;
}

/**
 * Delegates to menuService.getRestaurantMenu (or searchDishes when a
 * name search is given, since getRestaurantMenu has no search term).
 * The restaurant is loaded first so unknown IDs return the same 404
 * as the REST menu endpoint. Non-default sortBy values sort the full
 * filtered menu in memory before pagination, because the existing
 * repository ordering is fixed to rating.
 */
export function registerGetMenuTool(
  server: McpServer,
  _context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "get_menu",
    {
      title: "Get restaurant menu",
      description:
        "Fetch the menu for one restaurant, with optional name search, veg/egg/nonveg, " +
        "Jain-friendly and allergen-exclusion filters. Use dish IDs from the result " +
        "with add_to_cart. Note the signed-in user's dietary profile is rechecked " +
        "when adding to cart and at checkout.",
      inputSchema: getMenuInputSchema,
      outputSchema: getMenuOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        await deps.restaurants.getRestaurantById(input.restaurantId);

        const filters = {
          vegType: input.vegType,
          jainFriendly: input.jainFriendly,
          excludeAllergens: input.excludeAllergens,
        };
        const fetchPage = (page: number, limit: number) =>
          input.search !== undefined
            ? deps.menu.searchDishes({
                ...filters,
                page,
                limit,
                restaurantId: input.restaurantId,
                q: input.search,
              })
            : deps.menu.getRestaurantMenu(input.restaurantId, {
                ...filters,
                page,
                limit,
              });

        if (input.sortBy === undefined || input.sortBy === "rating") {
          const result = await fetchPage(input.page, input.limit);
          return toolSuccess(toText(result.items, result.total), {
            ...result,
            restaurantId: input.restaurantId,
          });
        }

        const firstPage = await fetchPage(1, 100);
        const all = [...firstPage.items];
        for (let page = 2; page <= firstPage.totalPages; page += 1) {
          const nextPage = await fetchPage(page, 100);
          all.push(...nextPage.items);
        }
        all.sort(compareDishes(input.sortBy));

        const start = (input.page - 1) * input.limit;
        const items = all.slice(start, start + input.limit);
        return toolSuccess(toText(items, all.length), {
          items,
          page: input.page,
          limit: input.limit,
          total: all.length,
          totalPages: Math.max(1, Math.ceil(all.length / input.limit)),
          restaurantId: input.restaurantId,
        });
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
