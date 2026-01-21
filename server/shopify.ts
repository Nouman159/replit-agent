import type { CardOrder } from "@shared/schema";

interface ShopifyDraftOrderLineItem {
  title: string;
  price: string;
  quantity: number;
  variant_id?: number;
}

interface ShopifyShippingAddress {
  first_name: string;
  last_name: string;
  address1: string;
  address2?: string;
  city: string;
  province: string;
  zip: string;
  country: string;
}

interface ShopifyDraftOrderInput {
  line_items: ShopifyDraftOrderLineItem[];
  shipping_address: ShopifyShippingAddress;
  note?: string;
  tags?: string[];
  email?: string;
}

interface ShopifyDraftOrderResponse {
  draft_order: {
    id: number;
    order_id?: number;
    name: string;
    status: string;
    total_price: string;
  };
}

class ShopifyService {
  private shopDomain: string | undefined;
  private accessToken: string | undefined;
  private variantId: string | undefined;
  private apiVersion = "2024-01";

  constructor() {
    this.shopDomain = process.env.SHOPIFY_SHOP_DOMAIN;
    this.accessToken = process.env.SHOPIFY_ACCESS_TOKEN;
    this.variantId = process.env.SHOPIFY_KEEPSAKE_VARIANT_ID;
  }

  isConfigured(): boolean {
    return !!(this.shopDomain && this.accessToken);
  }

  private getBaseUrl(): string {
    return `https://${this.shopDomain}/admin/api/${this.apiVersion}`;
  }

  private async request<T>(endpoint: string, method: string, body?: object): Promise<T> {
    if (!this.isConfigured()) {
      throw new Error("Shopify is not configured. Missing SHOPIFY_SHOP_DOMAIN or SHOPIFY_ACCESS_TOKEN");
    }

    const response = await fetch(`${this.getBaseUrl()}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": this.accessToken!,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Shopify API error (${response.status}): ${errorText}`);
    }

    return response.json() as Promise<T>;
  }

  async createDraftOrderFromCardOrder(
    cardOrder: CardOrder,
    projectName?: string,
    customerEmail?: string
  ): Promise<{ orderId: string; orderNumber: string }> {
    const nameParts = cardOrder.shippingName.split(" ");
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    const lineItems: ShopifyDraftOrderLineItem[] = [];
    const priceInCents = cardOrder.priceInCents ?? 10000;

    if (this.variantId) {
      lineItems.push({
        title: "Keepsake Video Card",
        price: (priceInCents / 100).toFixed(2),
        quantity: 1,
        variant_id: parseInt(this.variantId, 10),
      });
    } else {
      lineItems.push({
        title: "Keepsake Video Card",
        price: (priceInCents / 100).toFixed(2),
        quantity: 1,
      });
    }

    const draftOrderInput: ShopifyDraftOrderInput = {
      line_items: lineItems,
      shipping_address: {
        first_name: firstName,
        last_name: lastName,
        address1: cardOrder.shippingAddress1,
        address2: cardOrder.shippingAddress2 || undefined,
        city: cardOrder.shippingCity,
        province: cardOrder.shippingState,
        zip: cardOrder.shippingZip,
        country: cardOrder.shippingCountry || "US",
      },
      note: projectName ? `103Legacy Project: ${projectName}` : undefined,
      tags: ["103Legacy", "keepsake-card"],
      email: customerEmail,
    };

    const response = await this.request<ShopifyDraftOrderResponse>(
      "/draft_orders.json",
      "POST",
      { draft_order: draftOrderInput }
    );

    return {
      orderId: response.draft_order.id.toString(),
      orderNumber: response.draft_order.name,
    };
  }

  async completeDraftOrder(draftOrderId: string): Promise<{ orderId: string; orderNumber: string }> {
    const response = await this.request<ShopifyDraftOrderResponse>(
      `/draft_orders/${draftOrderId}/complete.json`,
      "PUT"
    );

    return {
      orderId: response.draft_order.order_id?.toString() || response.draft_order.id.toString(),
      orderNumber: response.draft_order.name,
    };
  }
}

export const shopifyService = new ShopifyService();
