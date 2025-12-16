import React, { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ShieldAlert, Bug, CloudLightning, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import { bootstrap, getRisks } from "@/lib/agritApi";

export default function NazoratPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [risks, setRisks] = useState(null);

  const farmId = boot?.farms?.[0]?.id;

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
      if (b?.farms?.[0]?.id) {
        const r = await getRisks(b.farms[0].id);
        setRisks(r);
      }
    })();
  }, []);

  const riskLabel = useMemo(() => {
    const idx = risks?.agro_risk_index ?? 0;
    if (idx >= 70) return { text: "Yuqori xavf", cls: "bg-[#7A1F2B] text-white" };
    if (idx >= 40) return { text: "O‘rtacha xavf", cls: "bg-[#B45309] text-white" };
    return { text: "Past xavf", cls: "bg-[#1F3B2C] text-white" };
  }, [risks]);

  return (
    <div data-testid="page-nazorat" className="mx-auto max-w-3xl">
      <TopBar
        title="Nazorat"
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <Button
            data-testid="nazorat-back-button"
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
        <Card data-testid="nazorat-risk-card" className="rounded-3xl">
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-secondary p-3">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-base font-semibold">Agro‑Risk Index</div>
                  <div className="text-xs text-muted-foreground">Xo‘jalik bo‘yicha umumiy</div>
                </div>
              </div>
              <span data-testid="nazorat-risk-pill" className={`rounded-full px-3 py-1 text-xs font-medium ${riskLabel.cls}`}>
                {riskLabel.text}
              </span>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between">
                <div data-testid="nazorat-risk-value" className="text-2xl font-semibold">
                  {risks?.agro_risk_index ?? 0}
                </div>
                <Badge data-testid="nazorat-farm-badge" variant="secondary" className="rounded-full">
                  Farm: {farmId ? farmId.slice(0, 8) : "—"}
                </Badge>
              </div>
              <Progress
                data-testid="nazorat-risk-progress"
                value={Math.min(100, risks?.agro_risk_index ?? 0)}
                className="mt-3 h-3"
              />
            </div>
          </CardContent>
        </Card>

        <div className="mt-4 grid gap-3">
          <Card data-testid="nazorat-pest-card" className="rounded-3xl">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-secondary p-3">
                  <Bug className="h-6 w-6" />
                </div>
                <div className="text-base font-semibold">Zararkunanda ogohlantirish</div>
              </div>
              <div className="mt-3 space-y-2">
                {risks?.pest_alerts?.length ? (
                  risks.pest_alerts.map((x, idx) => (
                    <div
                      data-testid={`nazorat-pest-item-${idx}`}
                      key={idx}
                      className="rounded-2xl bg-secondary/60 px-3 py-2 text-sm"
                    >
                      {x}
                    </div>
                  ))
                ) : (
                  <div data-testid="nazorat-pest-empty" className="text-sm text-muted-foreground">
                    Hozircha yo‘q
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="nazorat-weather-card" className="rounded-3xl">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-secondary p-3">
                  <CloudLightning className="h-6 w-6" />
                </div>
                <div className="text-base font-semibold">Ob-havo ogohlantirish</div>
              </div>
              <div className="mt-3 space-y-2">
                {risks?.weather_warnings?.length ? (
                  risks.weather_warnings.map((x, idx) => (
                    <div
                      data-testid={`nazorat-weather-item-${idx}`}
                      key={idx}
                      className="rounded-2xl bg-secondary/60 px-3 py-2 text-sm"
                    >
                      {x}
                    </div>
                  ))
                ) : (
                  <div data-testid="nazorat-weather-empty" className="text-sm text-muted-foreground">
                    Hozircha yo‘q
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="nazorat-finance-card" className="rounded-3xl">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-2xl bg-secondary p-3">
                  <Wallet className="h-6 w-6" />
                </div>
                <div className="text-base font-semibold">Moliyaviy xavf</div>
              </div>
              <div className="mt-3">
                <Badge data-testid="nazorat-finance-pill" className="rounded-full bg-primary text-primary-foreground">
                  {risks?.financial_risk || "past"}
                </Badge>
                <div className="mt-2 text-sm text-muted-foreground">
                  Tavsiya: xarajat va bozordagi trendni solishtiring.
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
