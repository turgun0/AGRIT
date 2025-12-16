import React from "react";
import { Cloud, CloudRain, CloudSun, CloudFog, CloudLightning, Snowflake } from "lucide-react";
import { Badge } from "@/components/ui/badge";

function iconFor(code) {
  switch (code) {
    case "sun":
      return CloudSun;
    case "sun-cloud":
      return CloudSun;
    case "fog":
      return CloudFog;
    case "rain":
      return CloudRain;
    case "storm":
      return CloudLightning;
    case "snow":
      return Snowflake;
    default:
      return Cloud;
  }
}

export default function TopBar({ title, subtitle, weather, right }) {
  const Icon = iconFor(weather?.icon);

  return (
    <div data-testid="top-bar" className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <div data-testid="top-bar-title" className="text-base font-semibold sm:text-lg">
          {title}
        </div>
        {subtitle ? (
          <div data-testid="top-bar-subtitle" className="text-xs text-muted-foreground">
            {subtitle}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        {weather ? (
          <Badge
            data-testid="top-bar-weather-badge"
            variant="secondary"
            className="gap-2 rounded-full px-3 py-1"
          >
            <Icon className="h-4 w-4" />
            <span data-testid="top-bar-weather-temp" className="text-xs font-medium">
              {Math.round(weather.temp_c)}°C
            </span>
            {weather.is_cached ? (
              <span data-testid="top-bar-weather-cached" className="text-[10px] text-muted-foreground">
                kesh
              </span>
            ) : null}
          </Badge>
        ) : null}
        {right}
      </div>
    </div>
  );
}
