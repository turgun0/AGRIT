import React, { useEffect } from "react";
import "@/App.css";

import { BrowserRouter, Route, Routes } from "react-router-dom";

import AgritLayout from "@/components/AgritLayout";

import MyFarmsPage from "@/pages/MyFarmsPage";
import MarketPage from "@/pages/MarketPage";
import AiAssistantPage from "@/pages/AiAssistantPage";
import RentalsPage from "@/pages/RentalsPage";
import CommunityPage from "@/pages/CommunityPage";
import LessonsPage from "@/pages/LessonsPage";
import NewsPage from "@/pages/NewsPage";
import SettingsPage from "@/pages/SettingsPage";
import CalendarPage from "@/pages/CalendarPage";
import NazoratPage from "@/pages/NazoratPage";
import PhotoAiPage from "@/pages/PhotoAiPage";
import PhotoAiHistoryPage from "@/pages/PhotoAiHistoryPage";
import AssetsListPage from "@/pages/AssetsListPage";
import AssetDetailPage from "@/pages/AssetDetailPage";

import { seedDemo } from "@/lib/agritApi";

export default function App() {
  useEffect(() => {
    // Demo seed (idempotent)
    seedDemo().catch(() => {
      // ignore
    });
  }, []);

  return (
    <div data-testid="app-root" className="min-h-screen">
      <BrowserRouter>
        <Routes>
          <Route element={<AgritLayout />}> 
            <Route path="/" element={<MyFarmsPage />} />
            <Route path="/market" element={<MarketPage />} />
            <Route path="/ai" element={<AiAssistantPage />} />
            <Route path="/rentals" element={<RentalsPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/lessons" element={<LessonsPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* sub-pages */}
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/nazorat" element={<NazoratPage />} />
            <Route path="/photo-ai" element={<PhotoAiPage />} />
            <Route path="/photo-ai/history" element={<PhotoAiHistoryPage />} />
            <Route path="/assets/:type" element={<AssetsListPage />} />
            <Route path="/asset/:assetId" element={<AssetDetailPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </div>
  );
}
