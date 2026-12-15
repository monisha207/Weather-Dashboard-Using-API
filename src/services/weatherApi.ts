import type {
  AirQualityData,
  ApiLogEntry,
  DailyPoint,
  HourlyPoint,
  LocationResult,
  WeatherDashboardData,
} from '../types/weather';

export type WeatherErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'HTTP_ERROR'
  | 'PARSE_ERROR'
  | 'GEOLOCATION_ERROR';

export class WeatherApiError extends Error {
  readonly code: WeatherErrorCode;
  readonly status?: number;
  readonly recoverable: boolean;

  constructor(
    message: string,
    code: WeatherErrorCode,
    options?: { status?: number; recoverable?: boolean }
  ) {
    super(message);
    this.name = 'WeatherApiError';
    this.code = code;
    this.status = options?.status;
    this.recoverable = options?.recoverable ?? true;
  }
}

export function validateSearchQuery(rawQuery: string): string | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    return 'Enter a city name, postal code, or coordinates (e.g., Tokyo or 51.50, -0.12).';
  }
  if (trimmed.length < 2) {
    return 'Please enter at least 2 characters to search for a location.';
  }
  if (trimmed.length > 80) {
    return 'Search query is too long. Limit to 80 characters.';
  }
  if (!/^[\p{L}\p{N}\s,.'\-°]+$/u.test(trimmed)) {
    return 'Location query contains unsupported symbols. Use letters, numbers, commas, or hyphens.';
  }
  return null;
}

function parseCoordinateQuery(query: string): { lat: number; lon: number } | null {
  const match = query.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    throw new WeatherApiError(
      'Coordinates out of range. Latitude must be between -90 and 90, longitude between -180 and 180.',
      'VALIDATION_ERROR',
      { recoverable: false }
    );
  }
  return { lat, lon };
}

async function fetchJsonWithValidation<T>(
  url: string,
  endpointName: string,
  signal?: AbortSignal
): Promise<{ json: T; log: ApiLogEntry }> {
  const start = performance.now();
  let response: Response;

  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new WeatherApiError(
      'Unable to reach the meteorological API. Check your internet connection and retry.',
      'NETWORK_ERROR',
      { recoverable: true }
    );
  }

  const durationMs = Math.round(performance.now() - start);

  if (!response.ok) {
    if (response.status === 429) {
      throw new WeatherApiError(
        'API rate limit reached temporarily. Wait a few seconds and try again.',
        'HTTP_ERROR',
        { status: 429, recoverable: true }
      );
    }
    throw new WeatherApiError(
      `Weather service returned HTTP ${response.status} (${response.statusText || 'Request failed'}).`,
      'HTTP_ERROR',
      { status: response.status, recoverable: true }
    );
  }

  let json: T;
  try {
    json = (await response.json()) as T;
  } catch {
    throw new WeatherApiError(
      'Received malformed JSON from the weather API.',
      'PARSE_ERROR',
      { status: response.status, recoverable: true }
    );
  }

  return {
    json,
    log: {
      id: `${endpointName}-${Date.now()}`,
      endpointName,
      url,
      status: response.status,
      durationMs,
      timestamp: new Date().toISOString(),
      payload: json,
    },
  };
}

interface GeocodingApiItem {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
}

interface GeocodingApiResponse {
  results?: GeocodingApiItem[];
  error?: boolean;
  reason?: string;
}

export async function searchLocations(
  rawQuery: string,
  signal?: AbortSignal
): Promise<{ results: LocationResult[]; log: ApiLogEntry }> {
  const validationIssue = validateSearchQuery(rawQuery);
  if (validationIssue) {
    throw new WeatherApiError(validationIssue, 'VALIDATION_ERROR', { recoverable: false });
  }

  const coords = parseCoordinateQuery(rawQuery);
  if (coords) {
    const resolved = await reverseGeocodeCoordinates(coords.lat, coords.lon, signal);
    return {
      results: [resolved],
      log: {
        id: `coord-${Date.now()}`,
        endpointName: 'Coordinate Lookup',
        url: `direct:${coords.lat},${coords.lon}`,
        status: 200,
        durationMs: 0,
        timestamp: new Date().toISOString(),
        payload: resolved,
      },
    };
  }

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    rawQuery.trim()
  )}&count=6&language=en&format=json`;

  const { json, log } = await fetchJsonWithValidation<GeocodingApiResponse>(
    url,
    'Open-Meteo Geocoding',
    signal
  );

  if (json.error) {
    throw new WeatherApiError(json.reason || 'Geocoding query was rejected.', 'HTTP_ERROR');
  }

  const items = json.results ?? [];
  if (items.length === 0) {
    throw new WeatherApiError(
      `No matching cities or weather stations found for "${rawQuery.trim()}".`,
      'NOT_FOUND',
      { recoverable: false }
    );
  }

  const results: LocationResult[] = items.map((item) => ({
    id: `${item.id}-${item.latitude.toFixed(3)}-${item.longitude.toFixed(3)}`,
    name: item.name,
    latitude: item.latitude,
    longitude: item.longitude,
    elevation: item.elevation,
    country: item.country,
    countryCode: item.country_code,
    admin1: item.admin1,
    timezone: item.timezone,
  }));

  return { results, log };
}

interface BigDataCloudReverseResponse {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
  countryCode?: string;
}

export async function reverseGeocodeCoordinates(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<LocationResult> {
  const fallback: LocationResult = {
    id: `geo-${lat.toFixed(3)}-${lon.toFixed(3)}`,
    name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
    latitude: lat,
    longitude: lon,
    admin1: 'Custom Coordinates',
  };

  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const { json } = await fetchJsonWithValidation<BigDataCloudReverseResponse>(
      url,
      'Reverse Geocode',
      signal
    );
    const cityName = json.city || json.locality || json.principalSubdivision;
    if (!cityName) return fallback;
    return {
      id: `geo-${lat.toFixed(3)}-${lon.toFixed(3)}`,
      name: cityName,
      latitude: lat,
      longitude: lon,
      admin1: json.principalSubdivision !== cityName ? json.principalSubdivision : undefined,
      country: json.countryName,
      countryCode: json.countryCode,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return fallback;
  }
}

interface OpenMeteoForecastResponse {
  latitude: number;
  longitude: number;
  elevation?: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation: string;
  error?: boolean;
  reason?: string;
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    precipitation: number;
    weather_code: number;
    cloud_cover: number;
    pressure_msl: number;
    surface_pressure: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    relative_humidity_2m: number[];
    dew_point_2m: number[];
    apparent_temperature: number[];
    precipitation_probability: number[];
    precipitation: number[];
    weather_code: number[];
    pressure_msl: number[];
    cloud_cover: number[];
    visibility: number[];
    wind_speed_10m: number[];
    wind_direction_10m: number[];
    uv_index: number[];
    is_day: number[];
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    apparent_temperature_max: number[];
    apparent_temperature_min: number[];
    sunrise: string[];
    sunset: string[];
    uv_index_max: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max: number[];
    wind_direction_10m_dominant: number[];
  };
}

interface OpenMeteoAirQualityResponse {
  error?: boolean;
  reason?: string;
  current?: {
    us_aqi: number | null;
    pm10: number | null;
    pm2_5: number | null;
    carbon_monoxide: number | null;
    nitrogen_dioxide: number | null;
    sulphur_dioxide: number | null;
    ozone: number | null;
  };
}

export async function fetchWeatherBundle(
  location: LocationResult,
  signal?: AbortSignal
): Promise<{ data: WeatherDashboardData; logs: ApiLogEntry[] }> {
  const lat = location.latitude.toFixed(4);
  const lon = location.longitude.toFixed(4);

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,pressure_msl,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,uv_index,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant` +
    `&timezone=auto&forecast_days=7`;

  const airQualityUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=auto`;

  const [forecastSettled, aqSettled] = await Promise.allSettled([
    fetchJsonWithValidation<OpenMeteoForecastResponse>(forecastUrl, 'Open-Meteo Forecast', signal),
    fetchJsonWithValidation<OpenMeteoAirQualityResponse>(airQualityUrl, 'Open-Meteo Air Quality', signal),
  ]);

  if (forecastSettled.status === 'rejected') {
    throw forecastSettled.reason;
  }

  const forecastResult = forecastSettled.value;
  const f = forecastResult.json;

  if (f.error) {
    throw new WeatherApiError(f.reason || 'Weather forecast request failed.', 'HTTP_ERROR');
  }

  if (!f.current || !f.hourly || !f.daily) {
    throw new WeatherApiError(
      'Weather API response was missing required forecast fields.',
      'PARSE_ERROR'
    );
  }

  // Find current hour index so the 24-hour chart starts at the location's current hour
  const currentTimePrefix = f.current.time.slice(0, 13); // "YYYY-MM-DDTHH"
  let startIndex = f.hourly.time.findIndex((t) => t.startsWith(currentTimePrefix));
  if (startIndex < 0) startIndex = 0;

  const hourlySliceEnd = Math.min(startIndex + 25, f.hourly.time.length);
  const hourly: HourlyPoint[] = [];
  for (let i = startIndex; i < hourlySliceEnd; i++) {
    const rawTime = f.hourly.time[i];
    hourly.push({
      time: rawTime,
      hourLabel: rawTime.slice(11, 16),
      temperatureC: f.hourly.temperature_2m[i] ?? f.current.temperature_2m,
      apparentTemperatureC: f.hourly.apparent_temperature[i] ?? f.current.apparent_temperature,
      humidity: f.hourly.relative_humidity_2m[i] ?? f.current.relative_humidity_2m,
      dewPointC: f.hourly.dew_point_2m[i] ?? 0,
      precipitationProbability: f.hourly.precipitation_probability[i] ?? 0,
      precipitationMm: f.hourly.precipitation[i] ?? 0,
      weatherCode: f.hourly.weather_code[i] ?? f.current.weather_code,
      pressureMslHpa: f.hourly.pressure_msl[i] ?? f.current.pressure_msl,
      cloudCover: f.hourly.cloud_cover[i] ?? f.current.cloud_cover,
      visibilityMeters: f.hourly.visibility[i] ?? 10000,
      windSpeedKmh: f.hourly.wind_speed_10m[i] ?? f.current.wind_speed_10m,
      windDirectionDeg: f.hourly.wind_direction_10m[i] ?? f.current.wind_direction_10m,
      uvIndex: f.hourly.uv_index[i] ?? 0,
      isDay: (f.hourly.is_day[i] ?? 1) === 1,
    });
  }

  const daily: DailyPoint[] = f.daily.time.map((date, idx) => ({
    date,
    weatherCode: f.daily!.weather_code[idx] ?? 0,
    tempMaxC: f.daily!.temperature_2m_max[idx] ?? 0,
    tempMinC: f.daily!.temperature_2m_min[idx] ?? 0,
    apparentTempMaxC: f.daily!.apparent_temperature_max[idx] ?? 0,
    apparentTempMinC: f.daily!.apparent_temperature_min[idx] ?? 0,
    sunrise: f.daily!.sunrise[idx] ?? '',
    sunset: f.daily!.sunset[idx] ?? '',
    uvIndexMax: f.daily!.uv_index_max[idx] ?? 0,
    precipitationSumMm: f.daily!.precipitation_sum[idx] ?? 0,
    precipitationProbabilityMax: f.daily!.precipitation_probability_max[idx] ?? 0,
    windSpeedMaxKmh: f.daily!.wind_speed_10m_max[idx] ?? 0,
    windGustsMaxKmh: f.daily!.wind_gusts_10m_max[idx] ?? 0,
    windDirectionDominantDeg: f.daily!.wind_direction_10m_dominant[idx] ?? 0,
  }));

  let airQuality: AirQualityData | null = null;
  let airQualityError: string | undefined;
  const logs: ApiLogEntry[] = [forecastResult.log];

  if (aqSettled.status === 'fulfilled') {
    logs.push(aqSettled.value.log);
    const aq = aqSettled.value.json;
    if (aq.current) {
      airQuality = {
        usAqi: aq.current.us_aqi ?? null,
        pm25: aq.current.pm2_5 ?? null,
        pm10: aq.current.pm10 ?? null,
        ozone: aq.current.ozone ?? null,
        nitrogenDioxide: aq.current.nitrogen_dioxide ?? null,
        sulphurDioxide: aq.current.sulphur_dioxide ?? null,
        carbonMonoxide: aq.current.carbon_monoxide ?? null,
      };
    }
  } else if (!(aqSettled.reason instanceof DOMException && aqSettled.reason.name === 'AbortError')) {
    airQualityError =
      aqSettled.reason instanceof Error
        ? aqSettled.reason.message
        : 'Air quality telemetry temporarily unavailable.';
  }

  const data: WeatherDashboardData = {
    location: {
      ...location,
      elevation: f.elevation ?? location.elevation,
      timezone: f.timezone,
    },
    timezone: f.timezone,
    timezoneAbbreviation: f.timezone_abbreviation,
    utcOffsetSeconds: f.utc_offset_seconds,
    elevationMeters: Math.round(f.elevation ?? location.elevation ?? 0),
    fetchedAtIso: new Date().toISOString(),
    current: {
      time: f.current.time,
      temperatureC: f.current.temperature_2m,
      apparentTemperatureC: f.current.apparent_temperature,
      humidity: f.current.relative_humidity_2m,
      isDay: f.current.is_day === 1,
      precipitationMm: f.current.precipitation,
      weatherCode: f.current.weather_code,
      cloudCover: f.current.cloud_cover,
      pressureMslHpa: f.current.pressure_msl,
      surfacePressureHpa: f.current.surface_pressure,
      windSpeedKmh: f.current.wind_speed_10m,
      windDirectionDeg: f.current.wind_direction_10m,
      windGustsKmh: f.current.wind_gusts_10m,
    },
    hourly,
    daily,
    airQuality,
    airQualityError,
  };

  return { data, logs };
}

export async function fetchQuickLocationSummary(
  location: LocationResult,
  signal?: AbortSignal
): Promise<{ tempC: number; weatherCode: number; isDay: boolean } | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude.toFixed(
      4
    )}&longitude=${location.longitude.toFixed(
      4
    )}&current=temperature_2m,weather_code,is_day&timezone=auto`;
    const { json } = await fetchJsonWithValidation<OpenMeteoForecastResponse>(
      url,
      'Quick Summary',
      signal
    );
    if (!json.current) return null;
    return {
      tempC: json.current.temperature_2m,
      weatherCode: json.current.weather_code,
      isDay: json.current.is_day === 1,
    };
  } catch {
    return null;
  }
}
