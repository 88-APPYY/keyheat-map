import { useState, useMemo, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Keyboard, MousePointer2, Move, Clock,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from 'recharts';
import { keyLayouts } from '../utils/keyLayout';
import { getHeatColor, getContrastTextColor } from '../utils/colorUtils';
import { formatNumber, formatDistance, formatDuration, formatPercent } from '../utils/formatters';
import { createParticles, createRipple, Particle, Ripple } from '../components/ParticleEffects';

// 后端返回的类型
interface OverallStats {
  total_keys: number;
  total_clicks: number;
  total_distance: number;
  active_minutes: number;
  total_sessions: number;
}

interface KeyCount {
  key_name: string;
  count: number;
}

interface HourlyDistribution {
  hour: number;
  key_count: number;
  click_count: number;
}

interface AppSettings {
  is_recording: boolean;
  auto_start: boolean;
  minimize_to_tray: boolean;
  language: string;
  color_scheme: string;
  keyboard_layout: string;
}

function generateMockData(): {
  stats: OverallStats;
  heatmapData: KeyCount[];
  hourlyData: HourlyDistribution[];
  settings: AppSettings;
} {
  const commonKeys = [
    'KeyA', 'KeyB', 'KeyC', 'KeyD', 'KeyE', 'KeyF', 'KeyG', 'KeyH', 'KeyI', 'KeyJ',
    'KeyK', 'KeyL', 'KeyM', 'KeyN', 'KeyO', 'KeyP', 'KeyQ', 'KeyR', 'KeyS', 'KeyT',
    'KeyU', 'KeyV', 'KeyW', 'KeyX', 'KeyY', 'KeyZ',
    'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9',
    'Space', 'Enter', 'Backspace', 'Tab', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
    'AltLeft', 'AltRight', 'CapsLock', 'Escape',
  ];

  const heatmapData: KeyCount[] = commonKeys.map((key) => ({
    key_name: key,
    count: Math.floor(Math.random() * 5000) + 100,
  }));

  const highFreqKeys = ['Space', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyI', 'KeyN', 'KeyO', 'KeyT'];
  highFreqKeys.forEach((key) => {
    const item = heatmapData.find((k) => k.key_name === key);
    if (item) {
      item.count = Math.floor(Math.random() * 10000) + 5000;
    }
  });

  const currentHour = new Date().getHours();
  const hourlyData: HourlyDistribution[] = [];
  for (let i = 0; i <= currentHour; i++) {
    hourlyData.push({
      hour: i,
      key_count: Math.floor(Math.random() * 500) + 50,
      click_count: Math.floor(Math.random() * 200) + 20,
    });
  }

  return {
    stats: {
      total_keys: Math.floor(Math.random() * 50000) + 10000,
      total_clicks: Math.floor(Math.random() * 10000) + 2000,
      total_distance: Math.floor(Math.random() * 50000) + 10000,
      active_minutes: Math.floor(Math.random() * 480) + 60,
      total_sessions: Math.floor(Math.random() * 10) + 1,
    },
    heatmapData,
    hourlyData,
    settings: {
      is_recording: true,
      auto_start: true,
      minimize_to_tray: false,
      language: 'zh-CN',
      color_scheme: 'neon',
      keyboard_layout: '60%',
    },
  };
}

const mockData = generateMockData();

async function invokeTauri<T>(command: string, args?: Record<string, unknown>): Promise<T | null> {
  if (typeof window !== 'undefined' && '__TAURI__' in window) {
    try {
      const { invoke } = await import('@tauri-apps/api/tauri');
      return await invoke<T>(command, args || {});
    } catch (e) {
      console.error(`调用 ${command} 失败:`, e);
      return null;
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 100));

  switch (command) {
    case 'get_today_stats':
      return mockData.stats as T;
    case 'get_heatmap_data':
      return mockData.heatmapData as T;
    case 'get_hourly_distribution':
      return mockData.hourlyData as T;
    case 'get_app_settings':
      return mockData.settings as T;
    default:
      return null;
  }
}

// 动画数字组件
function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const [display, setDisplay] = useState(0);
  const [prevValue, setPrevValue] = useState(0);

  useEffect(() => {
    // 只有当 value 真正变化时才动画
    if (value === prevValue) return;

    const duration = 800;
    const startTime = Date.now();
    const startVal = prevValue; // 从上一次的值开始

    function tick() {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplay(Math.floor(startVal + (value - startVal) * eased));
      if (progress < 1) requestAnimationFrame(tick);
    }
    tick();
    setPrevValue(value); // 更新上一次的值
  }, [value, prevValue]);

  return <span style={{ fontFamily: 'var(--font-mono)' }}>{format(display)}</span>;
}

// 统计卡片
function StatCard({
  icon: Icon,
  label,
  value,
  format,
  color,
  delay,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  format: (n: number) => string;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      className="card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      style={{ display: 'flex', alignItems: 'center', gap: 16 }}
    >
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 10,
          background: `${color}15`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Icon size={22} color={color} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 2 }}>{label}</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}>
          <AnimatedNumber value={value} format={format} />
        </div>
      </div>
    </motion.div>
  );
}

// 高亮时稍微提亮颜色
function brightenColor(color: string): string {
  if (color === '#1a1a2e' || color === '#13131a') return '#2a3a4e';
  return color;
}

// 键盘热力图
function KeyboardHeatmap({ keyCounts, colorScheme = 'neon', layout = '60%' }: { keyCounts: Record<string, number>; colorScheme?: string; layout?: string }) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [particles, setParticles] = useState<Particle[]>([]);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [is3DView, setIs3DView] = useState(false);
  const [viewAngle, setViewAngle] = useState({ x: 0, y: 0 });
  const maxCount = useMemo(
    () => Math.max(...Object.values(keyCounts), 1),
    [keyCounts]
  );
  const totalKeys = useMemo(
    () => Object.values(keyCounts).reduce((a, b) => a + b, 0),
    [keyCounts]
  );

  const layoutInfo = keyLayouts[layout] || keyLayouts['60%'];
  const keys = layoutInfo.data;
  const kbWidth = layoutInfo.width;
  const kbHeight = layoutInfo.height;

  const getKeyCenter = useCallback((keyName: string) => {
    const key = keys.find(k => k.key === keyName);
    if (!key) return null;
    return {
      x: key.x + key.width / 2,
      y: key.y + 23,
    };
  }, [keys]);

  const triggerParticleEffect = useCallback((keyName: string) => {
    const center = getKeyCenter(keyName);
    if (!center) return;

    const newParticles = createParticles(center.x, center.y, 15, ['#00f5d4', '#f72585', '#fee440']);
    const newRipple = createRipple(center.x, center.y, '#00f5d4', 60);

    setParticles(prev => [...prev, ...newParticles]);
    setRipples(prev => [...prev, newRipple]);
  }, [getKeyCenter]);

  useEffect(() => {
    const interval = setInterval(() => {
      setParticles(prev => prev
        .map(p => ({
          ...p,
          x: p.x + p.vx,
          y: p.y + p.vy,
          vy: p.vy + 0.1,
          life: p.life - 1 / p.maxLife,
          alpha: Math.max(0, p.life - 1 / p.maxLife),
        }))
        .filter(p => p.life > 0)
      );

      setRipples(prev => prev
        .map(r => ({
          ...r,
          radius: r.radius + 3,
          alpha: Math.max(0, r.alpha - 0.025),
          lineWidth: Math.max(0.5, r.lineWidth - 0.08),
        }))
        .filter(r => r.alpha > 0 && r.radius < r.maxRadius)
      );
    }, 16);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let unlistenOn: (() => void) | null = null;
    let unlistenOff: (() => void) | null = null;

    if (typeof window !== 'undefined' && '__TAURI__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<string>('key-highlight-on', (event) => {
          const keyName = event.payload;
          if (keyName) {
            setActiveKeys(prev => new Set(prev).add(keyName));
            triggerParticleEffect(keyName);
          }
        }).then(fn => { unlistenOn = fn; }).catch(() => {});

        listen<string>('key-highlight-off', (event) => {
          const keyName = event.payload;
          if (keyName) {
            setActiveKeys(prev => {
              const next = new Set(prev);
              next.delete(keyName);
              return next;
            });
          }
        }).then(fn => { unlistenOff = fn; }).catch(() => {});
      });
    }

    return () => {
      if (unlistenOn) unlistenOn();
      if (unlistenOff) unlistenOff();
    };
  }, [triggerParticleEffect]);

  const hoveredData = hoveredKey
    ? { count: keyCounts[hoveredKey] || 0, percent: formatPercent(keyCounts[hoveredKey] || 0, totalKeys) }
    : null;

  const handleMouseDown = useCallback((keyName: string) => {
    if (typeof window === 'undefined' || !('__TAURI__' in window)) {
      setActiveKeys(prev => new Set(prev).add(keyName));
      triggerParticleEffect(keyName);
      setTimeout(() => {
        setActiveKeys(prev => {
          const next = new Set(prev);
          next.delete(keyName);
          return next;
        });
      }, 150);
    }
  }, [triggerParticleEffect]);

  const keyboardStyle: React.CSSProperties = is3DView ? {
    transform: `perspective(1000px) rotateX(${viewAngle.x}deg) rotateY(${viewAngle.y}deg)`,
    transformStyle: 'preserve-3d',
    transition: 'transform 0.3s ease',
  } : {};

  return (
    <motion.div
      className="card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      style={{ position: 'relative' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600 }}>键盘热力图</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            onClick={() => setIs3DView(!is3DView)}
            style={{
              padding: '6px 12px',
              fontSize: 12,
              background: is3DView ? 'var(--neon-cyan)' : 'var(--bg-tertiary)',
              color: is3DView ? '#0a0a0f' : 'var(--text-primary)',
              border: '1px solid var(--border-secondary)',
              borderRadius: 6,
              cursor: 'pointer',
              fontFamily: 'var(--font-ui)',
              fontWeight: 500,
              transition: 'all 0.2s ease',
            }}
          >
            {is3DView ? '3D 视角' : '2D 视角'}
          </button>
          {is3DView && (
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>旋转:</span>
              <button
                onClick={() => setViewAngle(v => ({ ...v, x: Math.max(-30, v.x - 10) }))}
                style={{
                  padding: '4px 8px',
                  fontSize: 10,
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-secondary)',
                  borderRadius: 4,
                  cursor: 'pointer',
                }}
              >
                ↑
              </button>
              <button
                onClick={() => setViewAngle(v => ({ ...v, x: Math.min(30, v.x + 10) }))}
                style={{
                  padding: '4px 8px',
                  fontSize: 10,
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-secondary)',
                  borderRadius: 4,
                  cursor: 'pointer',
                }}
              >
                ↓
              </button>
              <button
                onClick={() => setViewAngle(v => ({ ...v, y: Math.max(-45, v.y - 10) }))}
                style={{
                  padding: '4px 8px',
                  fontSize: 10,
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-secondary)',
                  borderRadius: 4,
                  cursor: 'pointer',
                }}
              >
                ←
              </button>
              <button
                onClick={() => setViewAngle(v => ({ ...v, y: Math.min(45, v.y + 10) }))}
                style={{
                  padding: '4px 8px',
                  fontSize: 10,
                  background: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-secondary)',
                  borderRadius: 4,
                  cursor: 'pointer',
                }}
              >
                →
              </button>
              <button
                onClick={() => setViewAngle({ x: 0, y: 0 })}
                style={{
                  padding: '4px 8px',
                  fontSize: 10,
                  background: 'var(--neon-cyan)',
                  color: '#0a0a0f',
                  border: 'none',
                  borderRadius: 4,
                  cursor: 'pointer',
                  fontWeight: 500,
                }}
              >
                重置
              </button>
            </div>
          )}
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
            {layoutInfo.name} 布局
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', overflow: 'auto', ...keyboardStyle }}>
        <svg
          width={kbWidth + 20}
          height={kbHeight + 20}
          viewBox={`-10 -10 ${kbWidth + 20} ${kbHeight + 20}`}
          style={{ maxWidth: '100%' }}
        >
          {is3DView && (
            <defs>
              <filter id="key-shadow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.5" />
              </filter>
            </defs>
          )}

          {ripples.map((ripple) => (
            <circle
              key={`ripple-${ripple.id}-${ripple.radius}`}
              cx={ripple.x}
              cy={ripple.y}
              r={ripple.radius}
              fill="none"
              stroke={ripple.color}
              strokeWidth={ripple.lineWidth}
              opacity={ripple.alpha}
            />
          ))}

          {particles.map((particle) => (
            <circle
              key={`particle-${particle.id}-${particle.x}-${particle.y}`}
              cx={particle.x}
              cy={particle.y}
              r={particle.size * particle.alpha}
              fill={particle.color}
              opacity={particle.alpha}
            />
          ))}

          {keys.map((k) => {
            const count = keyCounts[k.key] || 0;
            const color = getHeatColor(count, maxCount, colorScheme as any);
            const textColor = getContrastTextColor(color);
            const isHovered = hoveredKey === k.key;
            const isActive = activeKeys.has(k.key);
            const keyDepth = isActive ? 2 : (is3DView ? 8 : 0);

            return (
              <g key={k.key} style={{ transition: 'all 0.1s ease' }}>
                {is3DView && (
                  <>
                    <rect
                      x={k.x}
                      y={k.y + keyDepth}
                      width={k.width}
                      height={46}
                      rx={6}
                      fill="#0a0a0f"
                      opacity={0.6}
                      style={{ pointerEvents: 'none' }}
                    />
                    <rect
                      x={k.x}
                      y={k.y + keyDepth}
                      width={k.width}
                      height={keyDepth}
                      rx={0}
                      fill={isActive ? brightenColor(color) : color}
                      opacity={0.8}
                      style={{ pointerEvents: 'none' }}
                    />
                  </>
                )}
                <rect
                  x={k.x}
                  y={k.y}
                  width={k.width}
                  height={46}
                  rx={6}
                  fill={isActive ? brightenColor(color) : color}
                  stroke={isActive ? '#00f5d4' : (isHovered ? 'var(--neon-cyan)' : 'transparent')}
                  strokeWidth={isActive ? 2.5 : (isHovered ? 2 : 0)}
                  style={{
                    cursor: 'pointer',
                    transition: 'all 0.1s ease',
                    filter: isActive ? 'drop-shadow(0 0 8px rgba(0, 245, 212, 0.6))' : (is3DView ? 'url(#key-shadow)' : 'none'),
                    transform: isActive ? 'translateY(2px)' : 'none',
                  }}
                  onMouseEnter={() => setHoveredKey(k.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onMouseDown={() => handleMouseDown(k.key)}
                />
                <text
                  x={k.x + k.width / 2}
                  y={k.y + (k.label ? 20 : 23)}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={textColor}
                  fontSize={k.width > 80 ? 11 : 12}
                  fontFamily="var(--font-mono)"
                  fontWeight={500}
                  style={{ 
                    pointerEvents: 'none',
                    transform: isActive ? 'translateY(2px)' : 'none',
                    transition: 'transform 0.1s ease',
                  }}
                >
                  {k.label}
                </text>
                {count > 0 && k.width >= 46 && (
                  <text
                    x={k.x + k.width / 2}
                    y={k.y + 35}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={textColor}
                    fontSize={9}
                    fontFamily="var(--font-mono)"
                    opacity={0.8}
                    style={{ 
                      pointerEvents: 'none',
                      transform: isActive ? 'translateY(2px)' : 'none',
                      transition: 'transform 0.1s ease',
                    }}
                  >
                    {count}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {hoveredKey && hoveredData && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            background: 'var(--bg-tertiary)',
            border: '1px solid var(--border-secondary)',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 12,
            zIndex: 10,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, marginBottom: 4, color: 'var(--neon-cyan)' }}>
            {hoveredKey}
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            次数: <span style={{ color: 'var(--text-primary)' }}>{formatNumber(hoveredData.count)}</span>
          </div>
          <div style={{ color: 'var(--text-secondary)' }}>
            占比: <span style={{ color: 'var(--text-primary)' }}>{hoveredData.percent}</span>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, justifyContent: 'center' }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>低频</span>
        <div style={{ display: 'flex', gap: 2 }}>
          {['#1a1a2e', '#0d3b66', '#006d77', '#00b4d8', '#48cae4', '#90e0ef', '#fee440', '#f4a261', '#e76f51', '#f72585'].map((c) => (
            <div
              key={c}
              style={{
                width: 16,
                height: 8,
                borderRadius: 2,
                background: c,
              }}
            />
          ))}
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>高频</span>
      </div>
    </motion.div>
  );
}

// 今日活跃度迷你图表（键盘 + 鼠标双线）
function HourlyChart({ data }: { data: { hour: string; 键盘: number; 鼠标: number }[] }) {
  return (
    <motion.div
      className="card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.3 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0 }}>今日活跃度</h3>
        <div style={{ display: 'flex', gap: 10, fontSize: 11 }}>
          <span style={{ color: '#00f5d4' }}>● 键盘</span>
          <span style={{ color: '#f72585' }}>● 鼠标</span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={160}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorKeys" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#00f5d4" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#00f5d4" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f72585" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#f72585" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="hour"
            tick={{ fontSize: 10, fill: '#55556a' }}
            axisLine={{ stroke: '#1e1e2e' }}
            tickLine={false}
            interval={2}
          />
          <YAxis hide />
          <Tooltip
            contentStyle={{
              background: '#1a1a2e',
              border: '1px solid #2a2a3e',
              borderRadius: 8,
              fontSize: 12,
              color: '#e8e8f0',
            }}
            labelStyle={{ color: '#8888a0' }}
          />
          <Area
            type="monotone"
            dataKey="键盘"
            stroke="#00f5d4"
            strokeWidth={2}
            fill="url(#colorKeys)"
          />
          <Area
            type="monotone"
            dataKey="鼠标"
            stroke="#f72585"
            strokeWidth={2}
            fill="url(#colorClicks)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </motion.div>
  );
}

// TOP 5 按键
function TopKeys({ keyCounts }: { keyCounts: Record<string, number> }) {
  const topKeys = useMemo(() => {
    return Object.entries(keyCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);
  }, [keyCounts]);

  const maxCount = topKeys[0]?.[1] || 1;

  return (
    <motion.div
      className="card"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.4 }}
    >
      <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>最常用按键 TOP 5</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {topKeys.map(([key, count], index) => (
          <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 20,
                fontSize: 12,
                fontWeight: 700,
                fontFamily: 'var(--font-mono)',
                color: index === 0 ? '#fee440' : index === 1 ? '#c0c0c0' : index === 2 ? '#cd7f32' : 'var(--text-muted)',
              }}
            >
              #{index + 1}
            </span>
            <span
              style={{
                width: 60,
                fontSize: 12,
                fontFamily: 'var(--font-mono)',
                color: 'var(--neon-cyan)',
                fontWeight: 500,
              }}
            >
              {key.replace('Key', '').replace('Digit', '').replace('Left', 'L').replace('Right', 'R') || key}
            </span>
            <div style={{ flex: 1, height: 20, background: 'var(--bg-primary)', borderRadius: 4, overflow: 'hidden' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(count / maxCount) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.5 + index * 0.1 }}
                style={{
                  height: '100%',
                  background: `linear-gradient(90deg, var(--neon-cyan), var(--neon-purple))`,
                  borderRadius: 4,
                }}
              />
            </div>
            <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', width: 50, textAlign: 'right' }}>
              {formatNumber(count)}
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<OverallStats | null>(null);
  const [heatmapData, setHeatmapData] = useState<KeyCount[]>([]);
  const [hourlyData, setHourlyData] = useState<HourlyDistribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [colorScheme, setColorScheme] = useState('neon');
  const [layout, setLayout] = useState('60%');

  // 加载设置
  useEffect(() => {
    const loadSettings = async () => {
      const settings = await invokeTauri<AppSettings>('get_app_settings');
      if (settings) {
        setColorScheme(settings.color_scheme || 'neon');
        if (settings.keyboard_layout && keyLayouts[settings.keyboard_layout]) {
          setLayout(settings.keyboard_layout);
        }
      }
    };
    loadSettings();
  }, []);

  const fetchData = async () => {
    try {
      const [s, h, hr, settings] = await Promise.all([
        invokeTauri<OverallStats>('get_today_stats'),
        invokeTauri<KeyCount[]>('get_heatmap_data', { period: 'today' }),
        invokeTauri<HourlyDistribution[]>('get_hourly_distribution'),
        invokeTauri<AppSettings>('get_app_settings'),
      ]);
      if (s) setStats(s);
      if (h) setHeatmapData(h);
      if (hr) setHourlyData(hr);
      if (settings) {
        setColorScheme(settings.color_scheme || 'neon');
        if (settings.keyboard_layout && keyLayouts[settings.keyboard_layout]) {
          setLayout(settings.keyboard_layout);
        }
      }
    } catch (e) {
      console.error('获取数据失败:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    let unlisten: (() => void) | null = null;
    let unlistenSettings: (() => void) | null = null;
    if (typeof window !== 'undefined' && '__TAURI__' in window) {
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen<string>('input-event', () => {
          fetchData();
        }).then(fn => { unlisten = fn; }).catch(() => {});
      }).catch(() => {});
      import('@tauri-apps/api/event').then(({ listen }) => {
        listen('settings-changed', () => {
          fetchData();
        }).then(fn => { unlistenSettings = fn; }).catch(() => {});
      }).catch(() => {});
    }

    const timer = setInterval(fetchData, 5000);
    return () => {
      clearInterval(timer);
      if (unlisten) unlisten();
      if (unlistenSettings) unlistenSettings();
    };
  }, []);

  // 将后端 KeyCount[] 转换为 keyCounts Record（key_name -> count）
  const keyCounts = useMemo(() => {
    const map: Record<string, number> = {};
    heatmapData.forEach(k => {
      map[k.key_name] = k.count;
    });
    return map;
  }, [heatmapData]);

  // 将 HourlyDistribution 转换为图表数据（只显示到当前小时）
  const hourlyChartData = useMemo(() => {
    const currentHour = new Date().getHours();
    const fullData: { hour: string; 键盘: number; 鼠标: number }[] = [];
    for (let i = 0; i <= currentHour; i++) {
      const entry = hourlyData.find(h => h.hour === i);
      fullData.push({
        hour: `${String(i).padStart(2, '0')}:00`,
        键盘: entry?.key_count || 0,
        鼠标: entry?.click_count || 0,
      });
    }
    return fullData;
  }, [hourlyData]);

  if (loading) {
    return (
      <div className="page-container">
        <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>
          加载中...
        </div>
      </div>
    );
  }

  const totalKeys = stats?.total_keys || 0;
  const mouseClicks = stats?.total_clicks || 0;
  const mouseDistance = stats?.total_distance || 0;
  const activeSeconds = (stats?.active_minutes || 0) * 60;
  const hasData = totalKeys > 0 || mouseClicks > 0;

  if (!hasData) {
    return (
      <div className="page-container">
        <div style={{ textAlign: 'center', padding: 80, color: 'var(--text-muted)' }}>
          <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.3 }}>
            <Keyboard size={48} />
          </div>
          <div style={{ fontSize: 16, marginBottom: 8, color: 'var(--text-secondary)' }}>
            开始使用后这里将显示你的键盘热力数据
          </div>
          <div style={{ fontSize: 13 }}>
            打开键盘记录功能，开始追踪你的按键习惯
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* 统计卡片 */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <StatCard
          icon={Keyboard}
          label="今日按键总数"
          value={totalKeys}
          format={formatNumber}
          color="#00f5d4"
          delay={0}
        />
        <StatCard
          icon={MousePointer2}
          label="今日鼠标点击"
          value={mouseClicks}
          format={formatNumber}
          color="#f72585"
          delay={0.05}
        />
        <StatCard
          icon={Move}
          label="今日鼠标移动"
          value={mouseDistance}
          format={formatDistance}
          color="#7b2ff7"
          delay={0.1}
        />
        <StatCard
          icon={Clock}
          label="活跃时长"
          value={activeSeconds}
          format={formatDuration}
          color="#fee440"
          delay={0.15}
        />
      </div>

      {/* 键盘热力图 */}
      <KeyboardHeatmap keyCounts={keyCounts} colorScheme={colorScheme} layout={layout} />

      {/* 图表区域 */}
      <div className="grid-2" style={{ marginTop: 20 }}>
        <HourlyChart data={hourlyChartData} />
        <TopKeys keyCounts={keyCounts} />
      </div>
    </div>
  );
}
