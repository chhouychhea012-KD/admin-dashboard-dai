"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent, Button } from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { formatCurrency } from "@/lib/utils";
import { useOrders } from "@/lib/shop";
export default function OrderDetails() {
  const [orders, save] = useOrders();
  const id = useSearchParams().get("id");
  const order = id ? orders.find((o) => o.id === id) : orders[0];
  if (!order) return <Link href="/app/ecommerce/orders">Order unavailable. Back to orders</Link>;
  return (
    <div className="space-y-6">
      <PageHeader
        title={"Order " + order.orderNo}
        description={order.date + " · " + order.status}
        actions={
          <>
            <Button
              variant="outline"
              disabled={order.payment !== "paid"}
              onClick={() => {
                if (window.confirm("Refund this demo order?"))
                  save((old) =>
                    old.map((o) => (o.id === order.id ? { ...o, payment: "refunded" } : o)),
                  );
              }}
            >
              {order.payment === "refunded" ? "Refunded" : "Refund"}
            </Button>
            <Button onClick={() => window.print()}>Print Invoice</Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Invoice</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {[
              ["Items", order.items],
              ["Subtotal", formatCurrency(order.subtotal)],
              ["Shipping", formatCurrency(order.shipping)],
              ["Tax", formatCurrency(order.tax)],
              ["Total", formatCurrency(order.total)],
              ["Payment", order.method + " · " + order.payment],
            ].map(([label, value]) => (
              <div className="flex justify-between border-b pb-3" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Customer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p>{order.customer}</p>
            <p>{order.email}</p>
            <h3 className="font-semibold">Shipping address</h3>
            <p>{order.address}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
