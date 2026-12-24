"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent, Button } from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { formatCurrency } from "@/lib/utils";
import { useCart, useCatalog } from "@/lib/shop";
import { toast } from "sonner";
import { Heart, Package } from "lucide-react";
export default function ProductDetails() {
  const [products] = useCatalog();
  const id = useSearchParams().get("id");
  const product = id ? products.find((p) => p.id === id) : products[0];
  const { add, wishlist, toggleWishlist } = useCart();
  if (!product)
    return <Link href="/app/ecommerce/products">Product unavailable. Back to products</Link>;
  const liked = wishlist.has(product.id);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Details"
        actions={
          <Link href="/app/ecommerce/cart" className="text-primary">
            View cart
          </Link>
        }
      />
      <Card className="grid gap-4 p-6 md:grid-cols-2">
        <div
          className="grid min-h-56 place-items-center rounded-xl bg-muted bg-contain bg-center bg-no-repeat"
          style={
            product.image.startsWith("data:image/")
              ? { backgroundImage: "url(" + product.image + ")" }
              : {}
          }
        >
          {!product.image.startsWith("data:") && <Package size={64} className="text-primary" />}
        </div>
        <div>
          <CardHeader>
            <CardTitle>{product.name}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>
              {product.category} · {product.sku}
            </p>
            <p className="text-2xl font-semibold">{formatCurrency(product.price)}</p>
            <p>{product.description}</p>
            <p>
              {product.stock} in stock · {product.status}
            </p>
            <div className="flex gap-2">
              <Button
                disabled={!product.stock || product.status !== "active"}
                onClick={() => {
                  add(product);
                  toast.success("Added to cart");
                }}
              >
                Add to Cart
              </Button>
              <Button
                variant="outline"
                aria-label="Toggle wishlist"
                aria-pressed={liked}
                onClick={() => toggleWishlist(product.id)}
              >
                <Heart className={liked ? "fill-destructive text-destructive" : ""} />
              </Button>
            </div>
          </CardContent>
        </div>
      </Card>
    </div>
  );
}
