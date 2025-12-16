import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Activity, Droplets, Bug, Thermometer, HeartPulse, Wrench } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import { bootstrap, getAsset } from "@/lib/agritApi";

function statusPill(status) {
  if (status === "red") return "bg-accent text-accent-foreground";
  if (status === "yellow") return "bg-secondary text-secondary-foreground";
  return "bg-primary text-primary-foreground";
}

function typeLabel(t) {
  if (t === "field") return "Dala";
  if (t === "greenhouse") return "Issiqxona";
  if (t === "livestock") return "Chorva/Parranda";
  if (t === "equipment") return "Texnika";
  return t;
}

export default function AssetDetailPage() {
  const nav = useNavigate();
  const { assetId } = useParams();

  const [boot, setBoot] = useState(null);
  const [asset, setAsset] = useState(null);

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
      const a = await getAsset(assetId);
      setAsset(a);
    })();
  }, [assetId]);

  const title = useMemo(() => {
    if (!asset) return "Monitoring";
    const name = asset?.data?.name || asset?.data?.crop || asset?.data?.animal_type || asset?.data?.name;
    return `${typeLabel(asset.type)}: ${name || ""}`.trim();
  }, [asset]);

  const risk = asset?.computed?.agro_risk_index ?? 0;

  const stats = useMemo(() => {
    if (!asset) return [];
    const t = asset.type;

    if (t === "field") {
      return [
        {
          key: "yield",
          label: "Hosil prognozi",
          value: `${asset.computed?.yield_prediction_ton ?? "—"} t`,
          Icon: Activity,
        },
        {
          key: "water",
          label: "Suv ehtiyoji (hafta)",
          value: `${asset.computed?.water_needs_m3_week ?? "—"} m³`,
          Icon: Droplets,
        },
        {
          key: "pest",
          label: "Zararkunanda riski",
          value: `${asset.computed?.pest_risk ?? "—"}`,
          Icon: Bug,
        },
      ];
    }

    if (t === "greenhouse") {
      return [
        {
          key: "temp",
          label: "Harorat",
          value: `${asset.data?.temperature_c ?? "—"}°C`,
          Icon: Thermometer,
        },
        {
          key: "hum",
          label: "Namlik",
          value: `${asset.data?.humidity_pct ?? "—"}%`,
          Icon: Droplets,
        },
        {
          key: "alerts",
          label: "Ogohlantirish",
          value: `${(asset.computed?.alerts || []).slice(0, 2).join(", ") || "—"}`,
          Icon: Bug,
        },
      ];
    }

    if (t === "livestock") {
      return [
        {
          key: "qty",
          label: "Soni",
          value: `${asset.data?.quantity ?? "—"}`,
          Icon: HeartPulse,
        },
        {
          key: "feed",
          label: "Ozuqa",
          value: `${asset.data?.feed_type ?? "—"}`,
          Icon: Activity,
        },
        {
          key: "alerts",
          label: "Ogohlantirish",
          value: `${(asset.computed?.alerts || []).slice(0, 2).join(", ") || "—"}`,
          Icon: Bug,
        },
      ];
    }

    return [
      {
        key: "service",
        label: "Servis tavsiyasi",
        value: `${asset.computed?.service_tip ?? "—"}`,
        Icon: Wrench,
      },
      {
        key: "hours",
        label: "Keyingi servis (soat)",
        value: `${asset.data?.next_service_hours ?? "—"}`,
        Icon: Activity,
      },
    ];
  }, [asset]);

  return (
    <div data-testid="page-asset-detail" className="mx-auto max-w-3xl">
      <TopBar
        title={title}
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <Button
            data-testid="asset-detail-back-button"
            variant="secondary"
            className="rounded-full"
            onClick={() => nav(-1)}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Orqaga
          </Button>
        }
      />

      <div className="px-4 pb-6">
        <Card data-testid="asset-detail-risk" className="rounded-[12px] shadow-[var(--agrit-shadow)]">
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold">Monitoring</div>
                <div className="mt-1 text-sm text-muted-foreground">Risk va ko‘rsatkichlar</div>
              </div>
              <Badge data-testid="asset-detail-status" className={`rounded-full ${statusPill(asset?.status)}`}>
                {asset?.status || "green"}
              </Badge>
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div data-testid="asset-detail-risk-value" className="text-3xl font-semibold">
                  {risk}
                </div>
                <div className="text-xs text-muted-foreground">Agro‑Risk Index</div>
              </div>
              <div className="text-right">
                <div data-testid="asset-detail-next-task" className="text-sm font-semibold">
                  {asset?.next_task || "—"}
                </div>
                <div className="text-xs text-muted-foreground">Keyingi task</div>
              </div>
            </div>

            <Progress data-testid="asset-detail-risk-progress" className="mt-3 h-3" value={Math.min(100, risk)} />
          </CardContent>
        </Card>

        <div className="mt-4 grid gap-3">
          {stats.map((s) => {
            const Icon = s.Icon;
            return (
              <Card key={s.key} data-testid={`asset-detail-stat-${s.key}`} className="rounded-[12px] shadow-[var(--agrit-shadow)]">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="rounded-2xl bg-secondary/15 p-3">
                      <Icon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold">{s.label}</div>
                      <div data-testid={`asset-detail-stat-value-${s.key}`} className="mt-1 text-sm text-muted-foreground">
                        {s.value}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div data-testid="asset-detail-note" className="mt-4 rounded-2xl border border-border bg-secondary/15 p-4 text-sm text-muted-foreground">
          Grafiklar MVP: keyingi bosqichda real chartlar (hosil, suv, iqlim) qo‘shiladi.
        </div>
      </div>
    </div>
  );
}
