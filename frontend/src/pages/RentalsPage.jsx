import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Plus, Search, MapPin, Bookmark } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { bootstrap, createRental, getRoleValue, listRentals } from "@/lib/agritApi";

export default function RentalsPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [tab, setTab] = useState("machine");
  const [ownership, setOwnership] = useState("private");
  const [region, setRegion] = useState("");
  const [items, setItems] = useState([]);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    type: "machine",
    ownership: "private",
    description: "",
    price_uzs: "",
    availability: "Bugun",
    region: "Toshkent",
  });

  const isAdmin = getRoleValue() === "admin";

  async function reload(nextTab = tab, nextOwnership = ownership) {
    const b = await bootstrap();
    setBoot(b);
    const list = await listRentals({ tab: nextTab, ownership: nextOwnership, region: region || undefined });
    setItems(list);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    reload(tab, ownership);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, ownership]);

  async function onCreate() {
    await createRental({
      type: form.type,
      ownership: form.ownership,
      description: form.description,
      price_uzs: Number(form.price_uzs || 0),
      availability: form.availability,
      region: form.region,
      media_base64: null,
    });
    setOpen(false);
    setForm((s) => ({ ...s, description: "", price_uzs: "" }));
    await reload(tab, ownership);
  }

  return (
    <div data-testid="page-rentals" className="mx-auto max-w-3xl">
      <TopBar title="Ijara Bozori" subtitle={boot?.profile?.region || ""} weather={boot?.weather} />

      <div className="px-4 pb-6">
        <div className="rounded-3xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-base font-semibold">Ijara</div>
              <div className="mt-1 text-sm text-muted-foreground">Texnika / Yer / Imorat</div>
            </div>
            <Button
              data-testid="rentals-add-button"
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              E’lon
            </Button>
          </div>

          <div className="mt-4">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList data-testid="rentals-tabs" className="w-full rounded-2xl bg-secondary">
                <TabsTrigger data-testid="rentals-tab-machine" className="rounded-2xl" value="machine">
                  Texnika
                </TabsTrigger>
                <TabsTrigger data-testid="rentals-tab-land" className="rounded-2xl" value="land">
                  Yer
                </TabsTrigger>
                <TabsTrigger data-testid="rentals-tab-building" className="rounded-2xl" value="building">
                  Imorat
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="mt-3">
            <Tabs value={ownership} onValueChange={setOwnership}>
              <TabsList data-testid="rentals-ownership-tabs" className="w-full rounded-2xl bg-secondary">
                <TabsTrigger data-testid="rentals-owner-private" className="rounded-2xl" value="private">
                  Xususiy
                </TabsTrigger>
                <TabsTrigger data-testid="rentals-owner-state" className="rounded-2xl" value="state">
                  Davlat
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              data-testid="rentals-region-filter"
              className="rounded-2xl"
              placeholder="Hudud filtri (ixtiyoriy)"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") reload(tab, ownership);
              }}
            />
            <Button data-testid="rentals-filter-apply" variant="secondary" className="rounded-2xl" onClick={() => reload(tab, ownership)}>
              Qidir
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          {items.map((it) => (
            <Card data-testid={`rental-card-${it.id}`} key={it.id} className="rounded-3xl">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {(it.media_url || it.media_base64) ? (
                      <img
                        data-testid={`rental-image-${it.id}`}
                        src={it.media_base64 ? `data:image/jpeg;base64,${it.media_base64}` : it.media_url}
                        alt="ijara"
                        className="mb-3 h-28 w-full rounded-[12px] object-cover"
                        loading="lazy"
                      />
                    ) : null}

                    <div data-testid={`rental-desc-${it.id}`} className="text-base font-semibold truncate">
                      {it.description}
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      <span data-testid={`rental-price-${it.id}`} className="font-semibold text-foreground">
                        {it.price_uzs.toLocaleString()} so‘m
                      </span>
                      <span className="mx-2">•</span>
                      <span data-testid={`rental-avail-${it.id}`}>{it.availability}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      <span data-testid={`rental-region-${it.id}`}>{it.region}</span>
                      <Badge data-testid={`rental-ownership-${it.id}`} variant="secondary" className="rounded-full">
                        {it.ownership === "private" ? "Xususiy" : "Davlat"}
                      </Badge>
                      {isAdmin ? (
                        <span data-testid={`rental-status-${it.id}`} className="text-xs">
                          ({it.status})
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <Button
                      data-testid={`rental-contact-${it.id}`}
                      className="rounded-full bg-accent text-accent-foreground hover:bg-accent/90"
                      onClick={() => nav("/community")}
                    >
                      Aloqa
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                    <Button
                      data-testid={`rental-apply-${it.id}`}
                      className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
                      onClick={() => nav("/community")}
                    >
                      Ariza
                    </Button>
                    <Button
                      data-testid={`rental-save-${it.id}`}
                      variant="secondary"
                      className="rounded-full"
                      onClick={() => {
                        const key = "agrit_saved_rentals";
                        const cur = JSON.parse(localStorage.getItem(key) || "[]");
                        const next = cur.includes(it.id) ? cur.filter((x) => x !== it.id) : [...cur, it.id];
                        localStorage.setItem(key, JSON.stringify(next));
                        window.dispatchEvent(new Event("storage"));
                      }}
                    >
                      <Bookmark className="mr-2 h-4 w-4" />
                      Saqlash
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {items.length ? null : (
            <div data-testid="rentals-empty" className="rounded-3xl border border-border bg-card p-5">
              <div className="text-base font-semibold">Hozircha e’lon yo‘q</div>
              <div className="mt-2 text-sm text-muted-foreground">Filtrlarni o‘zgartiring yoki e’lon qo‘shing.</div>
            </div>
          )}
        </div>

        {isAdmin ? (
          <div data-testid="rentals-admin-hint" className="mt-4 rounded-2xl border border-border bg-secondary/60 p-4 text-sm text-muted-foreground">
            Admin rejim: pending e’lonlar ham ko‘rinadi.
          </div>
        ) : null}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="rentals-add-dialog" className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="rentals-add-dialog-title">Ijara e’loni</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid gap-2">
              <Label>Tur</Label>
              <Select value={form.type} onValueChange={(v) => setForm((s) => ({ ...s, type: v }))}>
                <SelectTrigger data-testid="rentals-add-type" className="rounded-2xl">
                  <SelectValue placeholder="Tanlang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem data-testid="rentals-add-type-machine" value="machine">Texnika</SelectItem>
                  <SelectItem data-testid="rentals-add-type-land" value="land">Yer</SelectItem>
                  <SelectItem data-testid="rentals-add-type-building" value="building">Imorat</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Egalik</Label>
              <Select value={form.ownership} onValueChange={(v) => setForm((s) => ({ ...s, ownership: v }))}>
                <SelectTrigger data-testid="rentals-add-ownership" className="rounded-2xl">
                  <SelectValue placeholder="Tanlang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem data-testid="rentals-add-own-private" value="private">Xususiy</SelectItem>
                  <SelectItem data-testid="rentals-add-own-state" value="state">Davlat</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Tavsif</Label>
              <Input
                data-testid="rentals-add-desc"
                className="rounded-2xl"
                value={form.description}
                onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label>Narx (so‘m)</Label>
                <Input
                  data-testid="rentals-add-price"
                  className="rounded-2xl"
                  value={form.price_uzs}
                  onChange={(e) => setForm((s) => ({ ...s, price_uzs: e.target.value }))}
                />
              </div>
              <div className="grid gap-2">
                <Label>Hudud</Label>
                <Input
                  data-testid="rentals-add-region"
                  className="rounded-2xl"
                  value={form.region}
                  onChange={(e) => setForm((s) => ({ ...s, region: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Mavjudlik</Label>
              <Input
                data-testid="rentals-add-availability"
                className="rounded-2xl"
                value={form.availability}
                onChange={(e) => setForm((s) => ({ ...s, availability: e.target.value }))}
              />
            </div>

            <Button
              data-testid="rentals-add-submit"
              className="w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={onCreate}
              disabled={!form.description || !form.price_uzs}
            >
              Yuborish (admin tasdiqlaydi)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
