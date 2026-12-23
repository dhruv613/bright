import React, { useEffect, useMemo, useRef } from 'react';
import ApexCharts, { type ApexOptions } from 'apexcharts';
import { Box } from '@mui/material';

interface AppChartProps {
  options: ApexOptions;
  series: ApexAxisChartSeries | ApexNonAxisChartSeries;
  type: 'line' | 'area' | 'bar' | 'donut' | 'pie';
  height: number | string;
}

export const AppChart: React.FC<AppChartProps> = ({ options, series, type, height }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Serialize chart config (excluding functions) so any filter/theme change cleanly rebuilds ApexCharts
  // and avoids ApexCharts 4 updateOptions() x-axis category collapse bugs.
  const configKey = useMemo(() => {
    try {
      return JSON.stringify({ type, height, series, xaxis: options.xaxis, colors: options.colors, tooltip: options.tooltip?.theme });
    } catch {
      return String(Math.random());
    }
  }, [type, height, series, options.xaxis, options.colors, options.tooltip?.theme]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.innerHTML = '';
    const merged: ApexOptions = {
      ...options,
      chart: {
        ...options.chart,
        type,
        height,
        fontFamily: "'Plus Jakarta Sans', Helvetica, Arial, sans-serif",
        background: 'transparent',
        animations: { enabled: true, speed: 300 },
        toolbar: { show: false, ...options.chart?.toolbar },
      },
      series,
    };

    const chart = new ApexCharts(el, merged);
    void chart.render();

    return () => {
      chart.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configKey]);

  return (
    <Box
      ref={containerRef}
      sx={{
        width: '100%',
        minHeight: typeof height === 'number' ? height : undefined,
      }}
    />
  );
};
