import { getWeatherCondition } from '../utils/weatherFormatters';

interface WeatherIconProps {
  code: number;
  isDay?: boolean;
  size?: number;
  animate?: boolean;
  className?: string;
}

export function WeatherIcon({
  code,
  isDay = true,
  size = 32,
  animate = false,
  className = '',
}: WeatherIconProps) {
  const { category, label } = getWeatherCondition(code, isDay);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={label}
    >
      {category === 'clear' && isDay && (
        <g>
          <circle cx="24" cy="24" r="9.5" fill="#F59E0B" />
          <g
            stroke="#F59E0B"
            strokeWidth="2.5"
            strokeLinecap="round"
            className={animate ? 'weather-spin-slow' : ''}
          >
            <line x1="24" y1="5" x2="24" y2="9.5" />
            <line x1="24" y1="38.5" x2="24" y2="43" />
            <line x1="5" y1="24" x2="9.5" y2="24" />
            <line x1="38.5" y1="24" x2="43" y2="24" />
            <line x1="10.56" y1="10.56" x2="13.75" y2="13.75" />
            <line x1="34.25" y1="34.25" x2="37.44" y2="37.44" />
            <line x1="37.44" y1="10.56" x2="34.25" y2="13.75" />
            <line x1="13.75" y1="34.25" x2="10.56" y2="37.44" />
          </g>
        </g>
      )}

      {category === 'clear' && !isDay && (
        <path
          d="M31.5 34.2C24.8 34.2 19.4 28.8 19.4 22.1C19.4 17.6 21.8 13.7 25.4 11.6C24.7 11.5 23.9 11.4 23.1 11.4C15.9 11.4 10.1 17.2 10.1 24.4C10.1 31.6 15.9 37.4 23.1 37.4C28.9 37.4 33.8 33.6 35.5 28.4C34.3 32 33 34.2 31.5 34.2Z"
          fill="#38BDF8"
          stroke="#0284C7"
          strokeWidth="1.5"
          strokeLinejoin="round"
          className={animate ? 'weather-float-slow' : ''}
        />
      )}

      {category === 'partly-cloudy' && (
        <g className={animate ? 'weather-float-slow' : ''}>
          {isDay ? (
            <>
              <circle cx="19" cy="18" r="6.5" fill="#F59E0B" />
              <g stroke="#F59E0B" strokeWidth="2" strokeLinecap="round">
                <line x1="19" y1="7" x2="19" y2="9.5" />
                <line x1="8" y1="18" x2="10.5" y2="18" />
                <line x1="11.2" y1="10.2" x2="13" y2="12" />
                <line x1="26.8" y1="10.2" x2="25" y2="12" />
                <line x1="11.2" y1="25.8" x2="13" y2="24" />
              </g>
            </>
          ) : (
            <path
              d="M22.5 22.5C18.9 22.5 16 19.6 16 16C16 13.7 17.2 11.7 19 10.5C18.5 10.4 18 10.4 17.5 10.4C13.4 10.4 10 13.8 10 17.9C10 22 13.4 25.4 17.5 25.4C20.7 25.4 23.4 23.4 24.5 20.6C23.9 21.8 23.2 22.5 22.5 22.5Z"
              fill="#38BDF8"
            />
          )}
          <path
            d="M17.5 35.5H33.5C37.1 35.5 40 32.6 40 29C40 25.6 37.4 22.9 34.1 22.6C33 18.8 29.5 16 25.3 16C20.2 16 16.1 20.1 16.1 25.2C16.1 25.5 16.1 25.8 16.2 26.1C13.6 26.6 11.7 28.9 11.7 31.6C11.7 33.8 13.5 35.5 17.5 35.5Z"
            className="fill-slate-200 stroke-slate-400 dark:fill-slate-600 dark:stroke-slate-400"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      )}

      {category === 'overcast' && (
        <g className={animate ? 'weather-float-slow' : ''}>
          <path
            d="M14 28H35C38.3 28 41 25.3 41 22C41 18.9 38.6 16.3 35.6 16C34.5 12.2 31 9.5 26.9 9.5C22.1 9.5 18.2 13.2 17.9 17.9C14.6 18.3 12 21.1 12 24.5C12 26.4 12.9 28 14 28Z"
            className="fill-slate-300 stroke-slate-400 dark:fill-slate-700 dark:stroke-slate-500"
            strokeWidth="1.5"
          />
          <path
            d="M12.5 36.5H31.5C35.1 36.5 38 33.6 38 30C38 26.6 35.4 23.9 32.1 23.6C31 19.8 27.5 17 23.3 17C18.2 17 14.1 21.1 14.1 26.2C14.1 26.5 14.1 26.8 14.2 27.1C11.6 27.6 9.7 29.9 9.7 32.6C9.7 34.8 10.9 36.5 12.5 36.5Z"
            className="fill-slate-200 stroke-slate-400 dark:fill-slate-600 dark:stroke-slate-400"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      )}

      {category === 'fog' && (
        <g className={animate ? 'weather-float-slow' : ''}>
          <path
            d="M13.5 25H34.5C37.5 25 40 22.5 40 19.5C40 16.7 37.9 14.4 35.1 14.1C34.1 10.9 31.1 8.5 27.5 8.5C23.1 8.5 19.5 12.1 19.5 16.5C19.5 16.7 19.5 17 19.6 17.2C17.2 17.6 15.4 19.7 15.4 22.1C15.4 23.8 14.4 25 13.5 25Z"
            className="fill-slate-200 stroke-slate-400 dark:fill-slate-600 dark:stroke-slate-400"
            strokeWidth="1.5"
          />
          <g className="stroke-slate-400 dark:stroke-slate-400" strokeWidth="2.2" strokeLinecap="round">
            <line x1="10" y1="30" x2="38" y2="30" />
            <line x1="14" y1="35" x2="34" y2="35" />
            <line x1="18" y1="40" x2="30" y2="40" />
          </g>
        </g>
      )}

      {(category === 'drizzle' || category === 'rain') && (
        <g className={animate ? 'weather-float-slow' : ''}>
          <path
            d="M13 28.5H34C37.3 28.5 40 25.8 40 22.5C40 19.4 37.6 16.8 34.6 16.5C33.5 12.7 30 10 25.9 10C20.9 10 16.9 14 16.9 19C16.9 19.3 16.9 19.6 17 19.9C14.2 20.4 12 22.8 12 25.7C12 27.3 12.4 28.5 13 28.5Z"
            className="fill-slate-200 stroke-slate-400 dark:fill-slate-600 dark:stroke-slate-400"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <g stroke="#20C9E5" strokeWidth="2.2" strokeLinecap="round">
            <line x1="17" y1="33" x2="15" y2="38.5" />
            <line x1="24" y1="33" x2="22" y2="40.5" />
            <line x1="31" y1="33" x2="29" y2="38.5" />
          </g>
        </g>
      )}

      {category === 'snow' && (
        <g className={animate ? 'weather-float-slow' : ''}>
          <path
            d="M13 28.5H34C37.3 28.5 40 25.8 40 22.5C40 19.4 37.6 16.8 34.6 16.5C33.5 12.7 30 10 25.9 10C20.9 10 16.9 14 16.9 19C16.9 19.3 16.9 19.6 17 19.9C14.2 20.4 12 22.8 12 25.7C12 27.3 12.4 28.5 13 28.5Z"
            className="fill-slate-200 stroke-slate-400 dark:fill-slate-600 dark:stroke-slate-400"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <g className="fill-sky-400 dark:fill-sky-300">
            <circle cx="17" cy="35" r="2" />
            <circle cx="24" cy="38.5" r="2" />
            <circle cx="31" cy="35" r="2" />
            <circle cx="20.5" cy="41.5" r="1.5" />
            <circle cx="27.5" cy="41.5" r="1.5" />
          </g>
        </g>
      )}

      {category === 'thunderstorm' && (
        <g className={animate ? 'weather-float-slow' : ''}>
          <path
            d="M13 28.5H34C37.3 28.5 40 25.8 40 22.5C40 19.4 37.6 16.8 34.6 16.5C33.5 12.7 30 10 25.9 10C20.9 10 16.9 14 16.9 19C16.9 19.3 16.9 19.6 17 19.9C14.2 20.4 12 22.8 12 25.7C12 27.3 12.4 28.5 13 28.5Z"
            className="fill-slate-300 stroke-slate-500 dark:fill-slate-700 dark:stroke-slate-400"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M25.5 29L21 36H25.5L23.5 42.5L30.5 34H25.5L27.5 29H25.5Z"
            fill="#F59E0B"
            stroke="#D97706"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
