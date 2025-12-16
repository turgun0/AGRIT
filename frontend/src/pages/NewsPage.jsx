import React, { useEffect, useState } from "react";

import TopBar from "@/components/TopBar";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { bootstrap, listNews } from "@/lib/agritApi";

export default function NewsPage() {
  const [boot, setBoot] = useState(null);
  const [items, setItems] = useState([]);

  useEffect(() => {
    (async () => {
      const b = await bootstrap();
      setBoot(b);
      const n = await listNews();
      setItems(n);
    })();
  }, []);

  return (
    <div data-testid="page-news" className="mx-auto max-w-3xl">
      <TopBar title="Yangiliklar" subtitle={boot?.profile?.region || ""} weather={boot?.weather} />

      <div className="px-4 pb-6">
        <div className="grid gap-3">
          {items.map((it) => (
            <Card data-testid={`news-card-${it.id}`} key={it.id} className="rounded-3xl">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {it.image_url ? (
                      <img
                        data-testid={`news-image-${it.id}`}
                        src={it.image_url}
                        alt={it.title}
                        className="mb-3 h-40 w-full rounded-[12px] object-cover"
                        loading="lazy"
                      />
                    ) : null}
                    <div data-testid={`news-title-${it.id}`} className="text-base font-semibold">
                      {it.title}
                    </div>
                    <div data-testid={`news-body-${it.id}`} className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap">
                      {it.body}
                    </div>
                  </div>
                  <Badge data-testid={`news-category-${it.id}`} variant="secondary" className="rounded-full">
                    {it.category}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}

          {items.length ? null : (
            <div data-testid="news-empty" className="rounded-3xl border border-border bg-card p-5">
              <div className="text-base font-semibold">Hozircha yo‘q</div>
              <div className="mt-2 text-sm text-muted-foreground">Yangiliklar yuklanmadi.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
