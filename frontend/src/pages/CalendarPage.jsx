import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { bootstrap, completeTask, createTask, listTasks } from "@/lib/agritApi";

export default function CalendarPage() {
  const nav = useNavigate();

  const [boot, setBoot] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(new Date().toISOString().slice(0, 10));

  const farmId = boot?.farms?.[0]?.id;

  async function reload() {
    const b = await bootstrap();
    setBoot(b);
    if (b?.farms?.[0]?.id) {
      const ts = await listTasks({ farm_id: b.farms[0].id });
      setTasks(ts);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grouped = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const todayTasks = (tasks || []).filter((t) => t.due_date === today);
    const upcoming = (tasks || []).filter((t) => t.due_date > today).slice(0, 8);
    const done = (tasks || []).filter((t) => t.status === "done").slice(0, 6);
    return { today, todayTasks, upcoming, done };
  }, [tasks]);

  async function onComplete(id) {
    await completeTask(id);
    await reload();
  }

  async function onCreate() {
    if (!title.trim() || !farmId) return;
    await createTask({ farm_id: farmId, title: title.trim(), due_date: due });
    setOpen(false);
    setTitle("");
    await reload();
  }

  return (
    <div data-testid="page-calendar" className="mx-auto max-w-3xl">
      <TopBar
        title="Agro‑Kalendar"
        subtitle={boot?.profile?.region || ""}
        weather={boot?.weather}
        right={
          <div className="flex gap-2">
            <Button
              data-testid="calendar-back-button"
              variant="secondary"
              className="rounded-full"
              onClick={() => nav(-1)}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Orqaga
            </Button>
            <Button
              data-testid="calendar-add-button"
              className="rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setOpen(true)}
            >
              <Plus className="mr-2 h-4 w-4" />
              Vazifa
            </Button>
          </div>
        }
      />

      <div className="px-4 pb-6">
        <Card data-testid="calendar-today-card" className="rounded-3xl">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-base font-semibold">Bugun</div>
                <div data-testid="calendar-today-date" className="text-xs text-muted-foreground">
                  {grouped.today}
                </div>
              </div>
              <Badge data-testid="calendar-today-count" variant="secondary" className="rounded-full">
                {grouped.todayTasks.length}
              </Badge>
            </div>

            <div className="mt-3 space-y-2">
              {grouped.todayTasks.length ? (
                grouped.todayTasks.map((t) => (
                  <div
                    key={t.id}
                    data-testid={`calendar-task-${t.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{t.title}</div>
                      <div className="text-xs text-muted-foreground">{t.source === "auto" ? "Auto" : "Manual"}</div>
                    </div>
                    <Button
                      data-testid={`calendar-complete-${t.id}`}
                      variant="secondary"
                      className="rounded-full"
                      onClick={() => onComplete(t.id)}
                      disabled={t.status === "done"}
                    >
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      {t.status === "done" ? "Bajarildi" : "Bajar"}
                    </Button>
                  </div>
                ))
              ) : (
                <div data-testid="calendar-empty-today" className="text-sm text-muted-foreground">
                  Bugun vazifa yo‘q
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="mt-4 grid gap-3">
          <Card data-testid="calendar-upcoming-card" className="rounded-3xl">
            <CardContent className="p-4">
              <div className="text-base font-semibold">Keyingi vazifalar</div>
              <div className="mt-3 space-y-2">
                {grouped.upcoming.length ? (
                  grouped.upcoming.map((t) => (
                    <div
                      key={t.id}
                      data-testid={`calendar-upcoming-${t.id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{t.title}</div>
                        <div className="text-xs text-muted-foreground">{t.due_date}</div>
                      </div>
                      <Badge data-testid={`calendar-upcoming-status-${t.id}`} variant="secondary" className="rounded-full">
                        {t.status === "done" ? "Done" : "Open"}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div data-testid="calendar-empty-upcoming" className="text-sm text-muted-foreground">
                    Hozircha yo‘q
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card data-testid="calendar-history-card" className="rounded-3xl">
            <CardContent className="p-4">
              <div className="text-base font-semibold">Tarix (oxirgilar)</div>
              <div className="mt-3 space-y-2">
                {grouped.done.length ? (
                  grouped.done.map((t) => (
                    <div
                      key={t.id}
                      data-testid={`calendar-done-${t.id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{t.title}</div>
                        <div className="text-xs text-muted-foreground">{t.due_date}</div>
                      </div>
                      <Badge data-testid={`calendar-done-badge-${t.id}`} className="rounded-full bg-primary text-primary-foreground">
                        Done
                      </Badge>
                    </div>
                  ))
                ) : (
                  <div data-testid="calendar-empty-history" className="text-sm text-muted-foreground">
                    Hali yo‘q
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent data-testid="calendar-add-dialog" className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle data-testid="calendar-add-dialog-title">Yangi vazifa</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-2">
              <Label>Vazifa nomi</Label>
              <Input
                data-testid="calendar-add-title-input"
                className="rounded-2xl"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Sana</Label>
              <Input
                data-testid="calendar-add-date-input"
                type="date"
                className="rounded-2xl"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </div>
            <Button
              data-testid="calendar-add-submit"
              className="w-full rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={onCreate}
            >
              Saqlash
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
