/* eslint-disable react/no-unescaped-entities */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Info, Send, Camera } from "lucide-react";
import { useNavigate } from "react-router-dom";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

import { aiChat, aiPhoto, bootstrap } from "@/lib/agritApi";
import { fileToBase64 } from "@/lib/offline";

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function ThinkingDots() {
  return (
    <span data-testid="ai-thinking-dots" className="inline-flex items-center gap-1">
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: "0ms" }} />
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: "120ms" }} />
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce" style={{ animationDelay: "240ms" }} />
    </span>
  );
}

function Bubble({ msg, onToggleExpand }) {
  const isUser = msg.role === "user";
  const align = isUser ? "justify-end" : "justify-start";

  // User bubble: green, white text, bottom-right sharp
  const userBubble = "bg-[#2E7D32] text-white rounded-2xl rounded-br-[6px]";

  // AI bubble: light neutral, dark text, bottom-left sharp
  const aiBubble = "bg-[#F4F6F8] text-[#111827] rounded-2xl rounded-bl-[6px]";

  const bubbleCls = isUser ? userBubble : aiBubble;

  const label = isUser ? "👤 Siz" : "🤖 AGRIT AI";

  const isLong = !isUser && msg.type === "text" && (msg.text || "").length > 260;
  const showText = isLong && !msg.expanded ? `${(msg.text || "").slice(0, 260)}…` : msg.text;

  return (
    <div data-testid={`ai-chat-row-${msg.id}`} className={`flex ${align}`}>
      <div className="max-w-[75%]">
        <div data-testid={`ai-chat-label-${msg.id}`} className="mb-1 text-[11px] text-muted-foreground">
          {label}
        </div>

        <div data-testid={`ai-chat-bubble-${msg.id}`} className={`px-4 py-3 text-sm shadow-[var(--agrit-shadow)] ${bubbleCls}`}>
          {msg.type === "image" ? (
            <div>
              <div data-testid={`ai-chat-image-caption-${msg.id}`} className={isUser ? "text-white/90 text-xs" : "text-muted-foreground text-xs"}>
                📷 Rasm yuborildi
              </div>
              <img
                data-testid={`ai-chat-image-preview-${msg.id}`}
                src={`data:image/jpeg;base64,${msg.image_base64}`}
                alt="preview"
                className="mt-2 h-44 w-full rounded-xl object-cover"
              />
            </div>
          ) : (
            <div data-testid={`ai-chat-text-${msg.id}`} className="whitespace-pre-wrap">
              {showText}
            </div>
          )}

          <div data-testid={`ai-chat-time-${msg.id}`} className={isUser ? "mt-2 text-[10px] text-white/75" : "mt-2 text-[10px] text-muted-foreground"}>
            {formatTime(msg.ts)}
          </div>
        </div>

        {isLong ? (
          <button
            data-testid={`ai-chat-expand-${msg.id}`}
            className="mt-2 inline-flex rounded-full bg-secondary/15 px-3 py-1 text-[11px] font-semibold text-foreground transition-colors hover:bg-secondary/25"
            onClick={() => onToggleExpand(msg.id)}
          >
            {msg.expanded ? "Yopish" : "Batafsil tushuntir"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default function AiAssistantPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [openInfo, setOpenInfo] = useState(false);

  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const [msgs, setMsgs] = useState(() => {
    const now = Date.now();
    return [
      {
        id: `m-${now}`,
        role: "assistant",
        type: "text",
        text: "Assalomu alaykum! Men AGRIT AI Yordamchi. Savol bering yoki rasm yuboring.",
        ts: now,
        expanded: false,
      },
    ];
  });

  const sessionId = useMemo(() => `chat-${crypto.randomUUID()}`, []);
  const bottomRef = useRef(null);

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
    })();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs.length, busy, error]);

  function pushMsg(m) {
    setMsgs((prev) => [...prev, m]);
  }

  function onToggleExpand(id) {
    setMsgs((prev) => prev.map((m) => (m.id === id ? { ...m, expanded: !m.expanded } : m)));
  }

  async function onSend() {
    const q = text.trim();
    if (!q || busy) return;

    setError(null);

    const ts = Date.now();
    pushMsg({ id: `u-${ts}`, role: "user", type: "text", text: q, ts, expanded: false });
    setText("");

    setBusy(true);
    try {
      const res = await aiChat(sessionId, q);
      const ats = Date.now();
      pushMsg({
        id: `a-${ats}`,
        role: "assistant",
        type: "text",
        text: res.answer_text,
        ts: ats,
        expanded: false,
      });
    } catch (e) {
      setError("Aloqa vaqtincha uzildi. Qayta urinib ko‘ring.");
    } finally {
      setBusy(false);
    }
  }

  async function onPickImage(file) {
    if (busy) return;

    setError(null);
    const b64 = await fileToBase64(file);

    const ts = Date.now();
    pushMsg({ id: `uimg-${ts}`, role: "user", type: "image", image_base64: b64, ts, expanded: false });

    setBusy(true);
    try {
      const res = await aiPhoto(sessionId, b64, null);
      const r = res.result || {};
      const ats = Date.now();
      const aiText =
        `Muammo: ${r.disease_or_pest || "Aniq emas"}\n` +
        `Og‘irlik: ${r.severity || "o‘rtacha"}\n` +
        `Tavsiya: ${(r.action_steps || []).slice(0, 4).join("; ") || "Yaqinroq rasm yuboring"}`;

      pushMsg({ id: `aimg-${ats}`, role: "assistant", type: "text", text: aiText, ts: ats, expanded: false });
    } catch (e) {
      setError("Aloqa vaqtincha uzildi. Qayta urinib ko‘ring.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="page-ai" className="mx-auto max-w-3xl">
      <TopBar
        title="AGRIT AI Yordamchi"
        subtitle="Savol bering yoki rasm orqali muammo aniqlang"
        weather={boot?.weather}
        right={
          <div className="flex gap-2">
            <Button
              data-testid="ai-info-button"
              variant="secondary"
              className="rounded-full"
              onClick={() => setOpenInfo(true)}
            >
              <Info className="h-4 w-4" />
            </Button>
            <Button
              data-testid="ai-back-button"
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
        <Card data-testid="ai-chat-card" className="rounded-[12px] shadow-[var(--agrit-shadow)]">
          <CardContent className="p-0">
            <ScrollArea data-testid="ai-chat-scroll" className="h-[540px]">
              <div className="space-y-4 p-4">
                {msgs.map((m) => (
                  <Bubble key={m.id} msg={m} onToggleExpand={onToggleExpand} />
                ))}

                {busy ? (
                  <div data-testid="ai-thinking-row" className="flex justify-start">
                    <div className="max-w-[75%]">
                      <div className="mb-1 text-[11px] text-muted-foreground">🤖 AGRIT AI</div>
                      <div className="rounded-2xl rounded-bl-[6px] bg-[#F4F6F8] px-4 py-3 text-sm text-[#111827] shadow-[var(--agrit-shadow)]">
                        <span data-testid="ai-thinking-text">AGRIT AI javob yozmoqda… </span>
                        <ThinkingDots />
                      </div>
                    </div>
                  </div>
                ) : null}

                {error ? (
                  <div data-testid="ai-error-row" className="flex justify-start">
                    <div className="max-w-[75%]">
                      <div className="mb-1 text-[11px] text-muted-foreground">🤖 AGRIT AI</div>
                      <div data-testid="ai-error-bubble" className="rounded-2xl rounded-bl-[6px] bg-[#F4F6F8] px-4 py-3 text-sm text-[#111827] shadow-[var(--agrit-shadow)]">
                        {error}
                      </div>
                    </div>
                  </div>
                ) : null}

                <div ref={bottomRef} />
              </div>
            </ScrollArea>

            <div data-testid="ai-input-bar" className="sticky bottom-0 border-t border-border bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
              <div className="flex items-center gap-2">
                <label className="cursor-pointer">
                  <input
                    data-testid="ai-photo-input"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && onPickImage(e.target.files[0])}
                  />
                  <Button
                    data-testid="ai-photo-button"
                    variant="secondary"
                    className="rounded-2xl"
                    disabled={busy}
                  >
                    <Camera className="h-4 w-4" />
                  </Button>
                </label>

                <Input
                  data-testid="ai-text-input"
                  className="rounded-2xl"
                  placeholder="Masalan: Qachon sug‘orish kerak?"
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
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={openInfo} onOpenChange={setOpenInfo}>
        <DialogContent data-testid="ai-info-dialog" className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="ai-info-title">Qanday ishlatish</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm text-muted-foreground">
            <div data-testid="ai-info-line-1">• Savolni qisqa yozing.</div>
            <div data-testid="ai-info-line-2">• Muammo bo‘lsa, rasm yuboring (barg/novda yaqin).</div>
            <div data-testid="ai-info-line-3">• Community bo‘limida AI yo‘q (faqat fermerlar chat).</div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
