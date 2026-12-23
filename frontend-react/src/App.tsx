import { Navigate, Route, Routes } from "react-router-dom";

import HomePage from "@/pages/public/HomePage";
import AuctionsPage from "@/pages/public/AuctionsPage";
import AuctionRoomPage from "@/pages/public/AuctionRoomPage";
import ExpertVerifyPage from "@/pages/public/ExpertVerifyPage";
import AuthPage from "@/pages/public/AuthPage";

import DashboardPage from "@/pages/user/DashboardPage";
import KycPage from "@/pages/user/KycPage";
import ProfilePage from "@/pages/user/ProfilePage";
import NotificationsPage from "@/pages/user/NotificationsPage";
import BuyerBidsPage from "@/pages/user/BuyerBidsPage";
import PaymentsPage from "@/pages/user/PaymentsPage";
import InvoicePage from "@/pages/user/InvoicePage";
import SellerProductsPage from "@/pages/user/SellerProductsPage";
import SellerAuctionsPage from "@/pages/user/SellerAuctionsPage";
import OrdersPage from "@/pages/user/OrdersPage";
import OrderDetailPage from "@/pages/user/OrderDetailPage";
import DisputesPage from "@/pages/user/DisputesPage";
import DisputeDetailPage from "@/pages/user/DisputeDetailPage";

import AdminDashboardPage from "@/pages/admin/AdminDashboardPage";
import AdminKycPage from "@/pages/admin/AdminKycPage";
import AdminUsersPage from "@/pages/admin/AdminUsersPage";
import AdminExpertsPage from "@/pages/admin/AdminExpertsPage";
import AdminCategoriesPage from "@/pages/admin/AdminCategoriesPage";
import AdminProductsPage from "@/pages/admin/AdminProductsPage";
import AdminAuctionsPage from "@/pages/admin/AdminAuctionsPage";
import AdminOrdersPage from "@/pages/admin/AdminOrdersPage";
import AdminFinancePage from "@/pages/admin/AdminFinancePage";
import AdminDisputesPage from "@/pages/admin/AdminDisputesPage";
import AdminReportsPage from "@/pages/admin/AdminReportsPage";
import AdminSettingsPage from "@/pages/admin/AdminSettingsPage";

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/auctions" element={<AuctionsPage />} />
      <Route path="/auctions/:id" element={<AuctionRoomPage />} />
      <Route path="/expert/verify" element={<ExpertVerifyPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/login" element={<AuthPage initialMode="login" />} />
      <Route path="/register" element={<AuthPage initialMode="register" />} />

      {/* User / Buyer / Seller Routes */}
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/kyc" element={<KycPage />} />
      <Route path="/addresses" element={<Navigate to="/kyc?tab=addresses" replace />} />
      <Route path="/profile" element={<ProfilePage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/buyer/bids" element={<BuyerBidsPage />} />
      <Route path="/payments" element={<PaymentsPage />} />
      <Route path="/payments/:id/invoice" element={<InvoicePage />} />
      <Route path="/seller/products" element={<SellerProductsPage />} />
      <Route path="/seller/auctions" element={<SellerAuctionsPage />} />
      <Route path="/orders" element={<OrdersPage />} />
      <Route path="/orders/:id" element={<OrderDetailPage />} />
      <Route path="/disputes" element={<DisputesPage />} />
      <Route path="/disputes/:id" element={<DisputeDetailPage />} />

      {/* Admin Routes */}
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route path="/admin/kyc" element={<AdminKycPage />} />
      <Route path="/admin/users" element={<AdminUsersPage />} />
      <Route path="/admin/experts" element={<AdminExpertsPage />} />
      <Route path="/admin/categories" element={<AdminCategoriesPage />} />
      <Route path="/admin/products" element={<AdminProductsPage />} />
      <Route path="/admin/auctions" element={<AdminAuctionsPage />} />
      <Route path="/admin/orders" element={<AdminOrdersPage />} />
      <Route path="/admin/finance" element={<AdminFinancePage />} />
      <Route path="/admin/disputes" element={<AdminDisputesPage />} />
      <Route path="/admin/reports" element={<AdminReportsPage />} />
      <Route path="/admin/settings" element={<AdminSettingsPage />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
