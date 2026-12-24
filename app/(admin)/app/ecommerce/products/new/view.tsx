"use client";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { useCatalog, type Listing } from "@/lib/shop";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
export default function NewProductPage() {
  const [products, save] = useCatalog();
  const id = useSearchParams().get("id");
  const product = products.find((p) => p.id === id);
  const router = useRouter();
  const [image, setImage] = useState("");
  const [reading, setReading] = useState(false);
  function upload(file?: File) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 500000)
      return void toast.error("Choose an image under 500 KB");
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.onerror = () => toast.error("Image could not be read");
    reader.onloadend = () => setReading(false);
    setReading(true);
    reader.readAsDataURL(file);
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const draft = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    if (!get("name") || (!draft && (!get("sku") || !get("price") || !get("category"))))
      return toast.error("Enter a name. Publishing also requires a SKU, price and category.");
    if (
      get("sku") &&
      products.some((p) => p.id !== id && p.sku.toLowerCase() === get("sku").toLowerCase())
    )
      return toast.error("SKU already exists");
    const item: Listing = {
      id: product?.id ?? crypto.randomUUID(),
      name: get("name"),
      sku: get("sku"),
      price: Number(get("price")),
      comparePrice: get("comparePrice") ? Number(get("comparePrice")) : undefined,
      stock: Number(get("stock")),
      category: get("category") || "Uncategorized",
      description: get("description"),
      cost: Number(get("cost")),
      tags: get("tags"),
      image: image || product?.image || "",
      status: draft ? "draft" : "active",
    };
    try {
      save((old) => [item, ...old.filter((p) => p.id !== item.id)]);
    } catch {
      return toast.error("Storage full. Try a smaller image.");
    }
    toast.success(draft ? "Draft saved" : "Product published");
    router.push("/app/ecommerce/products");
  }

  return (
    <form key={product?.id} className="space-y-6" onSubmit={submit}>
      <PageHeader title={product ? "Edit Product" : "Add Product"} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>General Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Product Name"
                name="name"
                defaultValue={product?.name}
                placeholder="Enter product name"
              />
              <Textarea
                label="Description"
                name="description"
                defaultValue={product?.description}
                className="min-h-[120px]"
                placeholder="Enter product description..."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pricing</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Price"
                  name="price"
                  defaultValue={product?.price}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="$0.00"
                />
                <Input
                  label="Compare at Price"
                  name="comparePrice"
                  defaultValue={product?.comparePrice}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="$0.00"
                  hint="Optional original price"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Cost per Item"
                  name="cost"
                  defaultValue={product?.cost}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="$0.00"
                />
                <Input label="SKU" name="sku" defaultValue={product?.sku} placeholder="Enter SKU" />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Organization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Category"
                name="category"
                defaultValue={product?.category}
                placeholder="Select category"
              />
              <Input
                label="Tags"
                name="tags"
                defaultValue={product?.tags}
                placeholder="Add tags"
                hint="Separate with commas"
              />
              <Input
                label="Stock Quantity"
                name="stock"
                defaultValue={product?.stock}
                type="number"
                min="0"
                step="1"
                placeholder="0"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Media</CardTitle>
            </CardHeader>
            <CardContent>
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  upload(e.dataTransfer.files[0]);
                }}
                className="block cursor-pointer rounded-lg border-2 border-dashed p-5 text-sm"
              >
                Drop an image here or choose a file (500 KB max)
                <input
                  className="block w-full mt-3"
                  type="file"
                  accept="image/*"
                  onChange={(e) => upload(e.target.files?.[0])}
                />
                {(image || product?.image?.startsWith("data:")) && (
                  <span
                    className="block h-24 bg-contain bg-center bg-no-repeat"
                    style={{ backgroundImage: "url(" + (image || product?.image) + ")" }}
                  />
                )}
              </label>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button disabled={reading} type="submit" value="draft" variant="outline">
          Save as Draft
        </Button>
        <Button disabled={reading} type="submit" value="active">
          Publish Product
        </Button>
      </div>
    </form>
  );
}
