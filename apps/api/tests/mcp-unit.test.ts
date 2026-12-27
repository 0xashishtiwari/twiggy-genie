import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/utils/api-error";
import type {
  McpAuthContext,
  McpServices,
} from "../src/modules/mcp/mcp.context";
import { createMcpServer } from "../src/modules/mcp/mcp.server";

vi.hoisted(() => {
  process.env["DATABASE_URL"] = "postgresql://fake:fake@localhost:5432/fake";
  process.env["JWT_SECRET"] = "test-secret-with-at-least-32-characters";
  process.env["NODE_ENV"] = "test";
  process.env["WEB_URL"] = "http://localhost:3000";
});

const CONTEXT: McpAuthContext = {
  userId: "user-from-token",
  email: "token-user@example.com",
  name: "Token User",
  sessionId: "session-1",
  authMethod: "jwt",
};

const restaurant = {
  id: "R001",
  name: "Chaat Hub 1",
  city: "Bengaluru",
  cuisine: "South Indian",
  description: "Tasty",
  lat: 13.04,
  lng: 77.61,
  rating: 4.7,
  openHours: "10:00-23:00",
  isOpen: true,
  isAvailable: true,
  priceBand: 2,
};

const dish = {
  id: "D0001",
  restaurantId: "R001",
  name: "Mysore Masala Dosa",
  vegType: "veg",
  jainFriendly: true,
  spiceLevel: 4,
  allergens: [],
  price: 343,
  prepMinutes: 10,
  rating: 4.1,
};

const cart = {
  id: "cart-1",
  restaurant,
  items: [
    {
      id: "item-1",
      dishId: "D0001",
      dishName: "Mysore Masala Dosa",
      quantity: 1,
      unitPrice: 343,
      itemTotal: 343,
    },
  ],
  subtotal: 343,
  totalItemCount: 1,
};

const orderItems = [
  {
    dishId: "D0001",
    dishName: "Mysore Masala Dosa",
    quantity: 1,
    unitPrice: 343,
    itemTotal: 343,
  },
];

const iso = "2026-12-25T10:00:00.000Z";

const preview = {
  confirmationId: "confirmation-1",
  expiresAt: iso,
  restaurant,
  items: [{ ...orderItems[0], priceChanged: false }],
  subtotal: 343,
  deliveryFee: 40,
  total: 383,
  requiresAdditionalConfirmation: false,
  deliveryAddress: "Home, Bengaluru",
  estimatedDeliveryMinutes: 35,
  estimatedDeliveryAt: iso,
};

const tracking = {
  orderId: "order-1",
  status: "PLACED",
  estimatedDeliveryAt: iso,
  placedAt: iso,
  history: [{ previousStatus: null, newStatus: "PLACED", createdAt: iso }],
};

const serviceOrder = {
  id: "order-1",
  status: "PLACED",
  restaurant,
  items: orderItems,
  subtotal: 343,
  deliveryFee: 40,
  total: 383,
  deliveryAddress: "Home, Bengaluru",
  deliveryLatitude: 12.97,
  deliveryLongitude: 77.59,
  estimatedDeliveryAt: iso,
  cancelledAt: null,
  cancellationReason: null,
  createdAt: iso,
  updatedAt: iso,
};

function makeMockDeps() {
  return {
    restaurants: {
      listRestaurants: vi.fn(async () => ({
        items: [restaurant],
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
      })),
      getRestaurantById: vi.fn(async () => restaurant),
      checkRestaurantAvailability: vi.fn(),
      toRestaurantResponse: vi.fn(),
    },
    menu: {
      getRestaurantMenu: vi.fn(async () => ({
        items: [dish],
        page: 1,
        limit: 25,
        total: 1,
        totalPages: 1,
      })),
      searchDishes: vi.fn(async () => ({
        items: [dish],
        page: 1,
        limit: 25,
        total: 1,
        totalPages: 1,
      })),
      findRestaurantIdsWithMatchingDish: vi.fn(async () => [restaurant.id]),
      getDishById: vi.fn(async () => dish),
      toDishResponse: vi.fn(),
    },
    cart: {
      getCart: vi.fn(async () => cart),
      addItem: vi.fn(async () => cart),
      updateItemQuantity: vi.fn(),
      removeItem: vi.fn(),
      clearCart: vi.fn(),
      assertDishAllowedForProfile: vi.fn(),
    },
    checkout: {
      createPreview: vi.fn(async () => preview),
      confirmOrder: vi.fn(async () => ({
        id: "order-1",
        status: "PLACED",
        restaurantId: "R001",
        subtotal: 343,
        deliveryFee: 40,
        total: 383,
        deliveryAddress: "Home, Bengaluru",
        estimatedDeliveryAt: iso,
        items: orderItems,
        createdAt: iso,
      })),
    },
    orders: {
      trackOrder: vi.fn(async () => tracking),
      getOrder: vi.fn(async () => serviceOrder),
      cancelOrder: vi.fn(async () => ({
        ...serviceOrder,
        status: "CANCELLED",
      })),
      listOrders: vi.fn(),
      toOrderResponse: vi.fn(),
    },
  };
}

type MockDeps = ReturnType<typeof makeMockDeps>;

let openClient: Client | undefined;
let openServer: ReturnType<typeof createMcpServer> | undefined;

afterEach(async () => {
  await openClient?.close();
  await openServer?.close();
  openClient = undefined;
  openServer = undefined;
});

async function connect(deps: MockDeps): Promise<Client> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  openServer = createMcpServer(CONTEXT, deps as unknown as McpServices);
  await openServer.connect(serverTransport);
  openClient = new Client({ name: "mcp-unit-test", version: "0.1.0" });
  await openClient.connect(clientTransport);
  return openClient;
}

function textOf(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const content = result.content as
    { type: string; text?: string }[] | undefined;
  const first = content?.[0];
  return first?.type === "text" && typeof first.text === "string"
    ? first.text
    : "";
}

describe("createMcpServer (in-memory, mocked services)", () => {
  it("registers exactly the ten commerce tools", async () => {
    const client = await connect(makeMockDeps());
    const listed = await client.listTools();
    expect(listed.tools.map((t) => t.name).sort()).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "list_orders",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "update_preferences",
      "view_cart",
    ]);
  });

  it("delegates search_restaurants to the restaurant service", async () => {
    const deps = makeMockDeps();
    const client = await connect(deps);
    const result = await client.callTool({
      name: "search_restaurants",
      arguments: { city: "Bengaluru", minRating: 4.5 },
    });
    expect(result.isError).not.toBe(true);
    expect(deps.restaurants.listRestaurants).toHaveBeenCalledWith(
      expect.objectContaining({ city: "Bengaluru", minRating: 4.5, page: 1 }),
    );
    expect(result.structuredContent).toMatchObject({
      items: [{ id: "R001" }],
      total: 1,
    });
  });

  it("never lets tool arguments spoof the user ID", async () => {
    const deps = makeMockDeps();
    const client = await connect(deps);

    await client.callTool({
      name: "view_cart",
      arguments: { userId: "victim-user" },
    });
    expect(deps.cart.getCart).toHaveBeenCalledWith(CONTEXT.userId);
    expect(deps.cart.getCart).not.toHaveBeenCalledWith("victim-user");

    await client.callTool({
      name: "add_to_cart",
      arguments: { dishId: "D0001", quantity: 2, userId: "victim-user" },
    });
    expect(deps.cart.addItem).toHaveBeenCalledWith(CONTEXT.userId, {
      dishId: "D0001",
      quantity: 2,
    });
  });

  it("passes the token user to every user-scoped tool", async () => {
    const deps = makeMockDeps();
    const client = await connect(deps);
    const orderId = "123e4567-e89b-12d3-a456-426614174000";

    await client.callTool({ name: "preview_order", arguments: {} });
    expect(deps.checkout.createPreview).toHaveBeenCalledWith(CONTEXT.userId);

    await client.callTool({
      name: "place_order",
      arguments: { confirmationId: "confirmation-1" },
    });
    expect(deps.checkout.confirmOrder).toHaveBeenCalledWith(
      CONTEXT.userId,
      expect.objectContaining({ confirmationId: "confirmation-1" }),
    );

    await client.callTool({ name: "track_order", arguments: { orderId } });
    expect(deps.orders.trackOrder).toHaveBeenCalledWith(
      CONTEXT.userId,
      orderId,
    );
    expect(deps.orders.getOrder).toHaveBeenCalledWith(CONTEXT.userId, orderId);

    await client.callTool({
      name: "cancel_order",
      arguments: { orderId, reason: "changed plans" },
    });
    expect(deps.orders.cancelOrder).toHaveBeenCalledWith(
      CONTEXT.userId,
      orderId,
      { reason: "changed plans" },
    );
  });

  it("surfaces ApiError messages but sanitizes unexpected errors", async () => {
    const deps = makeMockDeps();
    deps.orders.trackOrder.mockRejectedValue(
      ApiError.notFound("Order not found"),
    );
    deps.cart.getCart.mockRejectedValue(
      new Error(
        "connect failed: postgresql://user:hunter2@db.internal:5432/db",
      ),
    );
    const client = await connect(deps);

    const notFound = await client.callTool({
      name: "track_order",
      arguments: { orderId: "123e4567-e89b-12d3-a456-426614174000" },
    });
    expect(notFound.isError).toBe(true);
    expect(textOf(notFound)).toBe("Order not found");

    const generic = await client.callTool({ name: "view_cart", arguments: {} });
    expect(generic.isError).toBe(true);
    const text = textOf(generic);
    expect(text).toBe("Tool execution failed. Please try again.");
    expect(text).not.toContain("hunter2");
    expect(text).not.toContain("postgresql");
  });

  it("instructs the client to seek explicit approval above ₹2,000", async () => {
    const deps = makeMockDeps();
    deps.checkout.createPreview.mockResolvedValue({
      ...preview,
      total: 2500,
      requiresAdditionalConfirmation: true,
    });
    const client = await connect(deps);
    const result = await client.callTool({
      name: "preview_order",
      arguments: {},
    });
    expect(result.isError).not.toBe(true);
    const text = textOf(result);
    expect(text).toContain("₹2,000");
    expect(text).toContain("highValueConfirmed=true");
  });
});
