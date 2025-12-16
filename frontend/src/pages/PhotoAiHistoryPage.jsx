import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Search } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

import { aiPhotoHistory, bootstrap } from "@/lib/agritApi";

function severityPill(sev) {
  if (sev === "yuqori") return "bg-accent text-accent-foreground";
  if (sev === "o‘rtacha") return "bg-secondary text-secondary-foreground";
  return "bg-primary text-primary-foreground";
}

export default function PhotoAiHistoryPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [items, setItems] = useState([]);
  const [q, setQ] = useState("");

  const [active, setActive] = useState(null);

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
      const list = await aiPhotoHistory(50);
      setItems(list);
    })();
  }, []);

  const filtered = useMemo(() => {
    if (!q.trim()) return items;
    const s = q.trim().toLowerCase();
    return items.filter((it) => {
      const r = JSON.stringify(it.result || {}).toLowerCase();
      return r.includes(s) || (it.session_id || "").toLowerCase().includes(s);
    });
  }, [items, q]);

  return (
    <div data-testid="page-photo-ai-history" className="mx-auto max-w-3xl">
      <TopBar
        title="Photo AI Archive"
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <Button
            data-testid="photo-ai-history-back"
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
        <div className="rounded-[12px] border border-border bg-card p-4 shadow-[var(--agrit-shadow)]">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              data-testid="photo-ai-history-search"
              className="rounded-2xl"
              placeholder="Crop / date / kasallik..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          {filtered.map((it) => (
            <Card
              data-testid={`photo-ai-history-card-${it.id}`}
              key={it.id}
              className="rounded-[12px] shadow-[var(--agrit-shadow)]"
            >
              <CardContent className="p-4">
                <button
                  data-testid={`photo-ai-history-open-${it.id}`}
                  className="w-full text-left"
                  onClick={() => setActive(it)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <img
                        data-testid={`photo-ai-history-thumb-${it.id}`}
                        src={`data:image/png;base64,${it.image_base64}`}
                        alt="thumb"
                        className="h-16 w-16 rounded-xl object-cover"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold">{new Date(it.created_at).toLocaleString()}</div>
                        <div className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {it.result?.disease_or_pest || "—"}
                        </div>
                      </div>
                    </div>

                    <Badge
                      data-testid={`photo-ai-history-severity-${it.id}`}
                      className={`rounded-full ${severityPill(it.result?.severity || "past")}`}
                    >
                      {it.result?.severity || "past"}
                    </Badge>
                  </div>
                </button>
              </CardContent>
            </Card>
          ))}

          {filtered.length ? null : (
            <div data-testid="photo-ai-history-empty" className="rounded-[12px] border border-border bg-card p-5">
              <div className="text-base font-semibold">Hozircha tarix yo‘q</div>
              <div className="mt-2 text-sm text-muted-foreground">Photo AI orqali rasm tahlil qiling.</div>
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!active} onOpenChange={() => setActive(null)}>
        <DialogContent data-testid="photo-ai-history-dialog" className="max-w-2xl rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="photo-ai-history-dialog-title">Natija</DialogTitle>
          </DialogHeader>

          {active ? (
            <div className="space-y-3">
              <img
                data-testid="photo-ai-history-full-image"
                src={`data:image/png;base64,${active.image_base64}`}
                alt="full"
                className="h-72 w-full rounded-2xl object-cover"
              />

              <div className="grid gap-2">
                <div data-testid="photo-ai-history-result-disease" className="rounded-2xl bg-secondary/15 p-3 text-sm">
                  <span className="font-semibold">Kasallik/zararkunanda:</span> {active.result?.disease_or_pest}
                </div>
                <div data-testid="photo-ai-history-result-nutrition" className="rounded-2xl bg-secondary/15 p-3 text-sm">
                  <span className="font-semibold">Ozuqa:</span> {active.result?.nutrient_deficiency}
                </div>
                <div data-testid="photo-ai-history-result-stage" className="rounded-2xl bg-secondary/15 p-3 text-sm">
                  <span className="font-semibold">Bosqich:</span> {active.result?.growth_stage}
                </div>
                <div data-testid="photo-ai-history-result-actions" className="rounded-2xl bg-secondary/15 p-3 text-sm">
                  <div className="font-semibold">Amallar:</div>
                  <ul className="mt-2 list-disc pl-5">
                    {(active.result?.action_steps || []).slice(0, 8).map((s, idx) => (
                      <li data-testid={`photo-ai-history-action-${idx}`} key={idx}>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
