/** The weather over the middle of Bengaluru, from Open-Meteo (free for sites like this one, CC BY 4.0). */
export interface Weather {
  /** Degrees Celsius. */
  temp: number;
  /** Share of the sky that is covered, 0 to 1. */
  cloud: number;
  /** Millimetres in the last quarter of an hour. */
  rain: number;
  /** WMO code: what kind of weather it is. */
  code: number;
}

export const WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=12.98&longitude=77.59&current=temperature_2m,precipitation,weather_code,cloud_cover&timezone=Asia%2FKolkata';

/** In words, for a name board. */
export function inWords({ code, cloud }: Pick<Weather, 'code' | 'cloud'>) {
  if (code >= 95) return 'thunderstorm';
  if (code >= 80) return 'showers';
  if (code >= 61) return 'rain';
  if (code >= 51) return 'drizzle';
  if (code >= 45) return 'fog';
  if (cloud > 0.8) return 'cloudy';
  if (cloud > 0.35) return 'some cloud';
  return 'clear sky';
}

/** Reads the answer of the weather service. Null when it isn't what we expect. */
export function readWeather(data: unknown): Weather | null {
  const now = (data as { current?: Record<string, unknown> } | null)?.current;
  const [temp, cloud, rain, code] = [
    now?.temperature_2m,
    now?.cloud_cover,
    now?.precipitation,
    now?.weather_code,
  ].map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null));
  if (temp === null || cloud === null || code === null) return null;
  return {
    temp: temp!,
    cloud: Math.min(1, Math.max(0, cloud! / 100)),
    rain: Math.max(0, rain ?? 0),
    code: code!,
  };
}
