export type TemperatureUnit = 'celsius' | 'fahrenheit';
export type WindUnit = 'kmh' | 'mph';
export type PressureUnit = 'hpa' | 'inhg';

export interface UnitPreferences {
  temperature: TemperatureUnit;
  wind: WindUnit;
  pressure: PressureUnit;
}

export interface LocationResult {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  countryCode?: string;
  admin1?: string;
  timezone?: string;
}

export interface CurrentWeather {
  time: string;
  temperatureC: number;
  apparentTemperatureC: number;
  humidity: number;
  isDay: boolean;
  precipitationMm: number;
  weatherCode: number;
  cloudCover: number;
  pressureMslHpa: number;
  surfacePressureHpa: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windGustsKmh: number;
}

export interface HourlyPoint {
  time: string;
  hourLabel: string;
  temperatureC: number;
  apparentTemperatureC: number;
  humidity: number;
  dewPointC: number;
  precipitationProbability: number;
  precipitationMm: number;
  weatherCode: number;
  pressureMslHpa: number;
  cloudCover: number;
  visibilityMeters: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  uvIndex: number;
  isDay: boolean;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  apparentTempMaxC: number;
  apparentTempMinC: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationSumMm: number;
  precipitationProbabilityMax: number;
  windSpeedMaxKmh: number;
  windGustsMaxKmh: number;
  windDirectionDominantDeg: number;
}

export interface AirQualityData {
  usAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  nitrogenDioxide: number | null;
  sulphurDioxide: number | null;
  carbonMonoxide: number | null;
}

export interface WeatherDashboardData {
  location: LocationResult;
  timezone: string;
  timezoneAbbreviation: string;
  utcOffsetSeconds: number;
  elevationMeters: number;
  fetchedAtIso: string;
  current: CurrentWeather;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  airQuality: AirQualityData | null;
  airQualityError?: string;
}

export interface ApiLogEntry {
  id: string;
  endpointName: string;
  url: string;
  status: number;
  durationMs: number;
  timestamp: string;
  payload: unknown;
}
