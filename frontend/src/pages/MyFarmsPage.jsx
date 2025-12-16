import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, CalendarDays, ShieldAlert, Camera, Wheat, Warehouse, Tractor, Beef, Egg } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { bootstrap, createAsset, listAssets, listFarms, listTasks } from "@/lib/agritApi";

function statusPill(status) {
  if (status === "red") return "bg-[#7A1F2B] text-white";
  if (status === "yellow") return "bg-[#B45309] text-white";
  return "bg-[#1F3B2C] text-white";
}

const ASSET_ICON_MAP = {
  field: Wheat,
  greenhouse: Warehouse,
  livestock: Beef,
  poultry: Egg,
  equipment: Tractor,
};

function groupAssets(assets) {
  const g = { field: [], greenhouse: [], livestock: [], poultry: [], equipment: [] };
  (assets || []).forEach((a) => {
    if (g[a.type]) g[a.type].push(a);
    // Backward-compatible: treat poultry as livestock for now if backend doesn't support
    if (a.type === "livestock" && a.data?.animal_type?.toLowerCase?.().includes("parr")) {
      g.poultry.push(a);
    }
  });
  return g;
}

function FarmCard({ title, type, count, status, nextTask, risk, onOpen }) {
  const Icon = ASSET_ICON_MAP[type] || Wheat;
  return (
    <Card data-testid={`asset-card-${type}`} className="border-border bg-card rounded-[12px] shadow-[var(--agrit-shadow)]">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-secondary p-3">
              <Icon className="h-6 w-6 text-foreground" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div data-testid={`asset-card-title-${type}`} className="text-base font-semibold">
                  {title}
                </div>
                <Badge data-testid={`asset-card-count-${type}`} variant="secondary" className="rounded-full">
                  {count}
                </Badge>
              </div>
              <div data-testid={`asset-card-next-${type}`} className="mt-1 text-xs text-muted-foreground">
                Keyingi: <span className="text-foreground">{nextTask || "—"}</span>
              </div>
              <div data-testid={`asset-card-risk-${type}`} className="mt-1 text-xs text-muted-foreground">
                Xavf: <span className="text-foreground">{risk || "—"}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <span
              data-testid={`asset-card-status-${type}`}
              className={`rounded-[999px] px-3 py-1 text-xs font-semibold ${statusPill(status)}`}
            >
              {status === "red" ? "Xavf" : status === "yellow" ? "E’tibor" : "Yaxshi"}
            </span>
            <Button
              data-testid={`asset-card-open-${type}`}
              variant="secondary"
              className="rounded-full"
              onClick={onOpen}
            >
              Ochish
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MyFarmsPage() {
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [boot, setBoot] = useState(null);
  const [farms, setFarms] = useState([]);
  const [farmId, setFarmId] = useState(null);
  const [assets, setAssets] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [addOpen, setAddOpen] = useState(false);
  const [addType, setAddType] = useState("field");

  const [form, setForm] = useState({
    // field
    name: "",
    size_ha: "1",
    crop_type: "Pomidor",
    soil_type: "Qumloq",
    planting_date: new Date().toISOString().slice(0, 10),
    irrigation_type: "Tomchilatib",

    // greenhouse
    area_m2: "100",
    crop: "Bodring",
    temperature_c: "26",
    humidity_pct: "70",
    ventilation_status: "open",

    // livestock
    animal_type: "Sigir",
    quantity: "5",
    feed_type: "Aralash yem",
    vaccination_dates: "",

    // equipment
    eq_name: "Traktor",
    kind: "MTZ",
    last_service_date: new Date().toISOString().slice(0, 10),
    next_service_hours: "100",
  });

  async function reload() {
    setLoading(true);
    try {
      const b = await bootstrap();
      setBoot(b);
      const fs = await listFarms();
      setFarms(fs);
      const fid = (fs[0] && fs[0].id) || (b.farms[0] && b.farms[0].id) || null;
      setFarmId(fid);
      if (fid) {
        const as = await listAssets({ farm_id: fid });
        setAssets(as);
        const ts = await listTasks({ farm_id: fid });
        setTasks(ts);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  const grouped = useMemo(() => groupAssets(assets), [assets]);

  const summary = useMemo(() => {
    const types = ["field", "greenhouse", "livestock", "poultry", "equipment"];
    const out = {};
    types.forEach((t) => {
      const items = grouped[t] || [];
      const idxs = items.map((a) => (a.computed ? a.computed.agro_risk_index : 0));
      const avg = idxs.length ? Math.round(idxs.reduce((a, b) => a + b, 0) / idxs.length) : 0;
      let status = "green";
      if (avg >= 70) status = "red";
      else if (avg >= 40) status = "yellow";

      const next = items.find((a) => a.next_task)?.next_task;
      const risk = items.find((a) => a.risk_indicator)?.risk_indicator;
      out[t] = { count: items.length, status, nextTask: next, risk };
    });
    return out;
  }, [grouped]);

  async function onSubmitAdd() {
    if (!farmId) return;

    const common = { farm_id: farmId };

    let payload = null;
    if (addType === "field") {
      payload = {
        ...common,
        name: form.name || "Yangi dala",
        size_ha: Number(form.size_ha || 1),
        crop_type: form.crop_type,
        soil_type: form.soil_type,
        planting_date: form.planting_date,
        irrigation_type: form.irrigation_type,
      };
    } else if (addType === "greenhouse") {
      payload = {
        ...common,
        area_m2: Number(form.area_m2 || 100),
        crop: form.crop,
        temperature_c: Number(form.temperature_c || 26),
        humidity_pct: Number(form.humidity_pct || 70),
        ventilation_status: form.ventilation_status,
      };
    } else if (addType === "livestock") {
      payload = {
        ...common,
        animal_type: form.animal_type,
        quantity: Number(form.quantity || 1),
        feed_type: form.feed_type,
        vaccination_dates: (form.vaccination_dates || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else if (addType === "equipment") {
      payload = {
        ...common,
        name: form.eq_name,
        kind: form.kind,
        last_service_date: form.last_service_date,
        next_service_hours: Number(form.next_service_hours || 100),
      };
    }

    await createAsset(addType, payload);
    setAddOpen(false);
    await reload();
  }

  const weather = boot?.weather;
  const title = boot?.farms?.[0]?.name || "Mening Xo‘jaligim";
  const subtitle = boot?.profile?.region || "";

  return (
    <div data-testid="page-my-farms" className="mx-auto max-w-3xl">
      <TopBar title={title} subtitle={subtitle} weather={weather} />

      <div className="px-4 pb-6">
        <div className="rounded-[12px] border border-border bg-background p-4 shadow-[var(--agrit-shadow)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div data-testid="my-farms-heading" className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight">
                AGRIT
              </div>
              <div data-testid="my-farms-subheading" className="mt-2 text-base md:text-lg text-muted-foreground">
                Juda sodda boshqaruv: dala, issiqxona, chorva, texnika
              </div>
            </div>
            <Button
              data-testid="add-asset-open-button"
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setAddOpen(true)}
              disabled={loading}
            >
              <Plus className="mr-2 h-5 w-5" />
              Qo‘shish
            </Button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <Button
              data-testid="quick-photo-ai-button"
              variant="secondary"
              className="rounded-2xl justify-start"
              onClick={() => nav("/photo-ai")}
            >
              <Camera className="mr-2 h-5 w-5" />
              Photo AI
            </Button>
            <Button
              data-testid="quick-calendar-button"
              variant="secondary"
              className="rounded-2xl justify-start"
              onClick={() => nav("/calendar")}
            >
              <CalendarDays className="mr-2 h-5 w-5" />
              Agro‑Kalendar
            </Button>
            <Button
              data-testid="quick-nazorat-button"
              variant="secondary"
              className="rounded-2xl justify-start"
              onClick={() => nav("/nazorat")}
            >
              <ShieldAlert className="mr-2 h-5 w-5" />
              Nazorat
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-3">
          <FarmCard
            title="Dalalar"
            type="field"
            count={summary.field?.count || 0}
            status={summary.field?.status || "green"}
            nextTask={summary.field?.nextTask}
            risk={summary.field?.risk}
            onOpen={() => nav(`/assets/field`)}
          />
          <FarmCard
            title="Issiqxonalar"
            type="greenhouse"
            count={summary.greenhouse?.count || 0}
            status={summary.greenhouse?.status || "green"}
            nextTask={summary.greenhouse?.nextTask}
            risk={summary.greenhouse?.risk}
            onOpen={() => nav(`/assets/greenhouse`)}
          />
          <FarmCard
            title="Chorva"
            type="livestock"
            count={summary.livestock?.count || 0}
            status={summary.livestock?.status || "green"}
            nextTask={summary.livestock?.nextTask}
            risk={summary.livestock?.risk}
            onOpen={() => nav(`/assets/livestock`)}
          />
          <FarmCard
            title="Parranda"
            type="poultry"
            count={summary.poultry?.count || 0}
            status={summary.poultry?.status || "green"}
            nextTask={summary.poultry?.nextTask}
            risk={summary.poultry?.risk}
            onOpen={() => nav(`/assets/livestock`)}
          />
          <FarmCard
            title="Texnika"
            type="equipment"
            count={summary.equipment?.count || 0}
            status={summary.equipment?.status || "green"}
            nextTask={summary.equipment?.nextTask}
            risk={summary.equipment?.risk}
            onOpen={() => nav(`/assets/equipment`)}
          />
        </div>

        <div className="mt-5 rounded-[12px] border border-border bg-card p-4 shadow-[var(--agrit-shadow)]">
          <div data-testid="calendar-preview-title" className="text-sm font-semibold">
            Bugungi vazifalar
          </div>
          <div className="mt-2 space-y-2">
            {(tasks || []).slice(0, 4).map((t) => (
              <div
                key={t.id}
                data-testid={`task-preview-${t.id}`}
                className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{t.title}</div>
                  <div className="text-xs text-muted-foreground">{t.due_date}</div>
                </div>
                <Badge data-testid={`task-preview-status-${t.id}`} variant="secondary" className="rounded-full">
                  {t.status === "done" ? "Bajarildi" : "Ochiq"}
                </Badge>
              </div>
            ))}
            {tasks?.length ? null : (
              <div data-testid="no-tasks-text" className="text-sm text-muted-foreground">
                Hozircha vazifa yo‘q
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent data-testid="add-asset-dialog" className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="add-asset-dialog-title">+ Qo‘shish</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid gap-2">
              <Label data-testid="add-asset-type-label">Nima qo‘shamiz?</Label>
              <Select value={addType} onValueChange={setAddType}>
                <SelectTrigger data-testid="add-asset-type-select" className="rounded-2xl">
                  <SelectValue placeholder="Tanlang" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem data-testid="add-asset-type-field" value="field">
                    Field (Dala)
                  </SelectItem>
                  <SelectItem data-testid="add-asset-type-greenhouse" value="greenhouse">
                    Greenhouse (Issiqxona)
                  </SelectItem>
                  <SelectItem data-testid="add-asset-type-livestock" value="livestock">
                    Livestock (Chorva)
                  </SelectItem>
                  <SelectItem data-testid="add-asset-type-equipment" value="equipment">
                    Equipment (Texnika)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {addType === "field" ? (
              <div data-testid="add-field-form" className="grid gap-3">
                <div className="grid gap-2">
                  <Label htmlFor="field-name">Dala nomi</Label>
                  <Input
                    id="field-name"
                    data-testid="field-name-input"
                    className="rounded-2xl"
                    value={form.name}
                    onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label>Hajmi (ga)</Label>
                    <Input
                      data-testid="field-size-input"
                      className="rounded-2xl"
                      value={form.size_ha}
                      onChange={(e) => setForm((s) => ({ ...s, size_ha: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Ekin turi</Label>
                    <Input
                      data-testid="field-crop-input"
                      className="rounded-2xl"
                      value={form.crop_type}
                      onChange={(e) => setForm((s) => ({ ...s, crop_type: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label>Tuproq turi</Label>
                    <Input
                      data-testid="field-soil-input"
                      className="rounded-2xl"
                      value={form.soil_type}
                      onChange={(e) => setForm((s) => ({ ...s, soil_type: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Ekish sanasi</Label>
                    <Input
                      data-testid="field-planting-date-input"
                      type="date"
                      className="rounded-2xl"
                      value={form.planting_date}
                      onChange={(e) => setForm((s) => ({ ...s, planting_date: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Sug‘orish turi</Label>
                  <Input
                    data-testid="field-irrigation-input"
                    className="rounded-2xl"
                    value={form.irrigation_type}
                    onChange={(e) => setForm((s) => ({ ...s, irrigation_type: e.target.value }))}
                  />
                </div>
              </div>
            ) : null}

            {addType === "greenhouse" ? (
              <div data-testid="add-greenhouse-form" className="grid gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label>Maydon (m²)</Label>
                    <Input
                      data-testid="greenhouse-area-input"
                      className="rounded-2xl"
                      value={form.area_m2}
                      onChange={(e) => setForm((s) => ({ ...s, area_m2: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Ekin</Label>
                    <Input
                      data-testid="greenhouse-crop-input"
                      className="rounded-2xl"
                      value={form.crop}
                      onChange={(e) => setForm((s) => ({ ...s, crop: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label>Harorat (°C)</Label>
                    <Input
                      data-testid="greenhouse-temp-input"
                      className="rounded-2xl"
                      value={form.temperature_c}
                      onChange={(e) => setForm((s) => ({ ...s, temperature_c: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Namlik (%)</Label>
                    <Input
                      data-testid="greenhouse-humidity-input"
                      className="rounded-2xl"
                      value={form.humidity_pct}
                      onChange={(e) => setForm((s) => ({ ...s, humidity_pct: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Ventilyatsiya</Label>
                  <Select
                    value={form.ventilation_status}
                    onValueChange={(v) => setForm((s) => ({ ...s, ventilation_status: v }))}
                  >
                    <SelectTrigger data-testid="greenhouse-ventilation-select" className="rounded-2xl">
                      <SelectValue placeholder="Tanlang" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem data-testid="greenhouse-ventilation-open" value="open">
                        Ochiq
                      </SelectItem>
                      <SelectItem data-testid="greenhouse-ventilation-closed" value="closed">
                        Yopiq
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : null}

            {addType === "livestock" ? (
              <div data-testid="add-livestock-form" className="grid gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label>Hayvon turi</Label>
                    <Input
                      data-testid="livestock-type-input"
                      className="rounded-2xl"
                      value={form.animal_type}
                      onChange={(e) => setForm((s) => ({ ...s, animal_type: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Soni</Label>
                    <Input
                      data-testid="livestock-qty-input"
                      className="rounded-2xl"
                      value={form.quantity}
                      onChange={(e) => setForm((s) => ({ ...s, quantity: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Ozuqa turi</Label>
                  <Input
                    data-testid="livestock-feed-input"
                    className="rounded-2xl"
                    value={form.feed_type}
                    onChange={(e) => setForm((s) => ({ ...s, feed_type: e.target.value }))}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>Emlash sanalari (vergul bilan)</Label>
                  <Input
                    data-testid="livestock-vaccination-input"
                    className="rounded-2xl"
                    placeholder="2025-01-10, 2025-02-20"
                    value={form.vaccination_dates}
                    onChange={(e) => setForm((s) => ({ ...s, vaccination_dates: e.target.value }))}
                  />
                </div>
              </div>
            ) : null}

            {addType === "equipment" ? (
              <div data-testid="add-equipment-form" className="grid gap-3">
                <div className="grid gap-2">
                  <Label>Texnika nomi</Label>
                  <Input
                    data-testid="equipment-name-input"
                    className="rounded-2xl"
                    value={form.eq_name}
                    onChange={(e) => setForm((s) => ({ ...s, eq_name: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label>Turi</Label>
                    <Input
                      data-testid="equipment-kind-input"
                      className="rounded-2xl"
                      value={form.kind}
                      onChange={(e) => setForm((s) => ({ ...s, kind: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Oxirgi servis</Label>
                    <Input
                      data-testid="equipment-last-service-input"
                      type="date"
                      className="rounded-2xl"
                      value={form.last_service_date}
                      onChange={(e) => setForm((s) => ({ ...s, last_service_date: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Keyingi servis (soat)</Label>
                  <Input
                    data-testid="equipment-next-hours-input"
                    className="rounded-2xl"
                    value={form.next_service_hours}
                    onChange={(e) => setForm((s) => ({ ...s, next_service_hours: e.target.value }))}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex gap-2">
              <Button
                data-testid="add-asset-submit-button"
                className="w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={onSubmitAdd}
                disabled={loading}
              >
                Saqlash
              </Button>
              <Button
                data-testid="add-asset-cancel-button"
                variant="secondary"
                className="w-full rounded-2xl"
                onClick={() => setAddOpen(false)}
              >
                Bekor
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
