"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui";
import { PageHeader } from "@/components/layout/page-header";
import { formatCurrency } from "@/lib/utils";
import { customers } from "@/data";
import { useOrders } from "@/lib/shop";
export default function CustomerDetails() {
  const [orders] = useOrders();
  const id = useSearchParams().get("id");
  const customer = id ? customers.find((c) => c.id === id) : customers[0];
  if (!customer) return <Link href="/app/ecommerce/customers">Back to customers</Link>;
  const recent = orders.filter((o) => o.customer === customer.name);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Details"
        description={customer.status + " since " + customer.joined}
      />
      <Card>
        <CardHeader>
          <CardTitle>{customer.name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p>
            {customer.email} · {customer.phone}
          </p>
          <p>
            {customer.orders} orders · {formatCurrency(customer.spent)} spent ·{" "}
            {formatCurrency(customer.spent / Math.max(1, customer.orders))} average
          </p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recent Orders</CardTitle>
        </CardHeader>
        <CardContent>
          {recent.map((o) => (
            <Link
              className="block text-primary py-2"
              key={o.id}
              href={"/app/ecommerce/orders/details?id=" + o.id}
            >
              {o.orderNo} · {o.date} · {formatCurrency(o.total)}
            </Link>
          ))}
          {!recent.length && <p>Last order {customer.lastOrder}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
