import {
  Activity,
  Archive,
  BatteryCharging,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Edit,
  ExternalLink,
  Eye,
  Filter,
  Flame,
  Gauge,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Siren,
  Snowflake,
  Thermometer,
  Trash2,
  TrendingDown,
  Unlock,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table';
import { useQueryClient } from '@tanstack/react-query';
import type { EChartsCoreOption } from 'echarts';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { queryKeys } from '../app/query-keys';
import { RepositoryError } from '../repositories/interfaces';

import villaStrip from '../assets/images/dashboard-villas-strip.png';
import { AdminShell } from '../components/layout/admin-shell';
import { ActionsDropdown } from '../components/ui/actions-dropdown';
import { EChartsPanel } from '../components/charts/echarts-panel';
import { useHousingsPortfolioQuery } from '../hooks/use-platform-queries';
import type {
  HousingsPortfolioSnapshot,
  PortfolioFeaturedProperty,
  PortfolioImagePosition,
  PortfolioPropertyStatus,
  PortfolioRow,
  PortfolioTelemetry,
} from '../repositories/interfaces';
import { useOptionalApplicationPlatform } from '../hooks/use-application-platform';
import './dashboard-page.css';
import './housings-portfolio-page.css';

const telemetryIcons = {
  SOLAR_BATTERY: BatteryCharging,
  ENERGY_LOAD: Zap,
  HVAC: Snowflake,
  WATER_SYSTEM: Droplets,
  GATEWAY: Wifi,
} as const;

const statusLabels: Readonly<Record<PortfolioPropertyStatus, string>> = {
  LIVE: 'Live',
  IN_SETUP: 'In Setup',
  PENDING: 'Pending',
};

type KitchenPriority = 'NORMAL' | 'HIGH_TEMP' | 'WATER_ALERT' | 'GAS_DANGER';
type DoorStateValue = 'ONLINE' | 'OPEN' | 'CLOSED' | 'LOCKOUT_ALARM' | 'LOCKOUT_CLEARED' | 'UNKNOWN';

interface MaquetteLiveState {
  readonly door: {
    readonly clientId: string;
    readonly status: DoorStateValue;
    readonly lockoutAlarm: boolean;
    readonly pirMotion: boolean;
    readonly lastSource: string;
    readonly updatedAt: string;
  };
  readonly kitchen: {
    readonly clientId: string;
    readonly temperature: number;
    readonly humidity: number;
    readonly gasRaw: number;
    readonly gasAlert: boolean;
    readonly gasReady: boolean;
    readonly waterAlert: boolean;
    readonly waterRaw: number;
    readonly presence: boolean;
    readonly priority: KitchenPriority;
    readonly updatedAt: string;
  };
}

const DEFAULT_MAQUETTE_STATE: MaquetteLiveState = {
  door: {
    clientId: 'CSHOST-DOOR-01',
    status: 'CLOSED',
    lockoutAlarm: false,
    pirMotion: false,
    lastSource: 'KEYPAD / QR',
    updatedAt: 'Ready',
  },
  kitchen: {
    clientId: 'CSHOST-KITCHEN-02',
    temperature: 23.4,
    humidity: 51,
    gasRaw: 3850,
    gasAlert: false,
    gasReady: true,
    waterAlert: false,
    waterRaw: 4010,
    presence: true,
    priority: 'NORMAL',
    updatedAt: 'Ready',
  },
};

const PRIORITY_STYLES: Readonly<
  Record<KitchenPriority, { readonly label: string; readonly bg: string; readonly border: string; readonly color: string; readonly led: string }>
> = {
  GAS_DANGER: {
    label: 'GAS DANGER (Priority 1)',
    bg: '#FEF2F2',
    border: '#EF4444',
    color: '#B91C1C',
    led: 'Red LED Active',
  },
  WATER_ALERT: {
    label: 'WATER LEAK ALERT (Priority 2)',
    bg: '#FFF7ED',
    border: '#F97316',
    color: '#C2410C',
    led: 'Orange LED Active',
  },
  HIGH_TEMP: {
    label: 'HIGH TEMPERATURE >= 29°C (Priority 3)',
    bg: '#EFF6FF',
    border: '#3B82F6',
    color: '#1D4ED8',
    led: 'Blue LED Active',
  },
  NORMAL: {
    label: 'SYSTEM NORMAL (Priority 4)',
    bg: '#F0FDF4',
    border: '#22C55E',
    color: '#15803D',
    led: 'Green LED Active',
  },
};

function Esp32MaquetteLivePanel({
  propertyName,
  announce,
}: {
  readonly propertyName: string;
  readonly announce: (message: string) => void;
}) {
  const [mode, setMode] = useState<'MOCK' | 'LIVE'>('MOCK');
  const [bridgeUrl, setBridgeUrl] = useState('http://192.168.137.209:8090');
  const [bridgeConnected, setBridgeConnected] = useState(false);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [state, setState] = useState<MaquetteLiveState>(DEFAULT_MAQUETTE_STATE);
  const autoCloseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current !== null) {
        window.clearTimeout(autoCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (mode !== 'LIVE') {
      setBridgeConnected(false);
      return undefined;
    }

    let cancelled = false;
    const pollBridge = async () => {
      try {
        const response = await fetch(`${bridgeUrl.replace(/\/$/, '')}/api/maquette/state`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
          if (!cancelled) setBridgeConnected(false);
          return;
        }
        const payload = (await response.json()) as Partial<MaquetteLiveState>;
        if (!cancelled && payload.door && payload.kitchen) {
          setBridgeConnected(true);
          setState({
            door: { ...DEFAULT_MAQUETTE_STATE.door, ...payload.door },
            kitchen: { ...DEFAULT_MAQUETTE_STATE.kitchen, ...payload.kitchen },
          });
        }
      } catch {
        if (!cancelled) setBridgeConnected(false);
      }
    };

    void pollBridge();
    const intervalId = window.setInterval(() => {
      void pollBridge();
    }, 1500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [bridgeUrl, mode]);

  const handleRemoteUnlock = async () => {
    if (state.door.lockoutAlarm) {
      announce('Door is locked out (3 failed attempts). Clear alarm on keypad with 0000 first.');
      return;
    }
    setUnlockBusy(true);
    try {
      if (mode === 'LIVE') {
        const res = await fetch(`${bridgeUrl.replace(/\/$/, '')}/api/maquette/door/unlock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ command: 'REMOTE_OPEN', property: propertyName }),
        });
        if (!res.ok) {
          throw new Error(`Bridge returned HTTP ${res.status}`);
        }
        announce('REMOTE_OPEN sent to CSHOST-DOOR-01 (GPIO 2 Servo rotating to 90°).');
      } else {
        setState((prev) => ({
          ...prev,
          door: {
            ...prev.door,
            status: 'OPEN',
            lastSource: 'ADMIN REMOTE',
            updatedAt: new Date().toLocaleTimeString(),
          },
        }));
        announce('Mock CSHOST-DOOR-01 unlocked for 5 seconds (auto-closing to 0°).');
        if (autoCloseTimerRef.current !== null) {
          window.clearTimeout(autoCloseTimerRef.current);
        }
        autoCloseTimerRef.current = window.setTimeout(() => {
          setState((prev) => ({
            ...prev,
            door: {
              ...prev.door,
              status: 'CLOSED',
              updatedAt: new Date().toLocaleTimeString(),
            },
          }));
        }, 5000);
      }
    } catch (err: unknown) {
      announce(err instanceof Error ? `Bridge error: ${err.message}` : 'Unable to reach Pi Bridge.');
    } finally {
      setUnlockBusy(false);
    }
  };

  const simulateKitchenPreset = (preset: KitchenPriority) => {
    const now = new Date().toLocaleTimeString();
    setState((prev) => {
      if (preset === 'GAS_DANGER') {
        return {
          ...prev,
          kitchen: { ...prev.kitchen, gasRaw: 620, gasAlert: true, waterAlert: false, temperature: 24.1, priority: 'GAS_DANGER', updatedAt: now },
        };
      }
      if (preset === 'WATER_ALERT') {
        return {
          ...prev,
          kitchen: { ...prev.kitchen, gasRaw: 3890, gasAlert: false, waterAlert: true, waterRaw: 420, temperature: 23.8, priority: 'WATER_ALERT', updatedAt: now },
        };
      }
      if (preset === 'HIGH_TEMP') {
        return {
          ...prev,
          kitchen: { ...prev.kitchen, gasRaw: 3920, gasAlert: false, waterAlert: false, temperature: 31.6, priority: 'HIGH_TEMP', updatedAt: now },
        };
      }
      return {
        ...prev,
        kitchen: { ...DEFAULT_MAQUETTE_STATE.kitchen, updatedAt: now },
      };
    });
    announce(`Kitchen node preset switched to ${preset}.`);
  };

  const toggleMockLockout = () => {
    const now = new Date().toLocaleTimeString();
    setState((prev) => {
      const nextLockout = !prev.door.lockoutAlarm;
      return {
        ...prev,
        door: {
          ...prev.door,
          lockoutAlarm: nextLockout,
          status: nextLockout ? 'LOCKOUT_ALARM' : 'CLOSED',
          updatedAt: now,
        },
      };
    });
  };

  const priorityStyle = PRIORITY_STYLES[state.kitchen.priority];

  return (
    <section
      aria-label={`ESP32-S3 Live Maquette Control for ${propertyName}`}
      style={{
        background: '#ffffff',
        border: '1px solid #e6e8ec',
        borderRadius: 12,
        padding: 16,
        marginTop: 14,
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          borderBottom: '1px solid #f1f2f4',
          paddingBottom: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Radio size={18} color="#ea580c" />
          <div>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
              ESP32-S3 Maquette Hardware Control — {propertyName}
            </h3>
            <p style={{ margin: 0, fontSize: 11, color: '#64748b' }}>
              Real-time link to Entrance (CSHOST-DOOR-01) &amp; Kitchen Safety (CSHOST-KITCHEN-02)
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <div
            role="group"
            aria-label="Maquette connection mode"
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              borderRadius: 8,
              padding: 3,
              gap: 3,
            }}
          >
            <button
              type="button"
              onClick={() => setMode('MOCK')}
              style={{
                border: 'none',
                borderRadius: 6,
                padding: '5px 10px',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                background: mode === 'MOCK' ? '#0f172a' : 'transparent',
                color: mode === 'MOCK' ? '#ffffff' : '#475569',
              }}
            >
              Mock Simulation
            </button>
            <button
              type="button"
              onClick={() => setMode('LIVE')}
              style={{
                border: 'none',
                borderRadius: 6,
                padding: '5px 10px',
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                background: mode === 'LIVE' ? '#ea580c' : 'transparent',
                color: mode === 'LIVE' ? '#ffffff' : '#475569',
              }}
            >
              Live IRL Maquette
            </button>
          </div>

          {mode === 'LIVE' && (
            <>
              <input
                aria-label="Raspberry Pi Bridge URL"
                value={bridgeUrl}
                onChange={(e) => setBridgeUrl(e.target.value)}
                style={{
                  fontSize: 11,
                  padding: '5px 8px',
                  border: '1px solid #cbd5e1',
                  borderRadius: 6,
                  width: 190,
                  color: '#0f172a',
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '4px 8px',
                  borderRadius: 999,
                  background: bridgeConnected ? '#dcfce7' : '#fef3c7',
                  color: bridgeConnected ? '#15803d' : '#b45309',
                }}
              >
                {bridgeConnected ? 'Pi Bridge Online' : 'Waiting for Pi Bridge'}
              </span>
            </>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 14,
        }}
      >
        {/* ENTRANCE NODE: CSHOST-DOOR-01 */}
        <article
          style={{
            border: state.door.lockoutAlarm ? '1.5px solid #ef4444' : '1px solid #e2e8f0',
            background: state.door.lockoutAlarm ? '#fef2f2' : '#f8fafc',
            borderRadius: 10,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {state.door.status === 'OPEN' ? (
                <Unlock size={18} color="#16a34a" />
              ) : (
                <Lock size={18} color={state.door.lockoutAlarm ? '#dc2626' : '#0f172a'} />
              )}
              <div>
                <strong style={{ fontSize: 13, color: '#0f172a', display: 'block' }}>
                  Entrance Access Control
                </strong>
                <small style={{ fontSize: 11, color: '#64748b' }}>
                  {state.door.clientId} · Servo GPIO 2 · Keypad 4×4 · GM65 QR
                </small>
              </div>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 999,
                background: state.door.lockoutAlarm
                  ? '#fee2e2'
                  : state.door.status === 'OPEN'
                    ? '#dcfce7'
                    : '#e2e8f0',
                color: state.door.lockoutAlarm
                  ? '#b91c1c'
                  : state.door.status === 'OPEN'
                    ? '#15803d'
                    : '#334155',
              }}
            >
              {state.door.status}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px' }}>
              <small style={{ color: '#64748b', display: 'block', fontSize: 10 }}>PIR Motion (GPIO 1)</small>
              <strong style={{ color: state.door.pirMotion ? '#ea580c' : '#0f172a' }}>
                {state.door.pirMotion ? 'Motion Detected' : 'Area Clear'}
              </strong>
            </div>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '8px 10px' }}>
              <small style={{ color: '#64748b', display: 'block', fontSize: 10 }}>Security Alarm</small>
              <strong style={{ color: state.door.lockoutAlarm ? '#dc2626' : '#15803d' }}>
                {state.door.lockoutAlarm ? 'LOCKOUT (3/3 Fails)' : 'Armed & Secure'}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 'auto' }}>
            <button
              type="button"
              disabled={unlockBusy || state.door.lockoutAlarm}
              onClick={() => {
                void handleRemoteUnlock();
              }}
              style={{
                flex: 1,
                background: state.door.lockoutAlarm ? '#94a3b8' : '#ea580c',
                color: '#ffffff',
                border: 'none',
                borderRadius: 7,
                padding: '8px 12px',
                fontSize: 12,
                fontWeight: 700,
                cursor: state.door.lockoutAlarm ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Unlock size={14} />
              {unlockBusy ? 'Sending REMOTE_OPEN…' : 'Remote Unlock Door'}
            </button>
            {mode === 'MOCK' && (
              <button
                type="button"
                onClick={toggleMockLockout}
                style={{
                  background: '#ffffff',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  borderRadius: 7,
                  padding: '8px 10px',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {state.door.lockoutAlarm ? 'Clear Lockout' : 'Test Lockout'}
              </button>
            )}
          </div>
        </article>

        {/* KITCHEN NODE: CSHOST-KITCHEN-02 */}
        <article
          style={{
            border: `1.5px solid ${priorityStyle.border}`,
            background: priorityStyle.bg,
            borderRadius: 10,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={18} color={priorityStyle.color} />
              <div>
                <strong style={{ fontSize: 13, color: '#0f172a', display: 'block' }}>
                  Kitchen Environmental &amp; Safety
                </strong>
                <small style={{ fontSize: 11, color: '#64748b' }}>
                  {state.kitchen.clientId} · DHT22 · MQ-2 Gas · MH-RD Water · PIR
                </small>
              </div>
            </div>
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: '3px 8px',
                borderRadius: 999,
                background: '#ffffff',
                border: `1px solid ${priorityStyle.border}`,
                color: priorityStyle.color,
              }}
            >
              {priorityStyle.led}
            </span>
          </div>

          <div style={{ fontSize: 11, fontWeight: 700, color: priorityStyle.color }}>
            {priorityStyle.label}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, fontSize: 11 }}>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '7px 8px' }}>
              <small style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10 }}>
                <Flame size={11} color={state.kitchen.gasAlert ? '#dc2626' : '#64748b'} /> MQ-2 Gas
              </small>
              <strong style={{ color: state.kitchen.gasAlert ? '#dc2626' : '#0f172a' }}>
                {state.kitchen.gasRaw}/4095
              </strong>
            </div>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '7px 8px' }}>
              <small style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10 }}>
                <Droplets size={11} color={state.kitchen.waterAlert ? '#ea580c' : '#64748b'} /> Water
              </small>
              <strong style={{ color: state.kitchen.waterAlert ? '#c2410c' : '#15803d' }}>
                {state.kitchen.waterAlert ? 'LEAK!' : 'Dry OK'}
              </strong>
            </div>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '7px 8px' }}>
              <small style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10 }}>
                <Thermometer size={11} /> DHT22
              </small>
              <strong style={{ color: state.kitchen.temperature >= 29 ? '#1d4ed8' : '#0f172a' }}>
                {state.kitchen.temperature.toFixed(1)}°C / {Math.round(state.kitchen.humidity)}%
              </strong>
            </div>
            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, padding: '7px 8px' }}>
              <small style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: 3, fontSize: 10 }}>
                <Activity size={11} /> PIR
              </small>
              <strong style={{ color: '#0f172a' }}>{state.kitchen.presence ? 'Occupied' : 'Empty'}</strong>
            </div>
          </div>

          {mode === 'MOCK' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' }}>
              <button
                type="button"
                onClick={() => simulateKitchenPreset('GAS_DANGER')}
                style={{ fontSize: 10, fontWeight: 700, padding: '4px 8px', borderRadius: 6, border: '1px solid #fca5a5', background: '#ffffff', color: '#b91c1c', cursor: 'pointer' }}
              >
                Sim Gas (&le;1500)
              </button>
              <button
                type="button"
                onClick={() => simulateKitchenPreset('WATER_ALERT')}
                style={{ fontSize: 10, fontWeight: 700, padding: '4px 8px', borderRadius: 6, border: '1px solid #fdba74', background: '#ffffff', color: '#c2410c', cursor: 'pointer' }}
              >
                Sim Water Leak
              </button>
              <button
                type="button"
                onClick={() => simulateKitchenPreset('HIGH_TEMP')}
                style={{ fontSize: 10, fontWeight: 700, padding: '4px 8px', borderRadius: 6, border: '1px solid #93c5fd', background: '#ffffff', color: '#1d4ed8', cursor: 'pointer' }}
              >
                Sim &ge;29°C
              </button>
              <button
                type="button"
                onClick={() => simulateKitchenPreset('NORMAL')}
                style={{ fontSize: 10, fontWeight: 700, padding: '4px 8px', borderRadius: 6, border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', cursor: 'pointer' }}
              >
                Reset Normal
              </button>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}

function VillaCrop({ position, className = '' }: { readonly position: PortfolioImagePosition; readonly className?: string }) {
  return <span aria-hidden="true" className={`portfolio-villa-crop ${className}`} style={{ backgroundImage: `url(${villaStrip})`, backgroundPosition: `${position * 25}% center` }} />;
}

function PortfolioSkeleton() {
  return (
    <AdminShell
      title="Villas & Portfolio"
      subtitle="Manage luxury properties, room configurations, and live operational telemetry."
      searchPlaceholder="Search villas, clients, or locations…"
      activeItem="Villas"
    >
      <div className="dashboard-state" aria-label="Loading villas portfolio"><RefreshCw className="dashboard-state__spinner" size={24} /><h1>Preparing villas portfolio</h1><p>Loading property intelligence and live telemetry…</p><div className="dashboard-skeleton-grid" aria-hidden="true">{Array.from({ length: 8 }, (_, index) => <span key={index} />)}</div></div>
    </AdminShell>
  );
}

function PortfolioError({ message, retry }: { readonly message: string; readonly retry: () => void }) {
  return (
    <AdminShell
      title="Villas & Portfolio"
      subtitle="Manage luxury properties, room configurations, and live operational telemetry."
      searchPlaceholder="Search villas, clients, or locations…"
      activeItem="Villas"
    >
      <div className="dashboard-state dashboard-state--error" role="alert"><Siren size={28} /><h1>Villas portfolio is unavailable</h1><p>{message}</p><button type="button" onClick={retry}><RefreshCw size={15} /> Retry portfolio</button></div>
    </AdminShell>
  );
}

function PortfolioEmpty({ retry }: { readonly retry: () => void }) {
  return (
    <AdminShell
      title="Villas & Portfolio"
      subtitle="Manage luxury properties, room configurations, and live operational telemetry."
      searchPlaceholder="Search villas, clients, or locations…"
      activeItem="Villas"
    >
      <div className="dashboard-state"><Building2 size={28} /><h1>No villas in the portfolio</h1><p>Managed properties will appear here when onboarding begins.</p><button type="button" onClick={retry}><RefreshCw size={15} /> Check again</button></div>
    </AdminShell>
  );
}

function EnergyUsageChart({ property }: { readonly property: PortfolioFeaturedProperty }) {
  const energyUsage = property.energyUsage;
  const option: EChartsCoreOption = {
    animationDuration: 420,
    color: ['#ff6a00', '#dadddf'],
    grid: { top: 15, right: 8, bottom: 21, left: 29 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (value: unknown) => `${String(value)} kWh` },
    xAxis: { type: 'category', data: energyUsage.categories, axisTick: { show: false }, axisLine: { lineStyle: { color: '#eceef0' } }, axisLabel: { fontSize: 8, color: '#6f7580' } },
    yAxis: { type: 'value', splitNumber: 3, axisLabel: { fontSize: 8, color: '#7f858e' }, splitLine: { show: false } },
    series: [
      { name: 'This Week', type: 'bar', data: energyUsage.current, barWidth: 7, itemStyle: { borderRadius: [4, 4, 0, 0] } },
      { name: 'Last Week', type: 'bar', data: energyUsage.previous, barWidth: 7, itemStyle: { borderRadius: [4, 4, 0, 0] } },
    ],
  };
  const summary = energyUsage.categories.map((day, index) => `${day}: This Week ${energyUsage.current[index]} kWh, Last Week ${energyUsage.previous[index]} kWh`).join('; ');
  return <EChartsPanel className="portfolio-chart" option={option} ariaLabel={`${property.name} energy usage. ${summary}`} />;
}

function TemperatureChart({ property }: { readonly property: PortfolioFeaturedProperty }) {
  const temperature = property.indoorTemperature;
  const option: EChartsCoreOption = {
    animationDuration: 420,
    color: ['#ff6a00', '#c8ccd1'],
    grid: { top: 15, right: 8, bottom: 21, left: 29 },
    tooltip: { trigger: 'axis', valueFormatter: (value: unknown) => `${String(value)}°C` },
    xAxis: { type: 'category', boundaryGap: false, data: temperature.categories, axisTick: { show: false }, axisLine: { lineStyle: { color: '#eceef0' } }, axisLabel: { fontSize: 8, color: '#6f7580' } },
    yAxis: { type: 'value', min: 16, max: 32, interval: 4, axisLabel: { fontSize: 8, color: '#7f858e', formatter: '{value}°' }, splitLine: { lineStyle: { color: '#f1f2f4' } } },
    series: [
      { name: 'Living Room', type: 'line', smooth: 0.38, symbol: 'none', data: temperature.livingRoom, lineStyle: { width: 1.8 } },
      { name: 'Bedrooms', type: 'line', smooth: 0.38, symbol: 'none', data: temperature.bedrooms, lineStyle: { width: 1.4 } },
    ],
  };
  const summary = temperature.categories.map((day, index) => `${day}: Living Room ${temperature.livingRoom[index]}°C, Bedrooms ${temperature.bedrooms[index]}°C`).join('; ');
  return <EChartsPanel className="portfolio-chart" option={option} ariaLabel={`${property.name} indoor temperature. ${summary}`} />;
}

function TelemetryCard({ item }: { readonly item: PortfolioTelemetry }) {
  const Icon = telemetryIcons[item.id];
  return <article className={`telemetry-card telemetry-card--${item.health.toLowerCase()}`}><span className="telemetry-card__icon"><Icon size={22} strokeWidth={1.8} /></span><div><h3>{item.label}</h3><strong>{item.value} {item.detail && <small>{item.detail}</small>}</strong><p>{item.stateLabel}</p></div></article>;
}

const portfolioTableFeatures = tableFeatures({});
const columnHelper = createColumnHelper<typeof portfolioTableFeatures, PortfolioRow>();

function PortfolioTable({
  rows,
  onOpen,
  onEdit,
  onManageRooms,
  onContinueSetup,
  onArchive,
  onDelete,
}: {
  readonly rows: readonly PortfolioRow[];
  readonly onOpen: (id: string) => void;
  readonly onEdit: (row: PortfolioRow) => void;
  readonly onManageRooms: (id: string) => void;
  readonly onContinueSetup: (id: string) => void;
  readonly onArchive: (row: PortfolioRow) => void;
  readonly onDelete: (row: PortfolioRow) => void;
}) {
  const columns = useMemo(() => columnHelper.columns([
    columnHelper.accessor('name', { header: 'Villa / Housing', cell: ({ row }) => <span className="portfolio-villa-cell"><VillaCrop position={row.original.imagePosition} /><span><strong>{row.original.name}</strong><small>{row.original.city}</small></span></span> }),
    columnHelper.accessor('city', { header: 'Location' }),
    columnHelper.accessor('owner', { header: 'Owner', cell: ({ row }) => <span className="portfolio-owner-cell">{row.original.owner}{row.original.ownerTier && <small>VIP</small>}</span> }),
    columnHelper.accessor('status', { header: 'Status', cell: ({ getValue }) => <span className={`portfolio-status portfolio-status--${getValue().toLowerCase()}`}>{statusLabels[getValue()]}</span> }),
    columnHelper.accessor('onlineDevices', { header: 'Devices', cell: ({ row }) => `${row.original.onlineDevices} / ${row.original.totalDevices}` }),
    columnHelper.accessor('energyTodayKwh', { header: 'Energy (Today)', cell: ({ row }) => row.original.energyTodayKwh === undefined ? '—' : <span>{row.original.energyTodayKwh.toFixed(1)} kWh <small className="portfolio-trend"><TrendingDown size={8} /> {Math.abs(row.original.energyTrendPercent ?? 0)}%</small></span> }),
    columnHelper.accessor('health', { header: 'System Health', cell: ({ getValue }) => <span className={`portfolio-health portfolio-health--${getValue().toLowerCase()}`}><i />{getValue() === 'HEALTHY' ? 'Healthy' : getValue() === 'SETUP' ? 'Setup' : 'Attention'}</span> }),
    columnHelper.accessor('alerts', { header: 'Alerts', cell: ({ getValue }) => getValue() ? <span className="portfolio-alert-count">{getValue()}</span> : '0' }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => {
        const isSetup = row.original.status === 'IN_SETUP';
        return (
          <ActionsDropdown
            ariaLabel={`Actions menu for ${row.original.name}`}
            items={[
              ...(isSetup
                ? [
                    {
                      label: 'Continue Setup',
                      icon: ExternalLink,
                      onClick: () => onContinueSetup(row.original.id),
                    },
                  ]
                : []),
              {
                label: 'View property',
                icon: Eye,
                onClick: () => onOpen(row.original.id),
              },
              {
                label: 'Edit property',
                icon: Edit,
                onClick: () => onEdit(row.original),
              },
              {
                label: 'Manage rooms',
                icon: Settings,
                onClick: () => onManageRooms(row.original.id),
              },
              {
                label: 'Archive property',
                icon: Archive,
                onClick: () => onArchive(row.original),
              },
              {
                label: 'Delete property',
                icon: Trash2,
                danger: true,
                onClick: () => onDelete(row.original),
              },
            ]}
          />
        );
      },
    }),
  ]), [onArchive, onContinueSetup, onDelete, onEdit, onManageRooms, onOpen]);
  const table = useTable({ features: portfolioTableFeatures, data: rows, columns });
  return <div className="portfolio-table-scroll" role="region" aria-label="Portfolio properties table" tabIndex={0}><table className="portfolio-table"><thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>{group.headers.map((header) => <th key={header.id}>{header.isPlaceholder ? null : <table.FlexRender header={header} />}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map((row) => <tr key={row.id}>{row.getAllCells().map((cell) => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}</tr>)}</tbody></table>{rows.length === 0 && <div className="portfolio-table-empty"><Search size={20} /><strong>No matching villas</strong><span>Adjust the portfolio status or filters.</span></div>}</div>;
}

function OperationalRail({ property, contextOpen, closeContext, contextPanelRef, contextCloseRef, onKeyDown, announce }: { readonly property: PortfolioFeaturedProperty; readonly contextOpen: boolean; readonly closeContext: () => void; readonly contextPanelRef: React.RefObject<HTMLElement | null>; readonly contextCloseRef: React.RefObject<HTMLButtonElement | null>; readonly onKeyDown: (event: KeyboardEvent<HTMLElement>) => void; readonly announce: (message: string) => void }) {
  return <aside ref={contextPanelRef} id="portfolio-operational-context" className={`portfolio-context ${contextOpen ? 'portfolio-context--open' : ''}`} aria-label="Property operational context" role={contextOpen ? 'dialog' : 'complementary'} aria-modal={contextOpen ? 'true' : undefined} onKeyDown={onKeyDown}>
    <button ref={contextCloseRef} type="button" className="portfolio-context-close" aria-label="Close property operational context" onClick={closeContext}><X size={17} /></button>
    <section className="portfolio-rail-card contract-card"><div className="portfolio-rail-heading"><h2>Contract Status</h2><span>{property.contract.state === 'ACTIVE' ? 'Active' : 'Review'}</span></div><dl><div><dt>Contract Type</dt><dd>{property.contract.type}</dd></div><div><dt>Start Date</dt><dd>{property.contract.startDate}</dd></div><div><dt>End Date</dt><dd>{property.contract.endDate}</dd></div><div><dt>Time Remaining</dt><dd>{property.contract.timeRemaining}</dd></div></dl><button type="button" onClick={() => announce(`${property.name} ${property.contract.type} contract is ${property.contract.state.toLowerCase()}.`)}>View Contract <ExternalLink size={11} /></button></section>
    <section className="portfolio-rail-card"><div className="portfolio-rail-heading"><h2>Upcoming Maintenance</h2><button type="button" onClick={() => announce(`All ${property.maintenance.length} maintenance visits for ${property.name} are shown.`)}>View all</button></div><ul className="maintenance-list">{property.maintenance.map((item) => <li key={item.id}><CalendarDays size={15} /><span><small>{item.date}</small><strong>{item.title}</strong></span><b>{item.status === 'SCHEDULED' ? 'Scheduled' : 'Pending'}</b></li>)}</ul></section>
    <section className="portfolio-rail-card recent-card"><div className="portfolio-rail-heading"><h2>Recent Events</h2><button type="button" onClick={() => announce(`All recent events for ${property.name} are currently displayed.`)}>View all</button></div><ul className="event-list">{property.events.map((item) => <li key={item.id} className={`event-list--${item.accent.toLowerCase()}`}><i /><span><small>{item.time}</small><strong>{item.message}</strong><em>{property.name}</em></span></li>)}</ul></section>
  </aside>;
}

function EditPropertyModal({
  row,
  onClose,
  onSave,
}: {
  readonly row: PortfolioRow;
  readonly onClose: () => void;
  readonly onSave: (id: string, name: string, city: string) => Promise<void>;
}) {
  const [name, setName] = useState(row.name);
  const [city, setCity] = useState(row.city);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSave(row.id, name, city);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: 440, maxWidth: '90vw', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 16px 0', color: '#17191D' }}>Edit Property</h2>
        <form onSubmit={(e) => { void handleSubmit(e); }}>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#717784', marginBottom: 4 }}>Property Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            style={{ width: '100%', padding: '8px 12px', border: '1px solid #E6E8EC', borderRadius: 6, fontSize: 13, marginBottom: 12 }}
          />
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#717784', marginBottom: 4 }}>City / Location</label>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            style={{ width: '100%', padding: '8px 12px', border: '1px solid #E6E8EC', borderRadius: 6, fontSize: 13, marginBottom: 20 }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={onClose} disabled={isSubmitting} style={{ padding: '8px 16px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
            <button type="submit" disabled={isSubmitting} style={{ padding: '8px 16px', background: '#FF5A0A', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>{isSubmitting ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ArchivePropertyModal({
  row,
  onClose,
  onConfirm,
}: {
  readonly row: PortfolioRow;
  readonly onClose: () => void;
  readonly onConfirm: (id: string) => Promise<void>;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm(row.id);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: 440, maxWidth: '90vw', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 12px 0', color: '#17191D' }}>Archive &ldquo;{row.name}&rdquo;?</h2>
        <p style={{ fontSize: 13, color: '#717784', margin: '0 0 20px 0', lineHeight: 1.5 }}>
          The property will remain stored in the database but will be removed from active management views according to lifecycle rules.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} disabled={isSubmitting} style={{ padding: '8px 16px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button type="button" onClick={() => { void handleConfirm(); }} disabled={isSubmitting} style={{ padding: '8px 16px', background: '#F59E0B', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>{isSubmitting ? 'Archiving…' : 'Archive Property'}</button>
        </div>
      </div>
    </div>
  );
}

function DeletePropertyModal({
  row,
  onClose,
  onConfirm,
}: {
  readonly row: PortfolioRow;
  readonly onClose: () => void;
  readonly onConfirm: (id: string) => Promise<string | void>;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const err = await onConfirm(row.id);
      if (err) {
        setErrorMsg(err);
      } else {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ background: '#fff', borderRadius: 12, padding: 24, width: 440, maxWidth: '90vw', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
        <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 12px 0', color: '#EF4444' }}>Delete &ldquo;{row.name}&rdquo;?</h2>
        <p style={{ fontSize: 13, color: '#717784', margin: '0 0 16px 0', lineHeight: 1.5 }}>
          This action permanently removes the property if permitted by backend domain policy. Properties with registered hardware controllers or devices cannot be deleted.
        </p>
        {errorMsg && (
          <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#B91C1C', padding: '10px 12px', borderRadius: 6, fontSize: 12, marginBottom: 16 }}>
            {errorMsg}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" onClick={onClose} disabled={isSubmitting} style={{ padding: '8px 16px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>Cancel</button>
          <button type="button" onClick={() => { void handleConfirm(); }} disabled={isSubmitting} style={{ padding: '8px 16px', background: '#EF4444', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 600, cursor: 'pointer' }}>{isSubmitting ? 'Deleting…' : 'Delete Property'}</button>
        </div>
      </div>
    </div>
  );
}

function HousingsPortfolioContent({ snapshot }: { readonly snapshot: HousingsPortfolioSnapshot }) {
  const initialProperty = snapshot.featuredProperties.find((item) => item.id === 'oceanic') ?? snapshot.featuredProperties[0];
  const [selectedId, setSelectedId] = useState(initialProperty?.id ?? '');
  const defaultStatus: PortfolioPropertyStatus = snapshot.statusCounts.LIVE > 0 ? 'LIVE' : snapshot.statusCounts.IN_SETUP > 0 ? 'IN_SETUP' : 'LIVE';
  const [activeStatus, setActiveStatus] = useState<PortfolioPropertyStatus>(defaultStatus);
  const [location, setLocation] = useState('ALL');
  const [owner, setOwner] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PortfolioPropertyStatus>('ALL');
  const [search, setSearch] = useState('');
  const [alertsOnly, setAlertsOnly] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [editPropertyTarget, setEditPropertyTarget] = useState<PortfolioRow | null>(null);
  const [archivePropertyTarget, setArchivePropertyTarget] = useState<PortfolioRow | null>(null);
  const [deletePropertyTarget, setDeletePropertyTarget] = useState<PortfolioRow | null>(null);

  const contextToggleRef = useRef<HTMLButtonElement>(null);
  const contextCloseRef = useRef<HTMLButtonElement>(null);
  const contextPanelRef = useRef<HTMLElement>(null);
  const featuredRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const filterToggleRef = useRef<HTMLButtonElement>(null);
  const filterCloseRef = useRef<HTMLButtonElement>(null);
  const filterPanelRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  let queryClient: ReturnType<typeof useQueryClient> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    queryClient = useQueryClient();
  } catch {
    queryClient = null;
  }
  const platform = useOptionalApplicationPlatform();
  const services = platform?.services;
  const property = snapshot.featuredProperties.find((item) => item.id === selectedId) ?? initialProperty;

  const announce = useCallback((message: string) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(''), 3200);
  }, []);

  const handleEditSave = useCallback(async (id: string, name: string, city: string) => {
    if (services) {
      await services.housingsPortfolio.updateProperty(id, { name, city });
    }
    if (queryClient) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.housingsPortfolio() });
      await queryClient.invalidateQueries({ queryKey: ['housings'] });
    }
    announce(`Property "${name}" updated successfully.`);
  }, [announce, queryClient, services]);

  const handleArchiveConfirm = useCallback(async (id: string) => {
    if (services) {
      await services.housingsPortfolio.archiveProperty(id);
    }
    if (queryClient) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.housingsPortfolio() });
      await queryClient.invalidateQueries({ queryKey: ['housings'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['housings', id, 'details'] });
      await queryClient.invalidateQueries({ queryKey: ['housings', id, 'onboarding'] });
      await queryClient.invalidateQueries({ queryKey: ['rooms', id] });
      await queryClient.invalidateQueries({ queryKey: ['room-configurator', id] });
    }
    announce('Property archived successfully.');
  }, [announce, queryClient, services]);

  const handleDeleteConfirm = useCallback(async (id: string): Promise<string | void> => {
    if (services) {
      try {
        await services.housingsPortfolio.deleteProperty(id);
      } catch (err: unknown) {
        if (err instanceof RepositoryError && err.domainCode === 'PROPERTY_HAS_DEPENDENCIES') {
          return `${err.message} Archive is recommended for commissioned properties.`;
        }
        return err instanceof Error ? err.message : 'Cannot delete property with active dependencies.';
      }
    }
    if (queryClient) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.housingsPortfolio() });
      await queryClient.invalidateQueries({ queryKey: ['housings'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['housings', id, 'details'] });
      await queryClient.invalidateQueries({ queryKey: ['housings', id, 'onboarding'] });
      await queryClient.invalidateQueries({ queryKey: ['rooms', id] });
      await queryClient.invalidateQueries({ queryKey: ['room-configurator', id] });
    }
    announce('Property deleted successfully.');
  }, [announce, queryClient, services]);

  const handleContinueSetup = useCallback(async (houseId: string) => {
    if (!services) {
      void navigate(`/admin/housings/${houseId}/onboarding/property`);
      return;
    }
    try {
      const readiness = await services.onboarding.getActivationReadiness(houseId);
      if (!readiness.rooms?.count || readiness.rooms.count === 0) {
        void navigate(`/admin/housings/${houseId}/onboarding/property`);
        return;
      }
      if (!readiness.controllers?.count || readiness.controllers.count === 0) {
        void navigate(`/admin/housings/${houseId}/onboarding/controllers`);
        return;
      }
      if (!readiness.devices?.count || readiness.devices.count === 0) {
        void navigate(`/admin/housings/${houseId}/onboarding/devices`);
        return;
      }
      if (!readiness.bindings?.ready && (readiness.bindings?.configuredCount ?? 0) < (readiness.devices?.count ?? 0)) {
        void navigate(`/admin/housings/${houseId}/onboarding/bindings`);
        return;
      }
      void navigate(`/admin/housings/${houseId}/onboarding/activation`);
    } catch {
      void navigate(`/admin/housings/${houseId}/onboarding/property`);
    }
  }, [navigate, services]);

  const closeContext = useCallback(() => {
    setContextOpen(false);
    window.setTimeout(() => contextToggleRef.current?.focus(), 0);
  }, []);

  const closeFilters = useCallback(() => {
    setFilterOpen(false);
    window.setTimeout(() => filterToggleRef.current?.focus(), 0);
  }, []);

  useEffect(() => {
    if (!contextOpen) return undefined;
    contextCloseRef.current?.focus();
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); closeContext(); } };
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [closeContext, contextOpen]);

  useEffect(() => {
    if (!filterOpen) return undefined;
    filterCloseRef.current?.focus();
    const escape = (event: globalThis.KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); closeFilters(); } };
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [closeFilters, filterOpen]);

  const trapContextFocus = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const panel = contextPanelRef.current;
    if (!panel) return;
    const focusable = Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  };

  const trapFocus = (event: KeyboardEvent<HTMLElement>, panel: HTMLElement | null) => {
    if (event.key !== 'Tab' || !panel) return;
    const focusable = Array.from(panel.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'));
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  };

  const changeSelection = (index: number) => {
    const nextIndex = (index + snapshot.featuredProperties.length) % snapshot.featuredProperties.length;
    const next = snapshot.featuredProperties[nextIndex];
    if (!next) return;
    setSelectedId(next.id);
    window.setTimeout(() => featuredRefs.current[nextIndex]?.focus(), 0);
  };

  const filteredRows = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return snapshot.portfolioRows.filter((row) => row.status === activeStatus && (location === 'ALL' || row.city === location) && (owner === 'ALL' || row.owner === owner) && (statusFilter === 'ALL' || row.status === statusFilter) && (!alertsOnly || row.alerts > 0) && (!normalized || `${row.name} ${row.city} ${row.owner}`.toLocaleLowerCase().includes(normalized)));
  }, [activeStatus, alertsOnly, location, owner, search, snapshot.portfolioRows, statusFilter]);
  const activeFilterCount = Number(location !== 'ALL') + Number(owner !== 'ALL') + Number(statusFilter !== 'ALL') + Number(alertsOnly);

  if (!property) return <PortfolioEmpty retry={() => window.location.reload()} />;

  return (
    <AdminShell
      title="Villas & Portfolio"
      subtitle="Manage luxury properties, room configurations, and live operational telemetry."
      searchPlaceholder="Search villas, clients, or locations…"
      activeItem="Villas"
      mainClassName="p-0"
    >
      <div className="executive-dashboard housings-portfolio">

    <main className="portfolio-main">
      <section className="featured-section" aria-labelledby="featured-heading"><h2 id="featured-heading">Featured Villas</h2><div className="featured-carousel"><button type="button" className="carousel-arrow carousel-arrow--left" aria-label="Select previous featured villa" onClick={() => changeSelection(snapshot.featuredProperties.findIndex((item) => item.id === property.id) - 1)}><ChevronLeft size={18} /></button><div className="featured-list" role="listbox" aria-label="Featured villas">{snapshot.featuredProperties.map((item, index) => <button ref={(node) => { featuredRefs.current[index] = node; }} key={item.id} type="button" role="option" aria-selected={item.id === property.id} className={`featured-villa ${item.id === property.id ? 'featured-villa--selected' : ''}`} onClick={() => setSelectedId(item.id)} onKeyDown={(event) => { if (event.key === 'ArrowRight') { event.preventDefault(); changeSelection(index + 1); } else if (event.key === 'ArrowLeft') { event.preventDefault(); changeSelection(index - 1); } }}><VillaCrop position={item.imagePosition} /><span><strong>{item.name}</strong><small>{item.city}</small><em className={`featured-status featured-status--${item.status.toLowerCase()}`}><i />{statusLabels[item.status]}</em></span></button>)}</div><button type="button" className="carousel-arrow carousel-arrow--right" aria-label="Select next featured villa" onClick={() => changeSelection(snapshot.featuredProperties.findIndex((item) => item.id === property.id) + 1)}><ChevronRight size={18} /></button></div></section>

      <section className="property-intelligence" aria-label={`Live property intelligence for ${property.name}`}>
        <div className="selected-property-summary">
          <div className="selected-property-title">
            <VillaCrop position={property.imagePosition} />
            <span>
              <div>
                <h2>{property.name}</h2>
                <b className={`portfolio-status portfolio-status--${property.status.toLowerCase()}`}>{statusLabels[property.status]}</b>
              </div>
              <p>{property.city}, {property.country}</p>
              <p>{property.viewSummary}</p>
              <small>Owner</small>
              <p>{property.owner} {property.ownerTier && <em>VIP</em>}</p>
              {property.status === 'IN_SETUP' && (
                <button
                  type="button"
                  onClick={() => { void handleContinueSetup(property.id); }}
                  style={{
                    background: '#FF5A0A',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 6,
                    padding: '6px 12px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    marginTop: 6,
                    boxShadow: '0 2px 6px rgba(255,90,10,0.25)',
                  }}
                >
                  Continue Setup <ChevronRight size={13} />
                </button>
              )}
            </span>
          </div>
          <dl>
            <div><dt>Property ID</dt><dd>{property.propertyCode}</dd></div>
            <div><dt>Managed Since</dt><dd>{property.managedSince}</dd></div>
            <div><dt>Devices</dt><dd>{property.onlineDevices} Online</dd></div>
            <div><dt>System Health</dt><dd className={`portfolio-health portfolio-health--${property.systemHealth.toLowerCase()}`}><i />{property.systemHealth === 'HEALTHY' ? 'Healthy' : 'Setup'}</dd></div>
          </dl>
        </div>
        <div className="property-console">
          <div className="telemetry-grid">{property.telemetry.map((item) => <TelemetryCard item={item} key={item.id} />)}</div>
          <div className="property-charts">
            <article><div className="portfolio-chart-title"><h3>Energy Usage <small>(kWh)</small></h3><span><i className="legend-current" /> This Week <i className="legend-previous" /> Last Week</span></div><EnergyUsageChart property={property} /></article>
            <article><div className="portfolio-chart-title"><h3>Indoor Temperature <small>(°C)</small></h3><span><i className="legend-current" /> Living Room <i className="legend-previous" /> Bedrooms</span></div><TemperatureChart property={property} /></article>
          </div>
        </div>
      </section>

      <Esp32MaquetteLivePanel propertyName={property.name} announce={announce} />

      <section className="portfolio-register" aria-label="Portfolio register"><div className="portfolio-toolbar"><div className="portfolio-tabs" role="tablist" aria-label="Portfolio status">{(['LIVE', 'IN_SETUP', 'PENDING'] as const).map((status) => <button key={status} type="button" role="tab" aria-selected={activeStatus === status} onClick={() => setActiveStatus(status)}>{statusLabels[status]} ({snapshot.statusCounts[status]})</button>)}</div><div className="portfolio-filters"><label><span className="sr-only">Filter by location</span><select value={location} onChange={(event) => setLocation(event.target.value)}><option value="ALL">All Locations</option>{snapshot.filters.locations.map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="sr-only">Filter by owner</span><select value={owner} onChange={(event) => setOwner(event.target.value)}><option value="ALL">All Owners</option>{snapshot.filters.owners.map((item) => <option key={item}>{item}</option>)}</select></label><label><span className="sr-only">Filter by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'ALL' | PortfolioPropertyStatus)}><option value="ALL">All Status</option><option value="LIVE">Live</option><option value="IN_SETUP">In Setup</option><option value="PENDING">Pending</option></select></label><button type="button" className={alertsOnly ? 'filter-active' : ''} aria-pressed={alertsOnly} onClick={() => setAlertsOnly((current) => !current)}><Gauge size={11} /> More Filters</button><label className="portfolio-search"><Search size={12} /><span className="sr-only">Search villas</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search villas…" />{search && <button type="button" aria-label="Clear villa search" onClick={() => setSearch('')}><X size={10} /></button>}</label><button ref={filterToggleRef} className="portfolio-mobile-filter-trigger" type="button" aria-label={`Open portfolio filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`} aria-controls="portfolio-mobile-filters" aria-expanded={filterOpen} onClick={() => setFilterOpen(true)}><Filter size={13} /> Filters {activeFilterCount > 0 && <b>{activeFilterCount}</b>}</button><button className="onboard-button" type="button" onClick={() => void navigate('/admin/housings/new')}><Plus size={16} /> Onboard Property</button></div></div><PortfolioTable
  rows={filteredRows}
  onOpen={(id) => void navigate(`/admin/housings/${id}`)}
  onEdit={(row) => setEditPropertyTarget(row)}
  onManageRooms={(id) => void navigate(`/admin/housings/${id}/rooms`)}
  onContinueSetup={(id) => { void handleContinueSetup(id); }}
  onArchive={(row) => setArchivePropertyTarget(row)}
  onDelete={(row) => setDeletePropertyTarget(row)}
/></section>
    </main>

    {contextOpen && <button type="button" className="dashboard-context-scrim" aria-label="Dismiss property operational context" onClick={closeContext} />}
    <OperationalRail property={property} contextOpen={contextOpen} closeContext={closeContext} contextPanelRef={contextPanelRef} contextCloseRef={contextCloseRef} onKeyDown={trapContextFocus} announce={announce} />
    {filterOpen && <button type="button" className="portfolio-filter-scrim" aria-label="Dismiss portfolio filters" onClick={closeFilters} />}
    <aside ref={filterPanelRef} id="portfolio-mobile-filters" className={`portfolio-filter-sheet ${filterOpen ? 'portfolio-filter-sheet--open' : ''}`} role={filterOpen ? 'dialog' : undefined} aria-modal={filterOpen ? 'true' : undefined} aria-label="Portfolio filters" onKeyDown={(event) => trapFocus(event, filterPanelRef.current)}><div className="portfolio-filter-sheet__heading"><h2>Portfolio Filters</h2><button ref={filterCloseRef} type="button" aria-label="Close portfolio filters" onClick={closeFilters}><X size={17} /></button></div><label>Location<select aria-label="Mobile filter by location" value={location} onChange={(event) => setLocation(event.target.value)}><option value="ALL">All Locations</option>{snapshot.filters.locations.map((item) => <option key={item}>{item}</option>)}</select></label><label>Owner<select aria-label="Mobile filter by owner" value={owner} onChange={(event) => setOwner(event.target.value)}><option value="ALL">All Owners</option>{snapshot.filters.owners.map((item) => <option key={item}>{item}</option>)}</select></label><label>Status<select aria-label="Mobile filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'ALL' | PortfolioPropertyStatus)}><option value="ALL">All Status</option><option value="LIVE">Live</option><option value="IN_SETUP">In Setup</option><option value="PENDING">Pending</option></select></label><label className="portfolio-filter-check"><input type="checkbox" checked={alertsOnly} onChange={(event) => setAlertsOnly(event.target.checked)} /> Show properties with alerts only</label><div className="portfolio-filter-sheet__actions"><button type="button" onClick={() => { setLocation('ALL'); setOwner('ALL'); setStatusFilter('ALL'); setAlertsOnly(false); }}>Clear Filters</button><button type="button" onClick={closeFilters}>Apply Filters</button></div></aside>
    {editPropertyTarget && (
      <EditPropertyModal
        row={editPropertyTarget}
        onClose={() => setEditPropertyTarget(null)}
        onSave={handleEditSave}
      />
    )}
    {archivePropertyTarget && (
      <ArchivePropertyModal
        row={archivePropertyTarget}
        onClose={() => setArchivePropertyTarget(null)}
        onConfirm={handleArchiveConfirm}
      />
    )}
    {deletePropertyTarget && (
      <DeletePropertyModal
        row={deletePropertyTarget}
        onClose={() => setDeletePropertyTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    )}
    <div className={`dashboard-toast ${statusMessage ? 'dashboard-toast--visible' : ''}`} role="status" aria-live="polite">{statusMessage}</div>
  </div>
  </AdminShell>
  );
}

export function HousingsPortfolioPage() {
  const query = useHousingsPortfolioQuery();
  if (query.isPending) return <PortfolioSkeleton />;
  if (query.isError) return <PortfolioError message={query.error instanceof Error ? query.error.message : 'Unable to load portfolio data.'} retry={() => void query.refetch()} />;
  if (!query.data || query.data.featuredProperties.length === 0) return <PortfolioEmpty retry={() => void query.refetch()} />;
  return <HousingsPortfolioContent snapshot={query.data} />;
}