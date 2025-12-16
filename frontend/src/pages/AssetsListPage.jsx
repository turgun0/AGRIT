import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, TriangleAlert } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { bootstrap, listAssets } from "@/lib/agritApi";

function statusBadge(status) {
  if (status === "red") return "bg-[#7A1F2B] text-white";
  if (status === "yellow") return "bg-[#B45309] text-white";
  return "bg-[#1F3B2C] text-white";
}

function humanType(t) {
  if (t === "field") return "Dala";
  if (t === "greenhouse") return "Issiqxona";
  if (t === "livestock") return "Chorva";
  if (t === "equipment") return "Texnika";
  return t;
}

export default function AssetsListPage() {
  const nav = useNavigate();
  const { type } = useParams();

  const [boot, setBoot] = useState(null);
  const [assets, setAssets] = useState([]);

  const farmId = boot?.farms?.[0]?.id;

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
      if (b?.farms?.[0]?.id) {
        const as = await listAssets({ farm_id: b.farms[0].id, type });
        setAssets(as);
      }
    })();
  }, [type]);

  const title = `${humanType(type)} ro‘yxati`;

  const cards = useMemo(() => {
    return (assets || []).map((a) => {
      const idx = a?.computed?.agro_risk_index ?? 0;
      return {
        id: a.id,
        name: a?.data?.name || a?.data?.crop || a?.data?.animal_type || a?.data?.name || humanType(type),
        status: a.status,
        risk: idx,
        next: a.next_task,
      };
    });
  }, [assets, type]);

  return (
    <div data-testid="page-assets-list" className="mx-auto max-w-3xl">
      <TopBar
        title={title}
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <Button
            data-testid="assets-back-button"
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
        {cards.length ? (
          <div className="grid gap-3">
            {cards.map((c) => (
              <Card data-testid={`asset-row-${c.id}`} key={c.id} className="rounded-[12px] shadow-[var(--agrit-shadow)]">
                <CardContent className="p-4">
                  <button
                    data-testid={`asset-row-open-${c.id}`}
                    className="w-full text-left"
                    onClick={() => nav(`/asset/${c.id}`)}
                  >
                    <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div data-testid={`asset-row-name-${c.id}`} className="text-base font-semibold">
                        {c.name}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Agro-risk: <span className="text-foreground">{c.risk}</span>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Keyingi: <span className="text-foreground">{c.next || "—"}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span
                        data-testid={`asset-row-status-${c.id}`}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadge(c.status)}`}
                      >
                        {c.status === "red" ? "Xavf" : c.status === "yellow" ? "E’tibor" : "Yaxshi"}
                      </span>
                      {c.status !== "green" ? (
                        <Badge data-testid={`asset-row-warning-${c.id}`} variant="secondary" className="rounded-full gap-1">
                          <TriangleAlert className="h-3.5 w-3.5" />
                          Nazorat
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  </button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div data-testid="assets-empty" className="rounded-3xl border border-border bg-card p-5">
            <div className="text-base font-semibold">Hozircha yo‘q</div>
            <div className="mt-2 text-sm text-muted-foreground">
              Bu bo‘limda hali ma’lumot yo‘q. Asosiy sahifadan “Qo‘shish” qiling.
            </div>
            <Button
              data-testid="assets-empty-back"
              className="mt-4 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => nav("/")}
            >
              Asosiyga qaytish
            </Button>
          </div>
        )}

        <div className="mt-4 rounded-2xl border border-border bg-secondary/60 p-4">
          <div data-testid="assets-hint" className="text-sm text-muted-foreground">
            Eslatma: Offline rejimda o‘qish ishlaydi. Yangilash uchun internet kerak.
          </div>
          <div className="mt-2 flex gap-2">
            <Badge data-testid="assets-farm-badge" variant="secondary" className="rounded-full">
              Farm: {farmId ? farmId.slice(0, 8) : "—"}
            </Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
