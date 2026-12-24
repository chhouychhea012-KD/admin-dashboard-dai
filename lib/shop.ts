"use client";
import { products, cartItems, orders } from "@/data";
import { useLocal, useListSet } from "./use-local";
import type { Product } from "@/types/modules";
export type Listing = Product & { description?: string; tags?: string; cost?: number };
export function useCatalog() {
  return useLocal<Listing[]>("products", products);
}
export function useOrders() {
  return useLocal("orders", orders);
}
const initialCart = cartItems.map((item) => ({
  ...item,
  id: products.find((p) => p.name === item.name)?.id ?? item.id,
}));
export function useCart() {
  const [items, setItems] = useLocal("cart", initialCart);
  const [appliedPromo, setAppliedPromo] = useLocal<string | null>("promotion", null);
  const [wishlist, setWishlist] = useListSet<string>("wishlist", ["2", "5"]);
  function toggleWishlist(id: string) {
    setWishlist((old) => {
      if (old.has(id)) old.delete(id);
      else old.add(id);
      return old;
    });
  }
  function add(product: Product) {
    setItems((old) =>
      old.some((it) => it.id === product.id)
        ? old.map((it) => (it.id === product.id ? { ...it, quantity: it.quantity + 1 } : it))
        : [
            ...old,
            {
              id: product.id,
              name: product.name,
              price: product.price,
              image: product.image,
              quantity: 1,
            },
          ],
    );
  }
  const subtotal =
    items.reduce((sum, it) => sum + Math.round(it.price * 100) * it.quantity, 0) / 100;
  const discount = appliedPromo ? Math.round(subtotal * 10) / 100 : 0;
  const shipping = subtotal === 0 || subtotal - discount >= 149.99 ? 0 : 9.99;
  const total = Math.round((subtotal - discount + shipping) * 100) / 100;
  return {
    items,
    setItems,
    add,
    wishlist,
    toggleWishlist,
    appliedPromo,
    setAppliedPromo,
    subtotal,
    discount,
    shipping,
    total,
  };
}
