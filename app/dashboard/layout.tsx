import type { Metadata } from "next";
import Navbar from "@/components/CommonUI/Navbar";
import SellerIdentitySync from "@/components/Analytics/SellerIdentitySync";
import { MacUIProvider } from "@/components/UI/MacUIProvider";
import { getCachedConnectedIg } from "@/lib/instagram/analyticsServer";
import { getCachedSellerContext } from "@/utils/sellerServer";

export const metadata: Metadata = {
  title: "Dashboard | MetricMart Sellers",
  description:
    "Manage your digital products, orders, payouts, and optional sales channels.",
};

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { user, profile } = await getCachedSellerContext();
  const connectedIg = user ? await getCachedConnectedIg(user.id) : null;

  return (
    <MacUIProvider>
      <div className="min-h-dvh bg-white flex flex-col md:flex-row">
        <SellerIdentitySync userId={user?.id ?? null} />
        <Navbar
          sellerName={profile?.full_name || "Seller"}
          sellerEmail={profile?.email || ""}
          storeHandle={profile?.store_handle || ""}
          instagramConnected={Boolean(connectedIg)}
        />
        <main className="relative z-0 flex-1 min-w-0 w-full overflow-x-hidden bg-white pt-14 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pt-0 md:pb-0">
          <div className="w-full max-w-full md:max-w-[1120px] md:mx-auto px-4 py-4 md:px-7 md:py-6">
            {children}
          </div>
        </main>
      </div>
    </MacUIProvider>
  );
}
