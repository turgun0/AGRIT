import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Plus, Search, TrendingDown, TrendingUp, Minus } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { bootstrap, createMarketListing, getMarketInsights, getRoleValue, listMarketListings } from "@/lib/agritApi";

function trendIcon(trend) {
  if (trend === "up") return TrendingUp;
  if (trend === "down") return TrendingDown;
  return Minus;
}

export default function MarketPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [items, setItems] = useState([]);
  const [insights, setInsights] = useState(null);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    category: "crops",
    name: "",
    price_uzs: "",
    location: "",
    region: "Toshkent",
    image_base64: null,
  });

  const isAdmin = getRoleValue() === "admin";

  async function reload(nextTab = tab) {
    const b = await bootstrap();
    setBoot(b);

    const params = {
      tab: nextTab === "all" ? undefined : nextTab,
      region: region || undefined,
      q: q || undefined,
    };

    const list = await listMarketListings(params);
    setItems(list);

    // insights for region/category
    const profRegion = b?.profile?.region || "Toshkent";
    const cat = nextTab === "all" ? "crops" : nextTab;
    try {
      const ins = await getMarketInsights(profRegion, cat);
      setInsights(ins);
    } catch {
      setInsights(null);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    reload(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const display = useMemo(() => items || [], [items]);

  const insightTrend = insights?.trend || "flat";
  const InsightIcon = trendIcon(insightTrend);

  async function onCreate() {
    await createMarketListing({
      category: form.category,
      name: form.name,
      price_uzs: Number(form.price_uzs || 0),
      location: form.location,
      region: form.region,
      image_base64: form.image_base64,
    });
    setOpen(false);
    setForm((s) => ({ ...s, name: "", price_uzs: "", location: "" }));
    await reload(tab);
  }

  return (
    <div data-testid="page-market" className="mx-auto max-w-3xl">
      <TopBar title="Market" subtitle={boot?.profile?.region || ""} weather={boot?.weather} />

      <div className="px-4 pb-6">
        <div className="rounded-3xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-base font-semibold">Agro Market</div>
              <div data-testid="market-subtitle" className="mt-1 text-sm text-muted-foreground">
                Sotish / sotib olish + narx trend
              </div>
            </div>
            <Button
              data-testid="market-add-button"
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              E’lon
            </Button>
          </div>

          <div className="mt-4 grid gap-2">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                data-testid="market-search-input"
                className="rounded-2xl"
                placeholder="Qidirish..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") reload(tab);
                }}
              />
              <Button data-testid="market-search-button" variant="secondary" className="rounded-2xl" onClick={() => reload(tab)}>
                Qidir
              </Button>
            </div>
            <Input
              data-testid="market-region-filter-input"
              className="rounded-2xl"
              placeholder="Hudud filtri (ixtiyoriy)"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") reload(tab);
              }}
            />
          </div>

          <div className="mt-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList data-testid="market-tabs" className="w-full rounded-2xl bg-secondary">
                <TabsTrigger data-testid="market-tab-all" className="rounded-2xl" value="all">
                  All
                </TabsTrigger>
                <TabsTrigger data-testid="market-tab-crops" className="rounded-2xl" value="crops">
                  Crops
                </TabsTrigger>
                <TabsTrigger data-testid="market-tab-livestock" className="rounded-2xl" value="livestock">
                  Livestock
                </TabsTrigger>
                <TabsTrigger data-testid="market-tab-equipment" className="rounded-2xl" value="equipment">
                  Equipment
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-border bg-gradient-to-b from-secondary/80 to-background p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-base font-semibold">Market Intelligence</div>
              <div data-testid="market-insights-reco" className="mt-1 text-sm text-muted-foreground">
                {insights?.recommendation || "Hisoblanmoqda..."}
              </div>
            </div>
            <Badge data-testid="market-insights-trend" className="rounded-full bg-primary text-primary-foreground">
              <InsightIcon className="mr-2 h-4 w-4" />
              {insightTrend}
            </Badge>
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          {display.map((it) => {
            const trend = it.price_history?.length ? (it.price_history[it.price_history.length - 1].price_uzs >= it.price_history[0].price_uzs ? "up" : "down") : "flat";
            const TIcon = trendIcon(trend);
            return (
              <Card data-testid={`market-card-${it.id}`} key={it.id} className="rounded-3xl">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div data-testid={`market-card-name-${it.id}`} className="text-base font-semibold truncate">
                        {it.name}
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">
                        <span data-testid={`market-card-price-${it.id}`} className="text-foreground font-semibold">
                          {it.price_uzs.toLocaleString()} so‘m
                        </span>
                        <span className="mx-2">•</span>
                        <span data-testid={`market-card-location-${it.id}`}>{it.location}</span>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">Hudud: {it.region}</div>
                      {isAdmin ? (
                        <div data-testid={`market-card-status-${it.id}`} className="mt-1 text-xs">
                          Status: <span className="font-medium">{it.status}</span>
                        </div>
                      ) : null}
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <Badge data-testid={`market-card-trend-${it.id}`} variant="secondary" className="rounded-full gap-1">
                        <TIcon className="h-3.5 w-3.5" />
                        {trend}
                      </Badge>
                      <Button
                        data-testid={`market-card-contact-${it.id}`}
                        className="rounded-full bg-accent text-accent-foreground hover:bg-accent/90"
                        onClick={() => nav("/community")}
                      >
                        Aloqa
                        <ChevronRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {display.length ? null : (
            <div data-testid="market-empty" className="rounded-3xl border border-border bg-card p-5">
              <div className="text-base font-semibold">Hozircha e’lon yo‘q</div>
              <div className="mt-2 text-sm text-muted-foreground">Filtrlarni o‘zgartiring yoki e’lon qo‘shing.</div>
            </div>
          )}
        </div>

        {isAdmin ? (
          <div data-testid="market-admin-hint" className="mt-4 rounded-2xl border border-border bg-secondary/60 p-4 text-sm text-muted-foreground">
            Admin rejim: pending e’lonlar ham ko‘rinadi (tasdiqlash Settings’da).
          </div>
        ) : null}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="market-add-dialog" className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="market-add-dialog-title">Market e’loni</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid gap-2">
              <Label>Kategoriya</Label>
              <Select value={form.category} onValueChange={(v) => setForm((s) => ({ ...s, category: v }))}>
                <SelectTrigger data-testid="market-add-category" className="rounded-2xl">
                  <SelectValue placeholder="Tanlang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem data-testid="market-add-cat-crops" value="crops">Crops</SelectItem>
                  <SelectItem data-testid="market-add-cat-livestock" value="livestock">Livestock</SelectItem>
                  <SelectItem data-testid="market-add-cat-equipment" value="equipment">Equipment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Nomi</Label>
              <Input data-testid="market-add-name" className="rounded-2xl" value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Narx (so‘m)</Label>
                <Input data-testid="market-add-price" className="rounded-2xl" value={form.price_uzs} onChange={(e) => setForm((s) => ({ ...s, price_uzs: e.target.value }))} />
              </div>
              <div className="grid gap-2">
                <Label>Hudud</Label>
                <Input data-testid="market-add-region" className="rounded-2xl" value={form.region} onChange={(e) => setForm((s) => ({ ...s, region: e.target.value }))} />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Joylashuv</Label>
              <Input data-testid="market-add-location" className="rounded-2xl" value={form.location} onChange={(e) => setForm((s) => ({ ...s, location: e.target.value }))} />
            </div>

            <Button
              data-testid="market-add-submit"
              className="w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={onCreate}
              disabled={!form.name || !form.price_uzs || !form.location}
            >
              Yuborish (admin tasdiqlaydi)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
