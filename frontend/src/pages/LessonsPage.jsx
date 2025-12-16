import React, { useEffect, useMemo, useState } from "react";
import { Bookmark, Download, ExternalLink } from "lucide-react";

import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";

import { bookmarkLesson, bootstrap, getLessonBookmarks, listLessons } from "@/lib/agritApi";

export default function LessonsPage() {
  const [boot, setBoot] = useState(null);
  const [tab, setTab] = useState("all");
  const [items, setItems] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [progress, setProgress] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("agrit_lesson_progress") || "{}");
    } catch {
      return {};
    }
  });

  async function reload() {
    const b = await bootstrap();
    setBoot(b);
    const ls = await listLessons(tab === "all" ? {} : { category: tab });
    setItems(ls);
    const bm = await getLessonBookmarks();
    setBookmarks((bm.bookmarks || []).map((x) => x.lesson_id));
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const categories = useMemo(() => {
    const set = new Set((items || []).map((i) => i.category));
    return ["all", ...Array.from(set)];
  }, [items]);

  async function onBookmark(id) {
    await bookmarkLesson(id);
    await reload();
  }

  async function onOfflineDownload(url) {
    // relies on service-worker cache-first for same-origin; for external links it won't cache.
    try {
      await fetch(url, { mode: "no-cors" });
    } catch {
      // ignore
    }
  }

  return (
    <div data-testid="page-lessons" className="mx-auto max-w-3xl">
      <TopBar title="Darsliklar" subtitle={boot?.profile?.region || ""} weather={boot?.weather} />

      <div className="px-4 pb-6">
        <div className="rounded-3xl border border-border bg-card p-4">
          <div className="text-base font-semibold">Kategoriya</div>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList data-testid="lessons-tabs" className="mt-3 w-full rounded-2xl bg-secondary">
              {categories.slice(0, 4).map((c) => (
                <TabsTrigger data-testid={`lessons-tab-${c}`} key={c} value={c} className="rounded-2xl">
                  {c}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <div className="mt-4 grid gap-3">
          {items.map((it) => {
            const isBm = bookmarks.includes(it.id);
            return (
              <Card data-testid={`lesson-card-${it.id}`} key={it.id} className="rounded-3xl">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {it.thumbnail_url ? (
                        <img
                          data-testid={`lesson-thumbnail-${it.id}`}
                          src={it.thumbnail_url}
                          alt={it.title}
                          className="mb-3 h-36 w-full rounded-[12px] object-cover"
                          loading="lazy"
                        />
                      ) : null}
                      <div data-testid={`lesson-title-${it.id}`} className="text-base font-semibold truncate">
                        {it.title}
                      </div>
                      <div className="mt-1 text-sm text-muted-foreground">{it.description || ""}</div>

                      <div className="mt-3">
                        <div className="flex items-center justify-between">
                          <div data-testid={`lesson-progress-label-${it.id}`} className="text-xs font-semibold text-muted-foreground">
                            Progress
                          </div>
                          <div data-testid={`lesson-progress-value-${it.id}`} className="text-xs text-muted-foreground">
                            {Math.min(100, progress[it.id] || 0)}%
                          </div>
                        </div>
                        <Progress data-testid={`lesson-progress-bar-${it.id}`} className="mt-2 h-2" value={Math.min(100, progress[it.id] || 0)} />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Badge data-testid={`lesson-kind-${it.id}`} variant="secondary" className="rounded-full">
                          {it.kind}
                        </Badge>
                        <Badge data-testid={`lesson-category-${it.id}`} variant="secondary" className="rounded-full">
                          {it.category}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <Button
                        data-testid={`lesson-open-${it.id}`}
                        variant="secondary"
                        className="rounded-full"
                        onClick={() => {
                          setProgress((p) => {
                            const next = { ...p, [it.id]: Math.min(100, (p[it.id] || 0) + 20) };
                            localStorage.setItem("agrit_lesson_progress", JSON.stringify(next));
                            return next;
                          });
                          window.open(it.url, "_blank");
                        }}
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        Ochish
                      </Button>
                      <Button
                        data-testid={`lesson-bookmark-${it.id}`}
                        className={
                          isBm
                            ? "rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
                            : "rounded-full bg-accent text-accent-foreground hover:bg-accent/90"
                        }
                        onClick={() => onBookmark(it.id)}
                      >
                        <Bookmark className="mr-2 h-4 w-4" />
                        {isBm ? "Saqlangan" : "Bookmark"}
                      </Button>
                      <Button
                        data-testid={`lesson-offline-${it.id}`}
                        variant="secondary"
                        className="rounded-full"
                        onClick={() => onOfflineDownload(it.url)}
                      >
                        <Download className="mr-2 h-4 w-4" />
                        Offline
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {items.length ? null : (
            <div data-testid="lessons-empty" className="rounded-3xl border border-border bg-card p-5">
              <div className="text-base font-semibold">Hozircha yo‘q</div>
              <div className="mt-2 text-sm text-muted-foreground">Keyinroq darsliklar qo‘shiladi.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
