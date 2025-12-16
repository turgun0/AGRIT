import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Send, Image as ImageIcon, Video } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

import { aiChat, aiPhoto, bootstrap } from "@/lib/agritApi";
import { fileToBase64 } from "@/lib/offline";

function bubbleClass({ role, level }) {
  // Talab: foydalanuvchi (AI'ga savol) — O‘NG tomonda, AI javobi — CHAP tomonda
  const isUser = role === "user";
  if (isUser) return "bg-primary text-primary-foreground";

  // AI color-coded responses: Green OK, Orange Ehtiyot, Red Muammo
  if (level === "danger") return "bg-[#B91C1C] text-white";
  if (level === "warn") return "bg-accent text-accent-foreground";
  return "bg-secondary/15 text-foreground";
}

function Bubble({ role, text, level, testid }) {
  const isUser = role === "user";
  return (
    <div data-testid={testid} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-[12px] px-4 py-3 text-sm ${bubbleClass({ role, level })}`}>
        {text}
      </div>
    </div>
  );
}

function dayKey(ts) {
  try {
    return new Date(ts).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

function DateSeparator({ label, testid }) {
  return (
    <div data-testid={testid} className="flex items-center justify-center py-1">
      <span className="rounded-full bg-secondary/20 px-3 py-1 text-[11px] text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

export default function AiAssistantPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const [msgs, setMsgs] = useState([
    {
      role: "assistant",
      level: "ok",
      text: "Salom! Men AGRIT AI Yordamchiman. Savolingizni yozing (masalan: qachon sug‘oray?).",
      ts: Date.now(),
    },
  ]);

  const sessionId = useMemo(() => `chat-${crypto.randomUUID()}`, []);

  React.useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
    })();
  }, []);

  async function onSend() {
    const q = text.trim();
    if (!q) return;

    setMsgs((m) => [...m, { role: "user", text: q, ts: Date.now() }]);
    setText("");
    setBusy(true);
    try {
      const res = await aiChat(sessionId, q);
      const lower = (res.answer_text || "").toLowerCase();
      const level =
        lower.includes("muammo") || lower.includes("kasallik")
          ? "danger"
          : lower.includes("ehtiyot") || lower.includes("ogohlant")
            ? "warn"
            : "ok";
      setMsgs((m) => [...m, { role: "assistant", level, text: res.answer_text, ts: Date.now() }]);
    } finally {
      setBusy(false);
    }
  }

  async function onPickImage(file) {
    const b64 = await fileToBase64(file);
    setBusy(true);
    try {
      setMsgs((m) => [...m, { role: "user", text: "[Rasm yuborildi]", ts: Date.now() }]);
      const res = await aiPhoto(sessionId, b64, null);
      const t =
        `Kasallik/zararkunanda: ${res.result.disease_or_pest}\n` +
        `Ozuqa yetishmovchiligi: ${res.result.nutrient_deficiency}\n` +
        `Bosqich: ${res.result.growth_stage}\n` +
        `Og‘irlik: ${res.result.severity}\n` +
        `Tavsiya: ${(res.result.action_steps || []).slice(0, 4).join("; ")}`;
      const level =
        res?.result?.severity === "yuqori"
          ? "danger"
          : res?.result?.severity === "o‘rtacha"
            ? "warn"
            : "ok";
      setMsgs((m) => [...m, { role: "assistant", level, text: t, ts: Date.now() }]);
    } finally {
      setBusy(false);
    }
  }

  async function onPickVideo(file) {
    // Spec requires attach video; AI video analysis is not enabled in MVP.
    setBusy(true);
    try {
      setMsgs((m) => [...m, { role: "user", text: `[Video yuborildi] (${file.name})`, ts: Date.now() }]);
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          level: "warn",
          text: "Video tahlili hozircha beta. Iltimos rasm yuboring yoki matn bilan tushuntiring.",
          ts: Date.now(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  const renderMsgs = useMemo(() => {
    const out = [];
    let prevDay = null;
    msgs.forEach((m, idx) => {
      const d = dayKey(m.ts);
      if (d && d !== prevDay) {
        out.push({ kind: "sep", id: `sep-${d}-${idx}`, label: d });
        prevDay = d;
      }
      out.push({ kind: "msg", id: `m-${idx}`, msg: m, idx });
    });
    return out;
  }, [msgs]);

  return (
    <div data-testid="page-ai" className="mx-auto max-w-3xl">
      <TopBar
        title="AI Yordamchi"
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <Button
            data-testid="ai-back-button"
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
        <Card data-testid="ai-chat-card" className="rounded-[12px] shadow-[var(--agrit-shadow)]">
          <CardContent className="p-0">
            <ScrollArea data-testid="ai-chat-scroll" className="h-[520px]">
              <div className="space-y-3 p-4">
                {renderMsgs.map((x) => {
                  if (x.kind === "sep") {
                    return <DateSeparator key={x.id} label={x.label} testid={`ai-date-sep-${x.label}`} />;
                  }
                  return (
                    <Bubble
                      key={x.id}
                      role={x.msg.role}
                      text={x.msg.text}
                      level={x.msg.level}
                      testid={`ai-bubble-${x.idx}`}
                    />
                  );
                })}
              </div>
            </ScrollArea>

            <div className="border-t border-border p-3">
              <div className="flex items-center gap-2">
                <label className="cursor-pointer">
                  <input
                    data-testid="ai-image-input"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && onPickImage(e.target.files[0])}
                  />
                  <Button
                    data-testid="ai-attach-image-button"
                    variant="secondary"
                    className="rounded-2xl"
                    disabled={busy}
                  >
                    <ImageIcon className="h-4 w-4" />
                  </Button>
                </label>

                <label className="cursor-pointer">
                  <input
                    data-testid="ai-video-input"
                    type="file"
                    accept="video/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && onPickVideo(e.target.files[0])}
                  />
                  <Button
                    data-testid="ai-attach-video-button"
                    variant="secondary"
                    className="rounded-2xl"
                    disabled={busy}
                  >
                    <Video className="h-4 w-4" />
                  </Button>
                </label>

                <Input
                  data-testid="ai-text-input"
                  className="rounded-2xl"
                  placeholder="Savol yozing..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") onSend();
                  }}
                  disabled={busy}
                />
                <Button
                  data-testid="ai-send-button"
                  className="rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={onSend}
                  disabled={busy}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
              {busy ? (
                <div data-testid="ai-busy-text" className="mt-2 text-xs text-muted-foreground">
                  Javob tayyorlanmoqda...
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <div data-testid="ai-hint" className="mt-4 text-sm text-muted-foreground">
          Eslatma: Internet zaif bo‘lsa, qisqa savollar bering.
        </div>
      </div>
    </div>
  );
}
