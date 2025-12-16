import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronLeft, History, PlusCircle, Sparkles } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

import { aiPhoto, bootstrap, createTask } from "@/lib/agritApi";
import { fileToBase64 } from "@/lib/offline";

export default function PhotoAiPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [imageB64, setImageB64] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [notes, setNotes] = useState("");

  const sessionId = useMemo(() => `photo-${crypto.randomUUID()}`, []);

  React.useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
    })();
  }, []);

  async function onPick(file) {
    const b64 = await fileToBase64(file);
    setImageB64(b64);
    setResult(null);
  }

  async function onAnalyze() {
    if (!imageB64) return;
    setBusy(true);
    try {
      const res = await aiPhoto(sessionId, imageB64, { notes });
      setResult(res.result);
    } finally {
      setBusy(false);
    }
  }

  async function onAddToCalendar() {
    const farmId = boot?.farms?.[0]?.id;
    if (!farmId) return;

    const title = result?.recommended_task || "O‘simlik ko‘rigi";
    const due = new Date().toISOString().slice(0, 10);

    await createTask({ farm_id: farmId, title, due_date: due });
    nav("/calendar");
  }

  const severity = result?.severity;
  const sevBadge =
    severity === "yuqori"
      ? "bg-[#7A1F2B] text-white"
      : severity === "o‘rtacha"
        ? "bg-[#B45309] text-white"
        : "bg-[#1F3B2C] text-white";

  return (
    <div data-testid="page-photo-ai" className="mx-auto max-w-3xl">
      <TopBar
        title="Photo AI"
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <div className="flex gap-2">
            <Button
              data-testid="photo-ai-history-button"
              variant="secondary"
              className="rounded-full"
              onClick={() => nav("/photo-ai/history")}
            >
              <History className="mr-2 h-4 w-4" />
              Tarix
            </Button>
            <Button
              data-testid="photo-ai-back-button"
              variant="secondary"
              className="rounded-full"
              onClick={() => nav(-1)}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Orqaga
            </Button>
          </div>
        }
      />

      <div className="px-4 pb-6">
        <Card data-testid="photo-ai-upload-card" className="rounded-3xl">
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-semibold">Rasm yuklang</div>
                <div className="mt-1 text-sm text-muted-foreground">Barg/novda yaqin bo‘lsin</div>
              </div>
              <label className="cursor-pointer">
                <input
                  data-testid="photo-ai-file-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && onPick(e.target.files[0])}
                />
                <Button data-testid="photo-ai-pick-button" className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90">
                  <Camera className="mr-2 h-4 w-4" />
                  Tanlash
                </Button>
              </label>
            </div>

            {imageB64 ? (
              <div className="mt-4">
                <img
                  data-testid="photo-ai-preview"
                  src={`data:image/jpeg;base64,${imageB64}`}
                  alt="preview"
                  className="h-56 w-full rounded-2xl object-cover"
                />
              </div>
            ) : null}

            <div className="mt-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-muted-foreground" />
                <div className="text-sm font-semibold">Izoh (ixtiyoriy)</div>
              </div>
              <Textarea
                data-testid="photo-ai-notes-input"
                className="mt-2 rounded-2xl"
                placeholder="Masalan: barglar sarg‘aygan, dog‘lar bor..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <Button
              data-testid="photo-ai-analyze-button"
              className="mt-4 w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={onAnalyze}
              disabled={!imageB64 || busy}
            >
              {busy ? "Tahlil qilinmoqda..." : "Tahlil qilish"}
            </Button>
          </CardContent>
        </Card>

        {result ? (
          <Card data-testid="photo-ai-result-card" className="mt-4 rounded-3xl">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-base font-semibold">Natija</div>
                  <div className="mt-1 text-sm text-muted-foreground">AI tavsiyasi</div>
                </div>
                <Badge data-testid="photo-ai-severity" className={`rounded-full ${sevBadge}`}>
                  {severity || "o‘rtacha"}
                </Badge>
              </div>

              <div className="mt-4 grid gap-3">
                <div data-testid="photo-ai-disease" className="rounded-2xl bg-secondary/60 p-3 text-sm">
                  <span className="font-semibold">Kasallik/zararkunanda:</span> {result.disease_or_pest}
                </div>
                <div data-testid="photo-ai-nutrition" className="rounded-2xl bg-secondary/60 p-3 text-sm">
                  <span className="font-semibold">Ozuqa yetishmovchiligi:</span> {result.nutrient_deficiency}
                </div>
                <div data-testid="photo-ai-stage" className="rounded-2xl bg-secondary/60 p-3 text-sm">
                  <span className="font-semibold">O‘sish bosqichi:</span> {result.growth_stage}
                </div>
                <div data-testid="photo-ai-actions" className="rounded-2xl bg-secondary/60 p-3 text-sm">
                  <div className="font-semibold">Amal qilish:</div>
                  <ul className="mt-2 list-disc pl-5">
                    {(result.action_steps || []).slice(0, 6).map((s, idx) => (
                      <li data-testid={`photo-ai-action-${idx}`} key={idx}>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex gap-2">
                  <Button
                    data-testid="photo-ai-add-task-button"
                    className="w-full rounded-2xl bg-accent text-accent-foreground hover:bg-accent/90"
                    onClick={onAddToCalendar}
                  >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Kalendarga qo‘shish
                  </Button>
                  <Button
                    data-testid="photo-ai-open-calendar-button"
                    variant="secondary"
                    className="w-full rounded-2xl"
                    onClick={() => nav("/calendar")}
                  >
                    Kalendar
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
