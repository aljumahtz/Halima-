import { Product, ChatMessage, Language } from "../types";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data?.error === "string" ? data.error : `Request failed with status ${response.status}`);
  }

  return data as T;
}

export const getSmartRecommendations = async (
  userPrompt: string,
  products: Product[]
): Promise<string[]> => {
  const payload = {
    userPrompt,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: p.price,
    })),
  };

  const data = await postJson<{ ids?: string[] }>("/api/gemini/recommendations", payload);
  return Array.isArray(data.ids) ? data.ids : [];
};

export const chatWithAssistant = async (
  history: ChatMessage[],
  products: Product[],
  language: Language = "en"
): Promise<string> => {
  const payload = {
    history,
    products: products.map((p) => ({
      name: p.name,
      price: p.price,
    })),
    language,
  };

  const data = await postJson<{ text?: string }>("/api/gemini/chat", payload);
  if (!data.text) {
    throw new Error(
      language === "sw"
        ? "Samahani, kuna tatizo la mtandao. Jaribu tena baadae."
        : "Sorry, I'm having trouble connecting right now."
    );
  }
  return data.text;
};

export const generateProductCopy = async (product: Product): Promise<string> => {
  const data = await postJson<{ text?: string }>("/api/gemini/product-copy", {
    product: {
      name: product.name,
      description: product.description,
    },
  });
  return data.text || product.description;
};
