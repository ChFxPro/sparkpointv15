import { WNC_COUNTIES, WNC_VIEWBOX } from '../../data/wncCounties';

// Transylvania County inside the 18 counties of Western North Carolina. Still.
export function RegionMap({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${WNC_VIEWBOX.width} ${WNC_VIEWBOX.height}`}
      className={className}
      role="img"
      aria-label="Map of the 18 counties of Western North Carolina, with Transylvania County highlighted"
    >
      {WNC_COUNTIES.map((c) => {
        const home = c.name === 'Transylvania';
        return (
          <path
            key={c.fips}
            d={c.d}
            fill={home ? 'var(--home-pink)' : '#e9dfea'}
            stroke="#fff"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}
