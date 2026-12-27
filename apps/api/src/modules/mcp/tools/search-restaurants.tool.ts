import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { RestaurantResponse } from "../../restaurants/restaurant.service";
import type { McpAuthContext, McpServices } from "../mcp.context";
import { toolError, toolSuccess } from "../mcp.errors";
import { restaurantResponseSchema } from "../mcp.schemas";

export const searchRestaurantsInputSchema = z.object({
  city: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe(
      "City to search in, matched case-insensitively. Omit to search all cities.",
    ),
  query: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe("Free-text search matched against restaurant names."),
  cuisine: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .describe("Cuisine to filter by, matched case-insensitively."),
  minRating: z
    .number()
    .min(0)
    .max(5)
    .optional()
    .describe("Minimum restaurant rating (0 to 5)."),
  maxPrice: z
    .number()
    .min(0)
    .optional()
    .describe(
      "Only include restaurants with at least one dish priced at or below this amount in rupees.",
    ),
  vegFriendly: z
    .boolean()
    .optional()
    .describe("Only include restaurants with at least one vegetarian dish."),
  priceBand: z
    .number()
    .int()
    .min(1)
    .max(4)
    .optional()
    .describe(
      "Exact price band (1 cheapest to 4 most expensive), matching the REST API filter.",
    ),
  page: z.number().int().min(1).default(1).describe("1-based page number."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20)
    .describe("Maximum number of restaurants to return per page."),
});

const searchRestaurantsOutputSchema = z.object({
  items: z.array(restaurantResponseSchema),
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
});

function toText(items: RestaurantResponse[], total: number): string {
  if (items.length === 0) {
    return "No restaurants match those criteria.";
  }
  const lines = items.map(
    (r) =>
      `- ${r.name} (${r.id}) — ${r.cuisine}, ${r.city}, rating ${r.rating}, ` +
      `price band ${r.priceBand}, ${r.isAvailable ? "open now" : "closed now"}`,
  );
  return `Found ${total} restaurant(s). Showing ${items.length}:\n${lines.join("\n")}`;
}

/**
 * Delegates to restaurantService.listRestaurants. The maxPrice and
 * vegFriendly filters have no restaurant-level equivalent in the
 * existing service, so when either is set the tool resolves the
 * restaurant ids having a matching dish in ONE query
 * (menuService.findRestaurantIdsWithMatchingDish — a single dish
 * must satisfy all menu filters), intersects them with the
 * base-filtered results, then re-paginates. (This used to probe
 * each candidate restaurant's menu sequentially, which could take
 * ~120 sequential queries and blow client timeouts in production.)
 */
export function registerSearchRestaurantsTool(
  server: McpServer,
  _context: McpAuthContext,
  deps: McpServices,
): void {
  server.registerTool(
    "search_restaurants",
    {
      title: "Search restaurants",
      description:
        "Discover restaurants by city, name query, cuisine, minimum rating and price. " +
        "Use this first to find a restaurant, then call get_menu with its ID. " +
        "maxPrice and vegFriendly filter by menu contents. Closed restaurants are " +
        "included with isAvailable=false; check that flag before ordering.",
      inputSchema: searchRestaurantsInputSchema,
      outputSchema: searchRestaurantsOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const baseQuery = {
          search: input.query,
          city: input.city,
          cuisine: input.cuisine,
          minRating: input.minRating,
          priceBand: input.priceBand,
        };

        const needsMenuFilter =
          input.vegFriendly === true || input.maxPrice !== undefined;

        if (!needsMenuFilter) {
          const result = await deps.restaurants.listRestaurants({
            ...baseQuery,
            page: input.page,
            limit: input.limit,
          });
          return toolSuccess(toText(result.items, result.total), result);
        }

        const firstPage = await deps.restaurants.listRestaurants({
          ...baseQuery,
          page: 1,
          limit: 100,
        });
        const candidates = [...firstPage.items];
        for (let page = 2; page <= firstPage.totalPages; page += 1) {
          const nextPage = await deps.restaurants.listRestaurants({
            ...baseQuery,
            page,
            limit: 100,
          });
          candidates.push(...nextPage.items);
        }

        const matchingIds = new Set(
          await deps.menu.findRestaurantIdsWithMatchingDish({
            vegType: input.vegFriendly === true ? "veg" : undefined,
            maxPrice: input.maxPrice,
          }),
        );
        const filtered = candidates.filter((restaurant) =>
          matchingIds.has(restaurant.id),
        );

        const start = (input.page - 1) * input.limit;
        const items = filtered.slice(start, start + input.limit);
        const result = {
          items,
          page: input.page,
          limit: input.limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / input.limit)),
        };
        return toolSuccess(toText(items, filtered.length), result);
      } catch (err) {
        return toolError(err);
      }
    },
  );
}
