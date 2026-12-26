import type { Metadata } from "next";
import Navbar from "@/components/CommonUI/Navbar";
import SellerIdentitySync from "@/components/Analytics/SellerIdentitySync";
import { getCachedSellerContext } from "@/utils/sellerServer";

export const metadata: Metadata = {
  title: "Dashboard | Sellers Club",
  description:
    "View your sales performance, recent products, and quick actions on your Sellers Club dashboard.",
};

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { user, profile } = await getCachedSellerContext();

  return (
    <div className="min-h-screen bg-[#F7F7F8] flex flex-col lg:flex-row">
      <SellerIdentitySync userId={user?.id ?? null} />
      <Navbar
        sellerName={profile?.full_name || "Sellers Club"}
        sellerEmail={profile?.email || ""}
      />
      <div className="flex-1 min-w-0 pt-14 pb-20 lg:pt-2 lg:pb-2 lg:pr-2 flex">
        <div className="w-full flex-1 min-w-0 bg-white lg:rounded-2xl lg:border lg:border-gray-200/80 lg:shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-x-clip">
          {children}
        </div>
      </div>
    </div>
  );
}
