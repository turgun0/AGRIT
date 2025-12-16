/* eslint-disable react/no-unescaped-entities */
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Plus,
  Search,
  TrendingDown,
  TrendingUp,
  Minus,
  BadgeCheck,
  BadgeAlert,
  BadgeMinus,
} from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import {
  bootstrap,
  createMarketListing,
  getMarketInsights,
  getRoleValue,
  listMarketListings,
} from "@/lib/agritApi";

function trendIcon(trend) {
  if (trend === "up") return TrendingUp;
  if (trend === "down") return TrendingDown;
  return Minus;
}

function availabilityBadge(av) {
  if (av === "available") {
    return { cls: "bg-primary text-primary-foreground", label: "mavjud", Icon: BadgeCheck };
  }
  if (av === "limited") {
    return { cls: "bg-accent text-accent-foreground", label: "cheklangan", Icon: BadgeAlert };
  }
  return { cls: "bg-muted text-muted-foreground", label: "muddat tugagan", Icon: BadgeMinus };
}

export default function MarketPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [tab, setTab] = useState("all");
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [items, setItems] = useState([]);
  const [insights, setInsights] = useState(null);

  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(null);

  const [form, setForm] = useState({
    category: "crops",
    name: "",
    price_uzs: "",
    location: "",
    region: "Toshkent",
    availability: "available",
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

  const display = useMemo(() => {
    let list = items || [];
    const min = Number(minPrice || 0);
    const max = Number(maxPrice || 0);
    if (minPrice) list = list.filter((x) => (x.price_uzs || 0) >= min);
    if (maxPrice) list = list.filter((x) => (x.price_uzs || 0) <= max);
    return list;
  }, [items, minPrice, maxPrice]);

  const insightTrend = insights?.trend || "flat";
  const InsightIcon = trendIcon(insightTrend);

  async function onCreate() {
    await createMarketListing({
      category: form.category,
      name: form.name,
      price_uzs: Number(form.price_uzs || 0),
      location: form.location,
      region: form.region,
      availability: form.availability,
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
        <div className="rounded-[12px] border border-border bg-card p-4 shadow-[var(--agrit-shadow)]">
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
              E’lon berish
            </Button>
          </div>

          <div className="mt-4 grid gap-2">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                data-testid="market-search-input"
                className="rounded-2xl"
                placeholder="Izlash…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") reload(tab);
                }}
              />
              <Button
                data-testid="market-search-button"
                variant="secondary"
                className="rounded-2xl"
                onClick={() => reload(tab)}
              >
                Qidir
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Input
                data-testid="market-region-filter-input"
                className="rounded-2xl"
                placeholder="Region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") reload(tab);
                }}
              />
              <Input
                data-testid="market-min-price-input"
                className="rounded-2xl"
                placeholder="Min narx"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
              <Input
                data-testid="market-max-price-input"
                className="rounded-2xl"
                placeholder="Max narx"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
              <Button
                data-testid="market-apply-filters"
                variant="secondary"
                className="rounded-2xl"
                onClick={() => reload(tab)}
              >
                Filter
              </Button>
            </div>
          </div>

          <div className="mt-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList data-testid="market-tabs" className="w-full rounded-2xl bg-secondary/15">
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

        <div className="mt-4 rounded-[12px] border border-border bg-background p-4 shadow-[var(--agrit-shadow)]">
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
            const trend = it.price_history?.length
              ? it.price_history[it.price_history.length - 1].price_uzs >= it.price_history[0].price_uzs
                ? "up"
                : "down"
              : "flat";
            const TIcon = trendIcon(trend);
            const av = availabilityBadge(it.availability || "available");
            const AvIcon = av.Icon;

            return (
              <Card data-testid={`market-card-${it.id}`} key={it.id} className="rounded-[12px] shadow-[var(--agrit-shadow)]">
                <CardContent className="p-4">
                  <button
                    data-testid={`market-card-open-${it.id}`}
                    className="w-full text-left"
                    onClick={() => setDetails(it)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        {(it.image_url || it.image_base64) ? (
                          <img
                            data-testid={`market-card-image-${it.id}`}
                            src={it.image_base64 ? `data:image/jpeg;base64,${it.image_base64}` : it.image_url}
                            alt={it.name}
                            className="mb-3 h-32 w-full rounded-[12px] object-cover"
                            loading="lazy"
                          />
                        ) : null}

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
                        <Badge data-testid={`market-card-availability-${it.id}`} className={`rounded-full ${av.cls}`}>
                          <AvIcon className="mr-2 h-4 w-4" />
                          {av.label}
                        </Badge>
                        <Badge data-testid={`market-card-trend-${it.id}`} variant="secondary" className="rounded-full gap-1">
                          <TIcon className="h-3.5 w-3.5" />
                          {trend}
                        </Badge>
                      </div>
                    </div>
                  </button>

                  <div className="mt-3 flex gap-2">
                    <Button
                      data-testid={`market-card-contact-${it.id}`}
                      className="w-full rounded-full bg-accent text-accent-foreground hover:bg-accent/90"
                      onClick={() => nav("/community")}
                    >
                      Aloqa
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {display.length ? null : (
            <div data-testid="market-empty" className="rounded-[12px] border border-border bg-card p-5">
              <div className="text-base font-semibold">Hozircha e’lon yo‘q</div>
              <div className="mt-2 text-sm text-muted-foreground">Filtrlarni o‘zgartiring yoki e’lon qo‘shing.</div>
            </div>
          )}
        </div>

        {isAdmin ? (
          <div data-testid="market-admin-hint" className="mt-4 rounded-2xl border border-border bg-secondary/15 p-4 text-sm text-muted-foreground">
            Admin rejim: pending e’lonlar ham ko‘rinadi (tasdiqlash Settings’da).
          </div>
        ) : null}
      </div>

      {/* Floating Post button */}
      <button
        data-testid="market-floating-post-button"
        onClick={() => setOpen(true)}
        className="fixed bottom-[92px] right-4 z-40 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-colors hover:bg-primary/90"
      >
        <span className="inline-flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Post E'lon
        </span>
      </button>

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
              <Input
                data-testid="market-add-name"
                className="rounded-2xl"
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Narx (so‘m)</Label>
                <Input
                  data-testid="market-add-price"
                  className="rounded-2xl"
                  value={form.price_uzs}
                  onChange={(e) => setForm((s) => ({ ...s, price_uzs: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label>Hudud</Label>
                <Input
                  data-testid="market-add-region"
                  className="rounded-2xl"
                  value={form.region}
                  onChange={(e) => setForm((s) => ({ ...s, region: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Joylashuv</Label>
              <Input
                data-testid="market-add-location"
                className="rounded-2xl"
                value={form.location}
                onChange={(e) => setForm((s) => ({ ...s, location: e.target.value }))}
              />
            </div>

            <div className="grid gap-2">
              <Label>Mavjudlik</Label>
              <Select value={form.availability} onValueChange={(v) => setForm((s) => ({ ...s, availability: v }))}>
                <SelectTrigger data-testid="market-add-availability" className="rounded-2xl">
                  <SelectValue placeholder="Tanlang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem data-testid="market-add-avail-available" value="available">available</SelectItem>
                  <SelectItem data-testid="market-add-avail-limited" value="limited">limited</SelectItem>
                  <SelectItem data-testid="market-add-avail-expired" value="expired">expired</SelectItem>
                </SelectContent>
              </Select>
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

      <Dialog open={!!details} onOpenChange={() => setDetails(null)}>
        <DialogContent data-testid="market-details-dialog" className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="market-details-title">E’lon</DialogTitle>
          </DialogHeader>
          {details ? (
            <div className="space-y-3">
              <div data-testid="market-details-name" className="text-base font-semibold">
                {details.name}
              </div>
              <div className="text-sm text-muted-foreground">
                Narx: <span data-testid="market-details-price" className="font-semibold text-foreground">{details.price_uzs.toLocaleString()} so‘m</span>
              </div>
              <div className="text-sm text-muted-foreground">
                Joy: <span data-testid="market-details-location" className="text-foreground">{details.location}</span>
              </div>
              <div className="text-sm text-muted-foreground">
                Region: <span data-testid="market-details-region" className="text-foreground">{details.region}</span>
              </div>
              <Button
                data-testid="market-details-contact"
                className="w-full rounded-2xl bg-accent text-accent-foreground hover:bg-accent/90"
                onClick={() => nav("/community")}
              >
                Sotuvchi bilan bog‘lanish
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
