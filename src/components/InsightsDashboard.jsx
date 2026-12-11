import ResultWorkbook from './ResultWorkbook';
import { clearAdvancedFallback } from '../services/advancedAttemptMetrics';
import { getExamScope } from '../services/examScope';
import * as XLSX from 'xlsx';
import { formatOneDecimal } from '../utils/formatOneDecimal';
import MobileChartPopup from './MobileChartPopup';
/* eslint-disable */
import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { fetchQualificationMetrics, parseTestColumn, fetchCentreLeaderboard } from '../services/dataService';
import SubjectTopStudents from './SubjectTopStudents';
import SubjectTopCentres from './SubjectTopCentres';

import {
  Trophy, TrendingUp, TrendingDown, Users, AlertTriangle,
  BarChart3, Target, Award, BookOpen, Star, Flag, PieChart as PieChartIcon, Repeat
} from 'lucide-react';
import { Rectangle, Sector, PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend, RadialBarChart, RadialBar, PolarAngleAxis, BarChart, Bar, XAxis, YAxis, CartesianGrid, LabelList, LineChart, Line } from 'recharts';

function pct(n, d) { return !d ? 0 : ((n / d) * 100); }

function getInitials(name = '') {
  return name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
}

const AVATAR_COLORS = [
  ['#1a4fa0', '#e8f0fc'], ['#1a6e3b', '#e6f5ed'], ['#b45309', '#fff3e0'],
  ['#7c3aed', '#f3f0ff'], ['#0891b2', '#e0f7fa'],
];

function SectionTitle({ Icon, children, color = '#3b82f6' }) {


  return (

    <div className="insights-section-title" style={{ position: 'relative', paddingBottom: 8, marginBottom: 14 }}>
      <div style={{ display:'flex', alignItems:'center', gap:8, whiteSpace:'nowrap' }}>
        
        <span style={{
          fontSize: 15,
          fontWeight: 800,
          letterSpacing: 0.2,
          color: 'rgba(37, 99, 235, 0.95)',
          textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)',
        }}>
          {children}
        </span>
      </div>
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        width: '100%',
        height: 2,
        background: 'linear-gradient(90deg, rgba(59, 130, 246, 0.5), transparent)',
        boxShadow: '0 1px 3px rgba(59, 130, 246, 0.3)'
      }} />
    </div>
  );
}

function KpiCard({ icon: Icon, value, label, sub, bg, color, onClick, labelFontSize = 14, valueColor, subColor, progressBar, summaryAction, signal, footer }) {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <div className="card" onClick={onClick} 
      style={{ position: 'relative', cursor: onClick ? 'pointer' : 'default', background:bg, padding:'14px 18px', display:'flex',
      alignItems:'center', gap:12, flex:1, minWidth:0 }}>
      {onClick && (
        <div style={{ position: 'absolute', top: 8, right: 12, zIndex: 10 }}>
          <div 
            className="flip-button-3d" style={{ padding: '0 8px', fontSize: 10, width: 'auto', height: 24, borderRadius: 12, whiteSpace: 'nowrap', minHeight: 0 }}
            title="View Details"
          >
            View All
          </div>
        </div>
      )}
      
      

      <div style={{ width:42, height:42, borderRadius:12, background:color+'22',
        display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
        <Icon size={22} color={color}/>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, justifyContent: 'center' }}>
        {progressBar && (
          <div style={{ width: onClick ? 'calc(100% - 65px)' : '100%', height: 5, background: '#cbd5e1', borderRadius: 3, marginBottom: 6, overflow: 'hidden' }}>
            <div style={{ width: `${(progressBar.value / progressBar.max) * 100}%`, height: '100%', background: progressBar.color || color, borderRadius: 3 }} />
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <div style={{ fontSize:22, fontWeight:900, color: valueColor || color, lineHeight:1.1, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>{value}</div>
          <div style={{ fontSize:labelFontSize, fontWeight:800, color:'#334155', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>{label}</div>
        </div>
        {sub && <div style={{ fontSize:13, fontWeight:600, color: subColor || '#64748b', marginTop:1, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>{sub}</div>}
        {progressBar && !progressBar.hideDetails && <div style={{ fontSize:11, fontWeight:700, color: '#64748b', marginTop:4 }}><span style={{ color: progressBar.color || color }}>{progressBar.displayValue ?? progressBar.value}</span> / {progressBar.max} <span style={{ fontWeight: 600 }}>{progressBar.tooltipText}</span></div>}
        {footer}
        {summaryAction && (
          <button type="button" onClick={event => { event.stopPropagation(); summaryAction.onClick(); }}
            style={{ display: 'flex', alignItems: 'center', gap: 7, alignSelf: 'flex-start', maxWidth: '100%', marginTop: 8, padding: '5px 0', border: 0, background: 'transparent', color: '#1a4fa0', fontSize: 11, fontWeight: 700, textAlign: 'left', lineHeight: 1.35, cursor: 'pointer' }}>
            {signal && <span role="img" aria-label={signal.label} title={signal.label} style={{ width: 10, height: 10, flexShrink: 0, borderRadius: '50%', background: signal.color, boxShadow: `0 0 7px ${signal.color}`, border: '1px solid #fff' }} />}
            <span>Download Centre Qualification Summary</span>
          </button>
        )}
      </div>
    </div>
  );
}

function RankRow({ rank, name, center, score, idx, roll, rawScores, selectedTest, onClick }) {
  const [fg, bg] = AVATAR_COLORS[0];
  const medals = { 1:'🥇', 2:'🥈', 3:'🥉' };
  
  const subjects = ['Physics', 'Chemistry', 'Math', 'Mathematics', 'Biology', 'Botany', 'Zoology'];
  
  const subColors = {
    'Physics': '#3b82f6',     // blue
    'Chemistry': '#8b5cf6',   // purple
    'Math': '#10b981',        // emerald
    'Mathematics': '#10b981', // emerald
    'Biology': '#ec4899',     // pink
    'Botany': '#14b8a6',      // teal
    'Zoology': '#f59e0b'      // amber
  };

  const parsedScores = [];
  let maxPossibleTotal = 0; // typically 300 for JEE, 720 for NEET

  if (rawScores) {
    subjects.forEach(sub => {
      const keys = Object.keys(rawScores);
      let matchedKey = null;
      if (selectedTest && selectedTest !== 'Multiple Tests') {
         matchedKey = keys.find(k => k === `${selectedTest}_${sub}` || k === `${selectedTest}_${sub.toUpperCase()}` || k === `${selectedTest}_${sub.toLowerCase()}`);
      }
      if (!matchedKey) {
         matchedKey = keys.find(k => k === sub || k.toLowerCase().endsWith('_' + sub.toLowerCase()));
      }
      
      if (matchedKey && rawScores[matchedKey] !== undefined && rawScores[matchedKey] !== null && rawScores[matchedKey] !== '') {
        const val = Number(rawScores[matchedKey]);
        if (!isNaN(val)) {
          let abbr = sub.substring(0, 3);
          if (sub === 'Mathematics') abbr = 'Mat';
          parsedScores.push({ abbr, val, color: subColors[sub] || '#94a3b8' });
          maxPossibleTotal += 100; // assuming each subject is out of 100 roughly
        }
      }
    });
  }
  
  // fallback max if no subjects parsed
  if (maxPossibleTotal === 0) maxPossibleTotal = 300;
  
  // if total parsed subjects > 3 (like NEET), it might be 720. Let's just use sum of subjects max.
  // Actually, standard is: total max = Math.max(300, maxPossibleTotal)
  const maxBarVal = Math.max(score || 0, maxPossibleTotal);

  return (
    <div 
      onClick={onClick}
      style={{ display:'flex', alignItems:'center', gap:10, padding:'2px 4px',
      borderRadius:8, background: rank % 2 === 0 ? '#f8fafc' : '#fff',
      marginBottom:2, border:'none', cursor: onClick ? 'pointer' : 'default', transition: 'all 0.15s ease' }}
      onMouseEnter={(e) => { if(onClick) { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)'; } }}
      onMouseLeave={(e) => { if(onClick) { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; } }}
    >
      <div style={{ width:16, textAlign:'center', fontSize:10, fontWeight:800, flexShrink:0,
        color: rank <= 3 ? '#f59e0b' : '#94a3b8' }}>{medals[rank] || `${rank}`}</div>
      <div style={{ flex:1, minWidth:0, display: 'flex', alignItems: 'center', gap: 6 }}>
        <div style={{ fontSize:10, fontWeight:700, color:'#1e3a8a', whiteSpace:'nowrap', flexShrink:0 }}>{name}</div>
        <div style={{ fontSize:8, color: subColor || '#64748b', fontWeight:600, flexShrink:0 }}>{center}</div>
        
        {parsedScores.length > 0 && (
          <div style={{ 
            flex: 1, 

            height: '14px', 
            background: '#f1f5f9', 
            borderRadius: '4px', 
            display: 'flex', 
            overflow: 'hidden',
            border: '1px solid #e2e8f0',
            marginLeft: '8px'
          }}>
            {parsedScores.map((sc, i) => {
              const widthPct = Math.max(0, Math.min(100, (sc.val / maxBarVal) * 100));
              return (
                <div 
                  key={i} 
                  title={`${sc.abbr}: ${sc.val}`}
                  style={{ 
                    height: '100%', 
                    width: `${widthPct}%`, 
                    background: sc.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRight: i < parsedScores.length - 1 ? '1px solid rgba(255,255,255,0.3)' : 'none',
                  }}
                >
                  {widthPct > 15 && <span style={{fontSize: 7, color: '#fff', fontWeight: 800, letterSpacing: '-0.2px'}}>{sc.val}</span>}
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div style={{ background:fg+'20', color:fg, fontWeight:800,
        fontSize:10, padding:'2px 6px', borderRadius:20, flexShrink:0, minWidth: 32, textAlign: 'center' }}>{score}</div>
    </div>
  );
}

function ProgressBar({ value, max, color, bg, label, count }) {
  const p = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ marginBottom:10 }}>
      <div style={{ display:'flex', justifyContent:'space-between', fontSize:12,
        fontWeight:600, color:'#475569', marginBottom:4 }}>
        <span>{label}</span>
        <span style={{ color }}>{count} <span style={{ color:'#94a3b8', fontWeight:400 }}>({Math.round(p)}%)</span></span>
      </div>
      <div style={{ height:7, borderRadius:10, background:bg, overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${p}%`, borderRadius:10, background:color, transition:'width 0.8s ease' }}/>
      </div>
    </div>
  );
}


const CustomBarLabel = (props) => {
  const { x, y, width, height, value, prefix } = props;
  
  // In Recharts with , `value` is passed as an array [base, current]
  let val = value;
  if (Array.isArray(value)) {
    val = value[1] - value[0]; // Recover the original value
  }
  
  if (!val || val === 0) return null;
  
  const absWidth = Math.abs(width);
  
  // Hide completely if less than 6 pixels wide
  if (absWidth < 6) return null;

  const cx = x + width / 2;
  const cy = y + height / 2;
  
  // Rotate 90 degrees if it's too thin to fit horizontal text
  const isThin = absWidth < 26;

  return (
    <text 
       x={cx} 
       y={cy} 
       fill="#1e293b" 
       fontSize={10} 
       fontWeight={900} 
       textAnchor="middle" 
       dominantBaseline="central"
       style={{}}
       transform={isThin ? `rotate(-90, ${cx}, ${cy})` : ''}
    >
      {prefix}{val}
    </text>
  );
};




const renderPieShape = (props, activeIndex) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, index } = props;
  const isActive = activeIndex === index;
  const isBlue = fill === '#3b82f6';

  const currentOuter = isActive ? outerRadius + 6 : outerRadius;
  const depthOffset = isActive ? 6 : 4;

  // Darker colors for the 3D side/depth layer
  const depthFill = isBlue ? '#1e40af' : '#c2410c';

  const glowColor = isBlue ? 'rgba(59,130,246,0.7)' : 'rgba(249,115,22,0.7)';
  const shadow = isActive
    ? `drop-shadow(0px 0px 10px ${glowColor}) drop-shadow(0px 8px 14px rgba(0,0,0,0.45)) brightness(1.25)`
    : `drop-shadow(0px 4px 7px rgba(0,0,0,0.28)) brightness(1.06)`;

  return (
    <g style={{ filter: shadow, transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
      {/* 3D depth/side layer — darker, shifted down to create elevation */}
      <Sector cx={cx} cy={cy + depthOffset} innerRadius={innerRadius - 1} outerRadius={currentOuter + 1}
        startAngle={startAngle} endAngle={endAngle} fill={depthFill} cornerRadius={6} opacity={0.85} />
      {/* Main top-face layer */}
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={currentOuter}
        startAngle={startAngle} endAngle={endAngle} fill={fill} cornerRadius={6} />
      {/* Top-light gloss overlay */}
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={currentOuter}
        startAngle={startAngle} endAngle={endAngle} fill="url(#pieGloss)" cornerRadius={6}
        style={{ mixBlendMode: 'overlay', pointerEvents: 'none', opacity: 0.75 }} />
    </g>
  );
};

const InteractivePieChart = ({ sorted, cutoff, compareKey, onViewCentre }) => {
  const [activeIndex, setActiveIndex] = useState(-1);
  const [shouldAnimate, setShouldAnimate] = useState(true);
  useEffect(() => { setShouldAnimate(true); const t = setTimeout(() => setShouldAnimate(false), 2500); return () => clearTimeout(t); }, []);
  return (
    <PieChart>
      <defs>
        <linearGradient id="pieGloss" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.55} />
          <stop offset="40%" stopColor="#ffffff" stopOpacity={0.1} />
          <stop offset="100%" stopColor="#000000" stopOpacity={0.15} />
        </linearGradient>
        <filter id="pieShadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodOpacity="0.2" />
        </filter>
      </defs>
      <Pie 
        data={sorted} 
        dataKey="equalSlice"
        startAngle={180}
        endAngle={-180} 
        nameKey="code" 
        cx="50%" 
        cy="50%" 
        innerRadius={35} 
        outerRadius={55} 
        paddingAngle={3}
        activeIndex={activeIndex}
        isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out"
        shape={(props) => renderPieShape(props, activeIndex)}
        onMouseEnter={(_, index) => setActiveIndex(index)}
        onMouseLeave={() => setActiveIndex(-1)}
        onClick={(entry) => onViewCentre && onViewCentre(entry.code || entry.payload?.code)}
        style={{ cursor: 'pointer' }}
        label={({ cx, cy, midAngle, outerRadius, payload, index }) => {
          const RADIAN = Math.PI / 180;
          const radius = outerRadius + 3;
          const x = cx + radius * Math.cos(-midAngle * RADIAN);
          const y = cy + radius * Math.sin(-midAngle * RADIAN);
          const val = sorted[index]?.[compareKey] || 0;
          const isAbove = val >= cutoff;
          const textRotation = -midAngle + (x < cx ? 180 : 0);
          const isActive = index === activeIndex;
          const lx = x, ly = y;
          const lFill = isAbove ? '#3b82f6' : '#f97316';
          const lSize = 11;
          const lAnchor = x > cx ? 'start' : 'end';
          const transform = `rotate(${textRotation}, ${lx}, ${ly})`;
          
          const midR = 5; // keep the full value clear of the raised donut segments
          const mx = cx + midR * Math.cos(-midAngle * RADIAN);
          const my = cy + midR * Math.sin(-midAngle * RADIAN);

          return (
            <g>
              <g transform={transform}>
                <text x={lx} y={ly} fill={lFill} textAnchor={lAnchor} dominantBaseline="central"
                  fontSize={isActive ? 12 : 11} fontWeight={900} letterSpacing="0.5px"
                  stroke="#ffffff" strokeWidth={2.5} strokeLinejoin="round" paintOrder="stroke">
                  {payload?.code || ""}
                </text>
              </g>
              {isActive && (
                <g transform={`rotate(${textRotation}, ${mx}, ${my})`}>
                  <text x={mx} y={my} fill={lFill} textAnchor="middle" dominantBaseline="central" fontSize={13} fontWeight={950} letterSpacing="0.2px"
                    stroke="#ffffff" strokeWidth={2} strokeLinejoin="round" paintOrder="stroke" pointerEvents="none">
                    {formatOneDecimal(val)}{compareKey === 'qualRate' ? '%' : ''}
                  </text>
                </g>
              )}
            </g>
          );
        }}
        labelLine={false}
      >
        {sorted.map((entry, index) => {
           const val = entry[compareKey] || 0;
           const isAbove = val >= cutoff;
           return (
          <Cell 
            key={`cell-${index}`} 
            fill={isAbove ? '#3b82f6' : '#f97316'} 
            style={{ cursor: onViewCentre ? 'pointer' : 'default', outline: 'none' }}
            onClick={() => onViewCentre && onViewCentre(entry.code)}
          />
        )})}
      </Pie>

    </PieChart>
  );
};



const renderStudentBarShape = (props, dataKey, chartId, activeStudentBar) => {
  const { fill, x, y, width, height, index } = props;
  const isActive = activeStudentBar && activeStudentBar.chartId === chartId && activeStudentBar.index === index;
  
  let radius = [0, 0, 0, 0];
  if (dataKey === "Physics") {
    radius = [6, 0, 0, 6];
  } else if (dataKey === "Math" || dataKey === "Mathematics" || dataKey === "Zoology" || dataKey === "Biology") {
    radius = [0, 6, 6, 0];
  }

  const adjustedX = x;
  const adjustedWidth = Math.max(0, width);
  
  const adjustedY = isActive ? y - 2 : y;
  const adjustedHeight = isActive ? height + 4 : height;
  
  return (
    <g>
      <Rectangle x={adjustedX} y={adjustedY} width={adjustedWidth} height={adjustedHeight} fill={fill} radius={radius} style={{ filter: isActive ? 'drop-shadow(0px 4px 8px rgba(0,0,0,0.25)) brightness(1.15)' : 'drop-shadow(0px 2px 4px rgba(0,0,0,0.12))', transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)' }} />
      <Rectangle x={adjustedX} y={adjustedY} width={adjustedWidth} height={adjustedHeight} fill="url(#bar3D)" radius={radius} style={{ transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)', pointerEvents: 'none', mixBlendMode: 'overlay' }} />
    </g>
  );
};

const renderRadialBarShape = (props, activeRadialIndex, onViewCentre, setActiveRadialIndex) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, index, name, payload } = props;
  const isActive = activeRadialIndex === index;
  
  const currentInner = isActive ? innerRadius - 2 : innerRadius;
  const currentOuter = isActive ? outerRadius + 4 : outerRadius;
  const shadow = isActive ? 'drop-shadow(0px 8px 16px rgba(0,0,0,0.4)) brightness(1.2)' : 'drop-shadow(0px 4px 8px rgba(0,0,0,0.25)) brightness(1.05)';
  
  const handleClick = (e) => {
    e.stopPropagation();
    const id = name || payload?.name;
    if (onViewCentre && id) onViewCentre(id);
  };
  
  const midRadius = currentInner + (currentOuter - currentInner) / 2;
  const radian = -(startAngle * Math.PI) / 180;
  const textX = cx;
  const textY = cy + midRadius * Math.sin(radian);

  return (
    <g 
      style={{ filter: shadow, transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)', cursor: 'pointer' }}
      onMouseEnter={() => setActiveRadialIndex(index)}
      onMouseLeave={() => setActiveRadialIndex(null)}
      onClick={handleClick}
    >
      <Sector cx={cx} cy={cy} innerRadius={currentInner} outerRadius={currentOuter} startAngle={startAngle} endAngle={endAngle} fill={fill} cornerRadius={12} stroke="#ffffff" strokeWidth={1} strokeOpacity={0.8} />
      <Sector cx={cx} cy={cy} innerRadius={currentInner} outerRadius={currentOuter} startAngle={startAngle} endAngle={endAngle} fill="url(#bar3DVertical)" cornerRadius={12} style={{ mixBlendMode: 'overlay', pointerEvents: 'none' }} />
      <text
        x={textX}
        y={textY}
        textAnchor="middle"
        dominantBaseline="central"
        fill="#2563eb"
        fontSize={11}
        fontWeight={900}
        letterSpacing="-0.5px"
        style={{ filter: 'drop-shadow(0px 1px 1.5px rgba(255,255,255,1))', pointerEvents: 'none' }}
      >
        {formatOneDecimal(payload.value)}%
      </text>
    </g>
  );
};


/** Fit the complete desktop row, including text, without CSS zoom on iOS. */
function FittedDashboardRow({ children, className, style }) {
  const viewportRef = useRef(null);
  const rowRef = useRef(null);
  const [metrics, setMetrics] = useState({ mobile: false, width: 1440, height: 0 });
  useEffect(() => {
    const viewport = viewportRef.current;
    const row = rowRef.current;
    if (!viewport || !row) return;
    const media = window.matchMedia('(max-width: 900px)');
    const measure = () => {
      const rowStyle = window.getComputedStyle(row);
      const rowHeight = row.offsetHeight + (parseFloat(rowStyle.marginTop) || 0) + (parseFloat(rowStyle.marginBottom) || 0);
      const next = { mobile: media.matches, width: viewport.clientWidth, height: rowHeight };
      setMetrics(previous => previous.mobile === next.mobile && previous.width === next.width && previous.height === next.height ? previous : next);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(row);
    media.addEventListener('change', measure);
    measure();
    return () => {
      observer.disconnect();
      media.removeEventListener('change', measure);
    };
  }, []);
  // Fit four desktop cards to the actual content area, including sidebar space.
  const layoutWidth = metrics.mobile ? 720 : 1440;
  const fitted = metrics.mobile || metrics.width < layoutWidth;
  const scale = Math.min(1, Math.max(1, metrics.width) / layoutWidth);
  return (
    <div ref={viewportRef} className="insights-fit-viewport" style={{
      width: '100%', minWidth: 0, position: 'relative',
      ...(fitted ? { height: metrics.height * scale, overflow: 'visible' } : {})
    }}>
      <div ref={rowRef} className={className} style={{
        ...style,
        ...(fitted ? {
          width: layoutWidth, position: 'absolute', left: 0, top: 0,
          transform: `scale(${scale})`, transformOrigin: 'top left',
          WebkitTextSizeAdjust: 'none', textSizeAdjust: 'none'
        } : {})
      }}>{children}</div>
    </div>
  );
}


function buildQualificationSummary(data, centreBoard, testKey, stream) {
  const subjects = stream === 'NEET' ? ['Physics', 'Chemistry', 'Botany', 'Zoology'] : ['Physics', 'Chemistry', 'Math'];
  const keys = testKey === 'ALL_FMT' ? [...new Set((data?.testColumns || []).filter(k => k.startsWith('FMT')).map(k => k.split('_')[0]))] : String(testKey || '').split(',').map(k => k.trim()).filter(Boolean);
  const numeric = value => value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
  const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const profileMap = new Map((data?.profiles || []).map(p => [String(p.ROLL_KEY), p]));
  const buckets = new Map(centreBoard.map(c => [c.code, []]));
  const seen = new Set();
  for (const doc of data?.tests || []) {
    const profile = profileMap.get(String(doc.ROLL_KEY));
    if (!profile || !buckets.has(profile.centerCode) || seen.has(String(doc.ROLL_KEY))) continue;
    seen.add(String(doc.ROLL_KEY));
    const values = {};
    for (const subject of [...subjects, 'Total']) {
      for (const suffix of ['', '_Attempted', '_Accuracy']) {
        const samples = keys.map(key => {
          const column = Object.keys(doc).find(col => {
            const meta = parseTestColumn(col);
            const normalized = meta.subject.replace(/^Mathematics|^Maths/, 'Math');
            return meta.testName === key && normalized === subject + suffix;
          });
          return column ? numeric(doc[column]) : null;
        }).filter(v => v !== null);
        values[subject + suffix] = mean(samples);
      }
    }
    // Derive only totals supported by complete subject records.
    if (values.Total === null && subjects.every(sub => values[sub] !== null)) values.Total = subjects.reduce((sum, sub) => sum + values[sub], 0);
    if (values.Total === null) continue;
    if (values.Total_Attempted === null && subjects.every(sub => values[sub + '_Attempted'] !== null)) {
      values.Total_Attempted = subjects.reduce((sum, sub) => sum + values[sub + '_Attempted'], 0);
    }
    if (values.Total_Accuracy === null && values.Total_Attempted > 0 && subjects.every(sub => values[sub + '_Attempted'] !== null && values[sub + '_Accuracy'] !== null)) {
      values.Total_Accuracy = subjects.reduce((sum, sub) => sum + values[sub + '_Attempted'] * values[sub + '_Accuracy'], 0) / values.Total_Attempted;
    }
    buckets.get(profile.centerCode).push(values);
  }
  const aggregate = students => Object.fromEntries([...subjects, 'Total'].flatMap(sub => ['', '_Attempted', '_Accuracy'].map(suffix => {
    const key = sub + suffix;
    return [key, mean(students.map(s => s[key]).filter(v => v !== null))];
  })));
  const rows = [...centreBoard].sort((a, b) => b.avg - a.avg || a.code.localeCompare(b.code)).map((centre, index) => ({
    rank: index + 1, code: centre.code, appeared: centre.tested || 0, qualified: centre.qualifiedCount || 0,
    ...aggregate(buckets.get(centre.code)), Total: centre.avg,
  }));
  for (const subject of subjects) {
    const sorted = rows.filter(row => row[subject] !== null).sort((a, b) => b[subject] - a[subject] || a.code.localeCompare(b.code));
    sorted.forEach((row, index) => { row[subject + '_Rank'] = index + 1; });
  }
  const appeared = rows.reduce((sum, row) => sum + row.appeared, 0);
  const overall = { code: 'OVERALL', appeared, qualified: rows.reduce((sum, row) => sum + row.qualified, 0),
    ...aggregate([...buckets.values()].flat()),
    Total: appeared ? rows.reduce((sum, row) => sum + row.Total * row.appeared, 0) / appeared : null };
  const safeRows = clearAdvancedFallback([...rows, overall], stream, getExamScope().branch);
  return { subjects, rows: safeRows.slice(0, -1), overall: safeRows.at(-1) };
}

export function QualificationSummaryPopup({ data, centreBoard, testKey, stream, onClose, summary }) {
  const base = useMemo(() => summary || buildQualificationSummary(data, centreBoard, testKey, stream), [summary, data, centreBoard, testKey, stream]);
  const [rawMetrics, setRawMetrics] = useState(null);
  const [metricsError, setMetricsError] = useState('');
  const [contentBounds, setContentBounds] = useState({ left: 0, top: 80 });
  useEffect(() => {
    let cancelled = false;
    setRawMetrics(null); setMetricsError('');
    fetchQualificationMetrics(testKey, stream)
      .then(result => { if (!cancelled) setRawMetrics(result); })
      .catch(error => { if (!cancelled) setMetricsError(error.message || 'Unable to load attempt and accuracy data.'); });
    return () => { cancelled = true; };
  }, [testKey, stream]);
  useEffect(() => {
    const updateBounds = () => {
      const sidebar = document.querySelector('.sidebar')?.getBoundingClientRect();
      const header = document.querySelector('.dashboard-page > .page-header')?.getBoundingClientRect();
      const left = sidebar && sidebar.width > 0 && sidebar.right > 0 && sidebar.left < window.innerWidth ? Math.max(0, sidebar.right) : 0;
      setContentBounds({ left, top: Math.max(0, Math.min(header?.bottom || 80, window.innerHeight / 3)) });
    };
    updateBounds();
    window.addEventListener('resize', updateBounds);
    const observer = new ResizeObserver(updateBounds);
    for (const selector of ['.sidebar', '.dashboard-page > .page-header']) {
      const element = document.querySelector(selector);
      if (element) observer.observe(element);
    }
    return () => { window.removeEventListener('resize', updateBounds); observer.disconnect(); };
  }, []);
  const subjects = base.subjects;
  const rows = base.rows.map(row => ({ ...row, ...(rawMetrics?.centres?.[row.code] || {}) }));
  const overall = { ...base.overall, ...(rawMetrics?.overall || {}) };
  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const groups = [...subjects, 'Total'];
  const metrics = sub => sub === 'Total' ? ['_Attempted', '_Accuracy', ''] : ['_Attempted', '_Accuracy', '', '_Rank'];
  const metricTitle = suffix => suffix === '_Attempted' ? 'Attempt' : suffix === '_Accuracy' ? 'Accu %' : suffix === '_Rank' ? 'Rank' : 'Avg';
  const displaySubject = sub => sub === 'Math' ? 'Mathematics' : sub;
  const exportSummary = () => {
    const top = ['Rank', 'Centres', 'Appeared', stream === 'NEET' ? 'MBBS' : 'Qualified'];
    const bottom = ['', '', '', ''];
    const merges = [0, 1, 2, 3].map(c => ({ s: { r: 0, c }, e: { r: 1, c } }));
    for (const sub of groups) {
      const start = top.length;
      metrics(sub).forEach((suffix, i) => { top.push(i === 0 ? displaySubject(sub) : ''); bottom.push(metricTitle(suffix)); });
      merges.push({ s: { r: 0, c: start }, e: { r: 0, c: top.length - 1 } });
    }
    const sheet = XLSX.utils.aoa_to_sheet([top, bottom, ...[...rows, overall].map(row => [
      row.rank ?? '', row.code, row.appeared, row.qualified,
      ...groups.flatMap(sub => metrics(sub).map(suffix => row[sub + suffix] ?? null)),
    ])]);
    sheet['!merges'] = merges;
    sheet['!cols'] = top.map((_, index) => ({ wch: index === 1 ? 14 : 11 }));
    for (const [address, cell] of Object.entries(sheet)) {
      if (address.startsWith('!') || cell.t !== 'n') continue;
      const pos = XLSX.utils.decode_cell(address);
      if (pos.r >= 2 && pos.c >= 4 && bottom[pos.c] !== 'Rank') cell.z = '0.0';
    }
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Centre Summary');
    XLSX.writeFile(workbook, ('Qualification_' + testKey).replace(/[^a-zA-Z0-9_-]/g, '_') + '.xlsx');
  };
  const cellStyle = { border: '1px solid rgba(148,163,184,0.45)', padding: '7px 10px', textAlign: 'center', whiteSpace: 'nowrap' };
  return createPortal(
    <div style={{ position: 'fixed', left: contentBounds.left, top: contentBounds.top, right: 0, bottom: 0, zIndex: 1200, padding: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15,23,42,0.22)' }} onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="qualification-summary-title" onClick={event => event.stopPropagation()} style={{ width: '100%', minWidth: 0, maxWidth: 1600, maxHeight: '100%', display: 'flex', flexDirection: 'column', padding: 20, borderRadius: 20, background: 'rgba(255,255,255,0.72)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.8)', boxShadow: '0 20px 60px rgba(15,23,42,0.25)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
          <h2 id="qualification-summary-title" style={{ margin: 0, color: '#1a4fa0', fontSize: 20 }}>Centre Qualification Summary — {testKey}</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary" disabled={!rows.length || !rawMetrics || !!metricsError} onClick={exportSummary}>Export Excel</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>Close</button>
          </div>
        </div>
        {!rawMetrics && !metricsError && <p role="status">Loading attempt and accuracy…</p>}
        {metricsError && <p role="alert" style={{ color: '#b91c1c' }}>{metricsError}</p>}
        <div style={{ overflow: 'auto', minHeight: 0 }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', fontSize: 12 }}>
            <thead style={{ background: 'rgba(26,79,160,0.95)', color: '#fff' }}>
              <tr>{['Rank', 'Centres', 'Appeared', stream === 'NEET' ? 'MBBS' : 'Qualified'].map(title => <th key={title} rowSpan={2} style={cellStyle}>{title}</th>)}{groups.map(sub => <th key={sub} colSpan={metrics(sub).length} style={cellStyle}>{displaySubject(sub)}</th>)}</tr>
              <tr>{groups.flatMap(sub => metrics(sub).map(suffix => <th key={sub + suffix} style={cellStyle}>{metricTitle(suffix)}</th>))}</tr>
            </thead>
            <tbody>{[...rows, overall].map(row => <tr key={row.code} style={{ background: row.code === 'OVERALL' ? 'rgba(26,79,160,0.9)' : 'rgba(255,255,255,0.3)', color: row.code === 'OVERALL' ? '#fff' : '#1e293b', fontWeight: row.code === 'OVERALL' ? 800 : 500 }}>
              <td style={cellStyle}>{row.rank ?? ''}</td><td style={cellStyle}>{row.code}</td><td style={cellStyle}>{row.appeared}</td><td style={cellStyle}>{row.qualified}</td>
              {groups.flatMap(sub => metrics(sub).map(suffix => <td key={sub + suffix} style={cellStyle}>{suffix === '_Rank' ? row[sub + suffix] ?? '—' : formatOneDecimal(row[sub + suffix])}</td>))}
            </tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>, document.body
  );
}

export default function InsightsDashboard({ testInsights, data, overview, topRanked, bottomRanked, centreBoard, selectedTestKey, onViewStudent, onViewCentre, onActiveCentresClick, onTotalStudentsClick, onStudentRankingClick, testOptions, onTestKeyChange, stream = 'JEE', branch = 'MAIN' }) {
  const currentStream = data?.profiles?.[0]?.stream || 'JEE';
  const dynamicMaxScore = testInsights?.cutoffs?.[currentStream]?.maxTotal || (currentStream === 'NEET' ? 720 : 360);

    const [showRankingModal, setShowRankingModal] = useState(false);
  const [showQualRankingModal, setShowQualRankingModal] = useState(false);
  const [showQualificationSummary, setShowQualificationSummary] = useState(false);
  const [modalError, setModalError] = useState('');
  const [modalTestKey, setModalTestKey] = useState(selectedTestKey || '');
  const [modalCentreBoard, setModalCentreBoard] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Sync modalTestKey when modal opens or selectedTestKey changes from parent
  useEffect(() => {
    setModalTestKey(selectedTestKey || '');
    // Don't null out modalCentreBoard here - let it keep showing old data until new fetch completes
  }, [selectedTestKey]);

  // Fetch leaderboard for the modal's local test key (only changes the chart inside the modal)
  useEffect(() => {
    if (!(showRankingModal || showQualRankingModal) || !modalTestKey || modalTestKey === 'Multiple Tests') {
      setModalCentreBoard(null);
      setModalLoading(false);
      setModalError('');
      return;
    }
    let cancelled = false;
    setModalLoading(true);
    setModalError('');
    setModalCentreBoard([]);
    fetchCentreLeaderboard(null, modalTestKey, stream)
      .then((res) => {
        if (!cancelled) {
          // API returns array directly
          setModalCentreBoard(Array.isArray(res) ? res : (res?.centreRankings || []));
          setModalLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setModalCentreBoard([]);
          setModalError('Unable to load this test. Please select it again or reopen the chart.');
          setModalLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [showRankingModal, showQualRankingModal, modalTestKey, stream, branch]);
  const [showSubjectRankingModal, setShowSubjectRankingModal] = useState(false);
  const [selectedModalSubject, setSelectedModalSubject] = useState('');
  const dashSubjects = testInsights?.subjects || ['Physics', 'Chemistry', 'Math'];
  const [activeStudentBar, setActiveStudentBar] = useState(null);
  const [shouldAnimate, setShouldAnimate] = useState(true);
  const [activeRadialIndex, setActiveRadialIndex] = useState(null);
  const [showBottom5Qual, setShowBottom5Qual] = useState(false);
  const [showBottom5Student, setShowBottom5Student] = useState(false);
  useEffect(() => { setShouldAnimate(true); const t = setTimeout(() => setShouldAnimate(false), 2500); return () => clearTimeout(t); }, [showBottom5Qual, selectedTestKey]);
  const [lowScoreSelection, setLowScoreSelection] = useState(null);
  useEffect(() => { setLowScoreSelection(null); }, [selectedTestKey, stream, branch]);
  const profiles = data?.profiles || [];
  const tests    = data?.tests    || [];

  
  const renderLowScorersCount = (insights) => {
    const subjects = Object.keys(insights?.notQualifiedBySubject || {});
    return (
      <div className="card" style={{ padding: '20px 10px', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflowX: 'hidden' }}>
        <SectionTitle Icon={AlertTriangle} color="#2563eb"><span style={{ fontSize: 11 }}>STUDENT NO. SUBJECTWISE MARKS &lt;={stream === 'NEET' ? 100 : stream === 'JEE' && branch === 'ADVANCED' ? 15 : 30}</span></SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, subjects.length)}, 1fr)`, gap: 4, flex: 1 }}>
          {subjects.map((sub) => (
            <div key={sub} style={{ background: 'rgba(248, 250, 252, 0.65)', borderRadius: 8, padding: '6px 4px', minWidth: 0 }}>
              <div style={{ fontWeight: 800, marginBottom: 6, color: '#1e293b', fontSize: 12, textAlign: 'center' }}>{sub.toUpperCase() === 'CHEMISTRY' ? 'CHEM' : sub.toUpperCase() === 'BIOLOGY' ? 'BIO' : sub.toUpperCase() === 'BOTANY' ? 'BOT' : sub.toUpperCase() === 'ZOOLOGY' ? 'ZOO' : sub.toUpperCase()}</div>
              <ul className="custom-scrollbar" style={{ margin: 0, paddingLeft: 4, fontSize: 10, lineHeight: 1.7, maxHeight: 130, overflowY: 'auto', paddingRight: 4 }}>
                {Object.entries((insights.notQualifiedBySubject || {})[sub] || {})
                  .filter(([, n]) => n > 0)
                  .sort((a, b) => b[1] - a[1])
                  .map(([code, n]) => (
                    <li 
                      key={code} 
                      onClick={() => onViewCentre && onViewCentre(code)}
                      style={{ color: '#1e293b', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline transparent', transition: 'text-decoration 0.2s', display: 'flex', justifyContent: 'space-between', gap: 4 }}
                      onMouseEnter={(e) => e.target.style.textDecoration = 'underline'}
                      onMouseLeave={(e) => e.target.style.textDecoration = 'underline transparent'}
                    >
                      <span style={{ color: '#1e293b' }}>{code}</span>
                      <button type="button" aria-label={`View ${n} students in ${code} for ${sub}`} onClick={(e) => { e.stopPropagation(); setLowScoreSelection({ code, subject: sub }); }} style={{ color: '#f97316', fontWeight: 700, border: 0, background: 'transparent', padding: 0, font: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}>{n}</button>
                    </li>
                  ))}
                {!Object.values((insights.notQualifiedBySubject || {})[sub] || {}).some((n) => n > 0) && (
                  <li style={{ color: '#94a3b8' }}>None</li>
                )}
              </ul>
            </div>
          ))}
          {subjects.length === 0 && (
             <div style={{ color:'#94a3b8', fontSize:13, padding:'20px 0', textAlign:'center', gridColumn:'1/-1' }}>No marks data available</div>
          )}
        </div>
      </div>
    );
  };

  const renderStudentChart = (students, title, icon, color, fixedMax = false) => {
    const isTop = title.includes('TOP');
    return (
        <div className="card" onClick={() => onStudentRankingClick && onStudentRankingClick(isTop ? 'top' : 'bottom')} style={{ padding: 20, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', flex: 1, minWidth: 0, cursor: 'pointer', position: 'relative' }} title={`Click to view full ${isTop ? 'Top' : 'Bottom'} Student Rankings`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <SectionTitle Icon={icon} color={color}>{title}</SectionTitle>
            <div style={{ position: 'absolute', top: 8, right: 6, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 10, alignItems: 'flex-end' }}>
              <div 
                onClick={(e) => { e.stopPropagation(); onStudentRankingClick && onStudentRankingClick(isTop ? 'top' : 'bottom'); }}
                className="flip-button-3d" style={{ padding: '0 8px', fontSize: 10, width: 'auto', height: 24, borderRadius: 12, whiteSpace: 'nowrap', minHeight: 0 }}
                title="View Full List"
              >
                View 15
              </div>
              <div 
                onClick={(e) => { e.stopPropagation(); setShowBottom5Student(prev => !prev); }}
                className="flip-button-3d" style={{ padding: 0, width: 24, height: 24, minHeight: 0 }}
                title={`Flip to ${isTop ? 'Bottom' : 'Top'} 5`}
              >
                <Repeat size={12} color="#64748b" />
              </div>
            </div>
          </div>
          {students.length === 0
            ? <div style={{ color:'#94a3b8', fontSize:13, padding:'20px 0', textAlign:'center' }}>Select a test to see rankings</div>
            : (() => {
                const chartData = students.map(s => {
                   let nameSplit = (s.name || s.roll || '—').split(' ');
                   let shortName = nameSplit[0].substring(0, 12); // truncate to 12 chars
                   if (shortName.length < 3 && nameSplit.length > 1) {
                       shortName += ' ' + nameSplit[1].substring(0, 5);
                   }
                   const centre = s.center || '';
                   const label = centre ? `${shortName} (${centre})` : shortName;
                   
                   let d = { studentId: s.roll || s.id, name: label, total: s.marks ?? s.score };
                   ['Physics','Chemistry','Math','Mathematics','Biology','Botany','Zoology'].forEach(sub => {
                       d[sub] = 0;
                       d[`${sub}_orig`] = 0;
                   });
                   if (s.rawScores) {
                      ['Physics','Chemistry','Math','Mathematics','Biology','Botany','Zoology'].forEach(sub => {
                          const keys = Object.keys(s.rawScores);
                          let matchedKey = null;
                          if (selectedTestKey && selectedTestKey !== 'Multiple Tests') {
                             matchedKey = keys.find(k => k === `${selectedTestKey}_${sub}` || k === `${selectedTestKey}_${sub.toUpperCase()}` || k === `${selectedTestKey}_${sub.toLowerCase()}`);
                          }
                          if (!matchedKey) {
                             matchedKey = keys.find(k => k === sub || k.toLowerCase().endsWith('_' + sub.toLowerCase()) || (sub === 'Botany' && k.toLowerCase().endsWith('_botnay')));
                          }
                          if (matchedKey && !isNaN(Number(s.rawScores[matchedKey]))) {
                             let val = Number(s.rawScores[matchedKey]);
                             d[sub] = Math.abs(val); // Always positive for linear right-stacking
                             d[`${sub}_orig`] = val; // Store original for label
                          }
                      });
                   }
                   return d;
                });
                
                const maxTotal = Math.max(1, ...chartData.map(d => {
                  const sumAbs = ['Physics','Chemistry','Math','Mathematics','Biology','Botany','Zoology'].reduce((sum, sub) => sum + (Number(d[sub]) || 0), 0);
                  return Math.max(Number(d.total) || 0, sumAbs);
                }));
                const renderCustomTick = (props) => {
                  const { x, y, payload } = props;
                  const nameParts = payload.value.split(' (');
                  const name = nameParts[0];
                  const extra = nameParts.length > 1 ? '(' + nameParts[1] : '';
                  const studentData = chartData.find(d => d.name === payload.value);
                  const total = studentData?.total || '';
                  const studentId = studentData?.studentId;
                  return (
                    <g transform={`translate(${x},${y})`} onClick={() => { if(onViewStudent && studentId) onViewStudent(studentId); }} style={{ cursor: 'pointer' }}>
                      <rect x={-90} y={-15} width={90} height={30} fill="transparent" />
                      <text x={-5} y={-4} textAnchor="end" fill="#1e293b" fontSize={8.5} fontWeight={900} letterSpacing="0.5px">{name} {extra}</text>
                      <text x={-5} y={9} textAnchor="end" fill="#1e293b" fontSize={11} fontWeight={900} letterSpacing="0.5px">{total}</text>
                    </g>
                  );
                };
                
                return (
                  <div style={{ height: 180, width: '100%', marginTop: 8 }}>
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart 
                        data={chartData} 
                        layout="vertical" 
                        margin={{ top: 10, right: 5, left: 0, bottom: 5 }} 
                        
                        onClick={(e) => {
                          if (e && e.activePayload && e.activePayload.length > 0 && e.activePayload[0].payload.studentId) {
                            if (onViewStudent) onViewStudent(e.activePayload[0].payload.studentId);
                          }
                        }}
                        style={{ cursor: 'pointer', overflow: 'visible' }}
                      >
                        <defs>
                          <linearGradient id="bar3D" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ffffff" stopOpacity={0.5} />
                            <stop offset="30%" stopColor="#ffffff" stopOpacity={0.1} />
                            <stop offset="100%" stopColor="#000000" stopOpacity={0.2} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f1f5f9" />
                        <XAxis type="number" domain={[0, maxTotal]} allowDataOverflow={true} axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8'}} hide={true} />
                        <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={renderCustomTick} interval={0} width={110} />

                        <Bar shape={(props) => renderStudentBarShape(props, "Physics", title, activeStudentBar)} onMouseEnter={(_, index) => setActiveStudentBar({chartId: title, index, dataKey: "Physics"})} onMouseLeave={() => setActiveStudentBar(null)} dataKey="Physics" stackId="a" fill="#3b82f6" barSize={24} isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out" onClick={(data) => onViewStudent && onViewStudent(data.studentId)} style={{ cursor: 'pointer' }}>
                          <LabelList dataKey="Physics_orig" content={(props) => <CustomBarLabel {...props} prefix="P" />} />
                        </Bar>
                        <Bar shape={(props) => renderStudentBarShape(props, "Chemistry", title, activeStudentBar)} onMouseEnter={(_, index) => setActiveStudentBar({chartId: title, index, dataKey: "Chemistry"})} onMouseLeave={() => setActiveStudentBar(null)} dataKey="Chemistry" stackId="a" fill="#8b5cf6" barSize={24} isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out" onClick={(data) => onViewStudent && onViewStudent(data.studentId)} style={{ cursor: 'pointer' }}>
                          <LabelList dataKey="Chemistry_orig" content={(props) => <CustomBarLabel {...props} prefix="C" />} />
                        </Bar>
                        <Bar shape={(props) => renderStudentBarShape(props, "Math", title, activeStudentBar)} onMouseEnter={(_, index) => setActiveStudentBar({chartId: title, index, dataKey: "Math"})} onMouseLeave={() => setActiveStudentBar(null)} dataKey="Math" stackId="a" fill="#0ea5e9" barSize={24} isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out" onClick={(data) => onViewStudent && onViewStudent(data.studentId)} style={{ cursor: 'pointer' }}>
                          <LabelList dataKey="Math_orig" content={(props) => <CustomBarLabel {...props} prefix="M" />} />
                        </Bar>
                        <Bar shape={(props) => renderStudentBarShape(props, "Mathematics", title, activeStudentBar)} onMouseEnter={(_, index) => setActiveStudentBar({chartId: title, index, dataKey: "Mathematics"})} onMouseLeave={() => setActiveStudentBar(null)} dataKey="Mathematics" stackId="a" fill="#0ea5e9" barSize={24} isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out" onClick={(data) => onViewStudent && onViewStudent(data.studentId)} style={{ cursor: 'pointer' }}>
                          <LabelList dataKey="Mathematics_orig" content={(props) => <CustomBarLabel {...props} prefix="M" />} />
                        </Bar>
                        <Bar shape={(props) => renderStudentBarShape(props, "Botany", title, activeStudentBar)} onMouseEnter={(_, index) => setActiveStudentBar({chartId: title, index, dataKey: "Botany"})} onMouseLeave={() => setActiveStudentBar(null)} dataKey="Botany" stackId="a" fill="#fbbf24" barSize={24} isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out" onClick={(data) => onViewStudent && onViewStudent(data.studentId)} style={{ cursor: 'pointer' }}>
                          <LabelList dataKey="Botany_orig" content={(props) => <CustomBarLabel {...props} prefix="B" />} />
                        </Bar>
<Bar shape={(props) => renderStudentBarShape(props, "Zoology", title, activeStudentBar)} onMouseEnter={(_, index) => setActiveStudentBar({chartId: title, index, dataKey: "Zoology"})} onMouseLeave={() => setActiveStudentBar(null)} dataKey="Zoology" stackId="a" fill="#34d399" barSize={24} isAnimationActive={shouldAnimate} animationDuration={2000} animationEasing="ease-out" onClick={(data) => onViewStudent && onViewStudent(data.studentId)} style={{ cursor: 'pointer' }}>
                          <LabelList dataKey="Zoology_orig" content={(props) => <CustomBarLabel {...props} prefix="Z" />} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                );
              })()
          }
        </div>
    );
  };

  const totalStudents = profiles.length;
  const jeeCount      = profiles.filter(p => (p.stream||'JEE') === 'JEE').length;
  const neetCount     = profiles.filter(p => p.stream === 'NEET').length;
  const totalCentres  = new Set(profiles.map(p => p.centerCode).filter(Boolean)).size;

  const maleCount   = profiles.filter(p => ['M','Male','MALE'].includes((p.GENDER||'').trim())).length;
  const femaleCount = profiles.filter(p => ['F','Female','FEMALE'].includes((p.GENDER||'').trim())).length;

  const catMap = {};
  profiles.forEach(p => { const c=(p.CATEGORY||'Unknown').trim().toUpperCase(); catMap[c]=(catMap[c]||0)+1; });
  const catEntries = Object.entries(catMap).sort((a,b) => b[1]-a[1]).slice(0,6);

  const stateMap = {};
  profiles.forEach(p => { const s=(p.STATE||'').trim(); if(s) stateMap[s]=(stateMap[s]||0)+1; });
  const topStates = Object.entries(stateMap).sort((a,b) => b[1]-a[1]).slice(0,5);

  const redFlagCentres = centreBoard.filter(c => c.avg < 100 || (c.qualRate??0) < 80);
  const healthyCentres = centreBoard.filter(c => c.avg >= 100 && (c.qualRate??0) >= 80);

  const top5    = (topRanked    || []).slice(0,5);
  const bottom5 = (bottomRanked || []).slice(0,5);

  const totalAppeared  = centreBoard.reduce((s,c) => s+(c.tested||0), 0);
  const totalQualified = centreBoard.reduce((s,c) => s+(c.qualifiedCount||0), 0);
  const qualRate       = totalAppeared ? pct(totalQualified,totalAppeared) : null;
  // Weight each centre average by its number of recorded test scores.
  const avgScore       = totalAppeared ? centreBoard.reduce((sum, c) => sum + (c.avg || 0) * (c.tested || 0), 0) / totalAppeared : null;
  const topCentre      = [...centreBoard].sort((a,b) => (b.avg||0)-(a.avg||0))[0];

  if (!data || totalStudents === 0) return (
    <div style={{ padding:40, textAlign:'center', color:'#94a3b8', fontSize:14 }}>Loading insights…</div>
  );

  return (
    <div className="pragati-insights" style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <style>{`
        /* Compact 3D shadows fade into the row gaps without clipped edges. */
        .pragati-insights .insights-fit-viewport .card,
        .pragati-insights .insights-fit-viewport .card:hover {
          box-shadow: 0 7px 12px -5px rgba(15, 23, 42, 0.24), 0 2px 4px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
        }
        @media (min-width: 901px) {
          .pragati-insights { width: 100%; min-width: 0; }
          .pragati-insights .insights-grid > * { min-width: 0; }
          .dashboard-page:has(.pragati-insights) > .page-header > div:has(h1),
          .dashboard-page:has(.pragati-insights) > .page-header > div:has(h1) > div {
            flex-wrap: wrap; min-width: 0; max-width: 100%;
          }
          .pragati-insights .insights-section-title > div:first-child {
            white-space: normal !important;
          }
        }
        @media (max-width: 900px) {
          .pragati-insights { min-width: 0; width: 100%; }
          /* Two full-size cards per row, uniformly fitted to the phone width. */
          .pragati-insights .insights-kpis,
          .pragati-insights .insights-grid {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          }
          .pragati-insights .insights-grid > * { min-width: 0; }

          /* iOS must scale text with the cards instead of enlarging it again. */
          .pragati-insights .insights-kpis,
          .pragati-insights .insights-kpis *,
          .pragati-insights .insights-grid,
          .pragati-insights .insights-grid * {
            -webkit-text-size-adjust: none;
            text-size-adjust: none;
          }
          .pragati-insights .insights-kpis .card,
          .pragati-insights .insights-grid .card {
            position: relative;
            padding-top: 40px !important;
            min-width: 0;
          }
          .pragati-insights .insights-section-title > div:first-child,
          .pragati-insights .insights-grid > .card > div:first-child > div {
            white-space: normal !important;
            overflow-wrap: anywhere;
          }
          /* Subject chart actions sit above their heading, not on the plot. */
          .pragati-insights .insights-grid > .card > div:first-child > div:has(> .flip-button-3d) {
            top: -32px !important;
          }
          .dashboard-page:has(.pragati-insights) > .page-header > div:has(h1) {
            flex-wrap: wrap;
            min-width: 0;
            width: 100%;
          }
          .dashboard-page:has(.pragati-insights) > .page-header h1 {
            flex-basis: 100%;
            word-break: normal;
          }
          .dashboard-page:has(.pragati-insights) > .page-header > div:has(h1) > div {
            flex-wrap: wrap;
            max-width: 100%;
          }
        }
      `}</style>


      {/* ── KPI Cards ── */}
      <FittedDashboardRow className="insights-kpis" style={{ display:'flex', gap:14, flexWrap:'wrap' }}>
        <KpiCard icon={Users}    value={totalStudents} label="TOTAL STUDENT" onClick={onTotalStudentsClick}
           progressBar={{ value: totalQualified, max: totalStudents, color: '#3b82f6', tooltipText: stream === 'NEET' ? 'MBBS / Total Student' : 'Qualified / Total Student' }}
           bg="#f0f5ff" color="#1a4fa0"/>
        <KpiCard icon={BarChart3} value={centreBoard.length} label="ACTIVE CENTRE" onClick={onActiveCentresClick}
          footer={<ResultWorkbook stream={stream} branch={branch} testKey={selectedTestKey} compact />}
          progressBar={{ value: centreBoard.length - redFlagCentres.length, max: centreBoard.length, color: '#3b82f6', tooltipText: 'OK Centres / Total Centres' }}
          bg="#f0f5ff" color="#1a4fa0"/>
        <KpiCard 
          icon={Award}    
          value={qualRate !== null ? `${formatOneDecimal(qualRate)}%` : '—'} 
          label={stream === 'NEET' ? "CSRL MBBS" : "CSRL QUALIFICATION"}
          labelFontSize={12}
          onClick={() => setShowQualificationSummary(true)}
          summaryAction={{ onClick: () => setShowQualificationSummary(true) }}
          signal={{
            color: qualRate == null || !totalAppeared ? '#94a3b8' : qualRate >= (stream === 'NEET' ? 50 : branch === 'ADVANCED' ? 60 : 80) ? '#2563eb' : '#f97316',
            label: qualRate == null || !totalAppeared ? 'No qualification data' : `${formatOneDecimal(qualRate)}% qualified — ${qualRate >= (stream === 'NEET' ? 50 : branch === 'ADVANCED' ? 60 : 80) ? 'at or above' : 'below'} ${stream === 'NEET' ? 50 : branch === 'ADVANCED' ? 60 : 80}% target`
          }}
          progressBar={{ value: totalQualified, max: totalAppeared, color: '#3b82f6', tooltipText: stream === 'NEET' ? 'MBBS / Appeared' : 'Qualified / Appeared' }}
          bg="#f0f5ff" 
          color="#1a4fa0"
        />
        <KpiCard icon={Target}   value={avgScore !== null ? formatOneDecimal(avgScore) : '—'}
          label={`Avg Score (${selectedTestKey||'Latest'})`}
          progressBar={branch === 'ADVANCED' ? undefined : { value: avgScore || 0, hideDetails: true, displayValue: avgScore !== null ? formatOneDecimal(avgScore) : '—', max: dynamicMaxScore, color: '#3b82f6', tooltipText: `Avg / Max(${dynamicMaxScore})` }}
          sub={topCentre ? `Best: ${topCentre.code} (${formatOneDecimal(topCentre.avg)})` : ''} bg="#f0f5ff" color="#1a4fa0"/>
      </FittedDashboardRow>

      {/* ── Main Dashboard Layout ── */}
      <FittedDashboardRow className="insights-grid" style={{ display: 'grid', gridTemplateColumns: centreBoard.length > 0 ? 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)' : '1fr', columnGap: 20, rowGap: 20 }}>
        {/* Left Column: Stacked Students & Centres */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        
      {/* Stacked Top 10 Centres ── */}
      {centreBoard.length > 0 && (() => {
        const sorted = [...centreBoard].sort((a,b) => (b.avg||0)-(a.avg||0)).map(c => ({...c, equalSlice: 1}));
        return (
            <div className="card" style={{ padding: 20, cursor: 'pointer' }} onClick={() => setShowRankingModal(true)} title="Click to view full Centre Ranking Average Score">
              
              {(() => {
                const topCentres = sorted.slice(0,5).map((c,i) => ({...c, rank: i+1}));
                const bottomCentres = sorted.length > 5 ? sorted.slice(-5).map((c,i) => ({...c, rank: sorted.length - 5 + i + 1})) : [];
                
                const renderCard = (c, isBottom = false) => {
                  const isAlert = c.avg < 100 || (c.qualRate??0) <= 80;
                  const medals = {1:'🥇',2:'🥈',3:'🥉'};
                  const rankDisplay = medals[c.rank] || `${c.rank}`;
                  
                  // Gauge chart calculations
                  const score = formatOneDecimal(c.avg);
                  const maxScore = dynamicMaxScore || 720;
                  const percentage = Math.min(100, Math.max(0, (score / maxScore) * 100));
                  const strokeWidth = 10;
                  const radius = 40;
                  const circumference = Math.PI * radius;
                  const dashoffset = circumference - (percentage / 100) * circumference;
                  
                  // Vibrant colors
                  const color = isBottom ? '#f97316' : '#2563eb';
                  const bg = '#e2e8f080';

                  return (
                    <div key={c.code} style={{ padding:'6px 2px 4px 2px', borderRadius:10, textAlign:'center',
                      background: '#fff',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                      cursor: onViewCentre ? 'pointer' : 'default',
                      display: 'flex', flexDirection: 'column', alignItems: 'center' }}
                      onClick={() => onViewCentre && onViewCentre(c.code)}
                      onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.06)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)'; }}
                    >
                      <div style={{ position: 'relative', width: '100%', maxWidth: '60px', aspectRatio: '2/1', marginBottom: '4px' }}>
                        <svg viewBox="0 0 100 50" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
                          {/* Background Arc */}
                          <path
                            d={`M 10 45 A ${radius} ${radius} 0 0 1 90 45`}
                            fill="none"
                            stroke={bg}
                            strokeWidth={strokeWidth}
                            strokeLinecap="round"
                          />
                          {/* Value Arc (with glow filter) */}
                          <defs>
                            <filter id={`glow-${c.code}`} x="-20%" y="-20%" width="140%" height="140%">
                              <feGaussianBlur stdDeviation="3" result="blur" />
                              <feComposite in="SourceGraphic" in2="blur" operator="over" />
                            </filter>
                          </defs>
                          <path
                            d={`M 10 45 A ${radius} ${radius} 0 0 1 90 45`}
                            fill="none"
                            stroke={color}
                            strokeWidth={strokeWidth}
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={dashoffset}
                            filter={`url(#glow-${c.code})`}
                            style={{ animation: `drawArc-${c.code} 2s ease-out forwards` }}
                          />
                        </svg>
                        <style>{`
                          @keyframes drawArc-${c.code} {
                            from { stroke-dashoffset: ${circumference}; }
                            to { stroke-dashoffset: ${dashoffset}; }
                          }
                        `}</style>
                        <div style={{ position: 'absolute', bottom: '-4px', left: 0, width: '100%', textAlign: 'center', fontSize: '13px', fontWeight: 800, color: color, letterSpacing: '-0.5px' }}>
                          {score}
                        </div>
                      </div>
                      

                      <div style={{ fontSize:10, fontWeight:900, color: '#334155', display: 'flex', alignItems: 'center', gap: 2, letterSpacing: '0.5px', textShadow: '1px 1px 0px rgba(37,99,235,0.3)' }}>
                        {medals[c.rank] && <span style={{fontSize:10, textShadow:'none'}}>{medals[c.rank]}</span>} {c.code}
                      </div>
                    </div>
                  );
                };

                return (
                  <div key={selectedTestKey} style={{ position: 'relative' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <SectionTitle Icon={Star} color="#2563eb">TOP 5 CENTRE - AVG SCORE</SectionTitle>
                      <div style={{ position: 'absolute', top: -4, right: -8, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 10, alignItems: 'flex-end' }}>
                        <div 
                          onClick={(e) => { e.stopPropagation(); setShowRankingModal(true); }}
                          className="flip-button-3d" style={{ padding: '0 8px', fontSize: 10, width: 'auto', height: 24, borderRadius: 12, whiteSpace: 'nowrap', minHeight: 0 }}
                          title="View Full List"
                        >
                          View All
                        </div>
                      </div>
                    </div>
                    <div className="insights-centre-badges" style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:2, marginBottom: bottomCentres.length > 0 ? 32 : 0 }}>
                      {topCentres.map(c => renderCard(c, false))}
                    </div>
                    
                    {bottomCentres.length > 0 && (
                      <div style={{ marginTop: 8 }}>
                        <SectionTitle Icon={Star} color="#2563eb">BOTTOM 5 CENTRE - AVG SCORE</SectionTitle>
                        <div className="insights-centre-badges" style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:2 }}>
                          {bottomCentres.map(c => renderCard(c, true))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })()}


        </div> {/* Close Stacked Left Column */}
            
        {/* Middle Column: Radial Progress Chart (3D Flip Card) */}
        <div className="insights-flip" style={{ perspective: 1000, height: '100%' }}>
          <div style={{
            position: 'relative', width: '100%', height: '100%',
            transition: 'transform 1.2s ease-in-out',
            transformStyle: 'preserve-3d',
            transform: showBottom5Qual ? 'rotateY(180deg)' : 'rotateY(0deg)'
          }}>
            {/* Front Side */}
            <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden' }}>
              <div className="card" onClick={() => setShowQualRankingModal(true)} style={{ padding: 20, cursor: 'pointer', display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <SectionTitle Icon={PieChartIcon} color="#2563eb">{stream === 'NEET' ? 'TOP 5 CENTRE - MBBS %' : 'TOP 5 CENTRE - QUAL %'}</SectionTitle>
                  <div style={{ position: 'absolute', top: 8, right: 6, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 10, alignItems: 'flex-end' }}>
                    <div 
                      onClick={(e) => { e.stopPropagation(); setShowQualRankingModal(true); }}
                      className="flip-button-3d" style={{ padding: '0 8px', fontSize: 10, width: 'auto', height: 24, borderRadius: 12, whiteSpace: 'nowrap', minHeight: 0 }}
                      title="View Full List"
                    >
                      View All
                    </div>
                    <div 
                      onClick={(e) => { e.stopPropagation(); setShowBottom5Qual(true); }}
                      className="flip-button-3d" style={{ padding: 0, width: 24, height: 24, minHeight: 0 }}
                      title="Flip to Bottom 5"
                    >
                      <Repeat size={12} color="#64748b" strokeWidth={2.5} />
                    </div>
                  </div>
                </div>
                <div style={{ flex: 1, minHeight: 180, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                  {(() => {
                    if (!centreBoard || centreBoard.length === 0) return <div>No Data</div>;
                    const sortedByQual = [...centreBoard].sort((a,b) => (b.qualRate||0) - (a.qualRate||0));
                    const top5Qual = sortedByQual.slice(0, 5);
                    const colors = ['#1d4ed8', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd'];
                    const radialData = top5Qual.map((c, i) => ({ name: c.code, value: (c.qualRate || 0), fill: colors[i % colors.length], rank: sortedByQual.findIndex(x => x.code === c.code) + 1 })).reverse();
                    const legendPayload = top5Qual.map((c, i) => ({ value: `${sortedByQual.findIndex(x => x.code === c.code) + 1}. ${c.code}`, type: 'square', color: colors[i % colors.length] }));
                    return (
                      <ResponsiveContainer width="100%" height={180} key={`front-${showBottom5Qual}`}>
                        <RadialBarChart cx="35%" cy="50%" innerRadius="30%" outerRadius="90%" barSize={10} data={radialData} startAngle={90} endAngle={-270}>
                          <defs>
                            <linearGradient id="bar3DVertical" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#ffffff" stopOpacity={0.4} />
                              <stop offset="30%" stopColor="#ffffff" stopOpacity={0.1} />
                              <stop offset="100%" stopColor="#000000" stopOpacity={0.2} />
                            </linearGradient>
                          </defs>
                          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                          <RadialBar isAnimationActive={shouldAnimate} animationBegin={600} animationDuration={2000} animationEasing="ease-out" minAngle={15} background={{ fill: '#f1f5f9' }} clockWise={true} dataKey="value" shape={(props) => renderRadialBarShape(props, activeRadialIndex, onViewCentre, setActiveRadialIndex)} />
                          <Legend layout="vertical" verticalAlign="middle" wrapperStyle={{ right: 0 }} content={(props) => (
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                              {legendPayload.map((entry, index) => (
                                <li key={`item-${index}`} style={{ display: 'flex', alignItems: 'center', marginBottom: 4, fontSize: 11, color: '#1e3a8a', fontWeight: 900, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 1px 3px rgba(30,58,138,0.2)' }}>
                                  <span style={{ width: 8, height: 8, backgroundColor: entry.color, marginRight: 6, display: 'inline-block' }}></span>
                                  {typeof entry.value === 'number' ? formatOneDecimal(entry.value) : entry.value}
                                </li>
                              ))}
                            </ul>
                          )} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Back Side */}
            <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
              <div className="card" onClick={() => setShowQualRankingModal(true)} style={{ padding: 20, cursor: 'pointer', display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <SectionTitle Icon={PieChartIcon} color="#2563eb">{stream === 'NEET' ? 'BOTTOM 5 CENTRE - MBBS %' : 'BOTTOM 5 CENTRE - QUAL %'}</SectionTitle>
                  <div style={{ position: 'absolute', top: 8, right: 6, display: 'flex', flexDirection: 'column', gap: 4, zIndex: 10, alignItems: 'flex-end' }}>
                    <div 
                      onClick={(e) => { e.stopPropagation(); setShowQualRankingModal(true); }}
                      className="flip-button-3d" style={{ padding: '0 8px', fontSize: 10, width: 'auto', height: 24, borderRadius: 12, whiteSpace: 'nowrap', minHeight: 0 }}
                      title="View Full List"
                    >
                      View All
                    </div>
                    <div 
                      onClick={(e) => { e.stopPropagation(); setShowBottom5Qual(false); }}
                      className="flip-button-3d" style={{ padding: 0, width: 24, height: 24, minHeight: 0 }}
                      title="Flip to Top 5"
                    >
                      <Repeat size={12} color="#64748b" strokeWidth={2.5} />
                    </div>
                  </div>
                </div>
                <div style={{ flex: 1, minHeight: 180, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                  {(() => {
                    if (!centreBoard || centreBoard.length === 0) return <div>No Data</div>;
                    const sortedByQual = [...centreBoard].sort((a,b) => (b.qualRate||0) - (a.qualRate||0));
                    const bottom5Qual = sortedByQual.slice(-5);
                    const colors = ["#c2410c", "#ea580c", "#f97316", "#fb923c", "#fdba74"];
                    const radialData = bottom5Qual.map((c, i) => ({ name: c.code, value: (c.qualRate || 0), fill: colors[i % colors.length], rank: sortedByQual.findIndex(x => x.code === c.code) + 1 })).reverse();
                    const legendPayload = bottom5Qual.map((c, i) => ({ value: `${sortedByQual.findIndex(x => x.code === c.code) + 1}. ${c.code}`, type: 'square', color: colors[i % colors.length] }));
                    return (
                      <ResponsiveContainer width="100%" height={180} key={`back-${showBottom5Qual}`}>
                        <RadialBarChart cx="35%" cy="50%" innerRadius="30%" outerRadius="90%" barSize={10} data={radialData} startAngle={90} endAngle={-270}>
                          <defs>
                            <linearGradient id="bar3DVertical" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#ffffff" stopOpacity={0.4} />
                              <stop offset="30%" stopColor="#ffffff" stopOpacity={0.1} />
                              <stop offset="100%" stopColor="#000000" stopOpacity={0.2} />
                            </linearGradient>
                          </defs>
                          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                          <RadialBar isAnimationActive={shouldAnimate} animationBegin={600} animationDuration={2000} animationEasing="ease-out" minAngle={15} background={{ fill: '#f1f5f9' }} clockWise={true} dataKey="value" shape={(props) => renderRadialBarShape(props, activeRadialIndex, onViewCentre, setActiveRadialIndex)} />
                          <Legend layout="vertical" verticalAlign="middle" wrapperStyle={{ right: 0 }} content={(props) => (
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                              {legendPayload.map((entry, index) => (
                                <li key={`item-${index}`} style={{ display: 'flex', alignItems: 'center', marginBottom: 4, fontSize: 11, color: '#1e3a8a', fontWeight: 900, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 1px 3px rgba(30,58,138,0.2)' }}>
                                  <span style={{ width: 8, height: 8, backgroundColor: entry.color, marginRight: 6, display: 'inline-block' }}></span>
                                  {typeof entry.value === 'number' ? formatOneDecimal(entry.value) : entry.value}
                                </li>
                              ))}
                            </ul>
                          )} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Pie Chart */}
        {centreBoard.length > 0 && (() => {
            const sorted = [...centreBoard].sort((a,b) => (b.avg||0)-(a.avg||0)).map(c => ({...c, equalSlice: 1}));
            const overallAvg = sorted.reduce((sum, c) => sum + (c.avg||0), 0) / (sorted.length || 1);
            return (
            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
              <SectionTitle Icon={PieChartIcon} color="#2563eb">CENTRE - TOTAL AVG SCORE</SectionTitle>
              <div style={{ flex: 1, minHeight: 180, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                <ResponsiveContainer key={selectedTestKey} width="100%" height={180}>
                  <InteractivePieChart sorted={sorted} cutoff={overallAvg} compareKey="avg" onViewCentre={onViewCentre} />
                </ResponsiveContainer>
                <div style={{ display: 'flex', gap: 16, marginTop: 15, fontSize: 13, color: '#475569', justifyContent: 'center', width: '100%', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#3b82f6', flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>Above Avg</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#f97316', flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>Below Avg</span>
                  </div>
                </div>
              </div>
            </div>
          );
      })()}
      
      {/* Fourth Column: Qual Pie Chart */}
        {centreBoard.length > 0 && (() => {
            const qualificationChartCutoff = stream === 'NEET' ? 50 : stream === 'JEE' && branch === 'ADVANCED' ? 60 : 80;
            const sorted = [...centreBoard].sort((a,b) => (b.qualRate||0)-(a.qualRate||0)).map(c => ({...c, equalSlice: 1}));
            const overallAvg = sorted.reduce((sum, c) => sum + (c.qualRate||0), 0) / (sorted.length || 1);
            return (
            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between' }}>
              <SectionTitle Icon={PieChartIcon} color="#2563eb">{stream === 'NEET' ? <span style={{ fontSize: 12, whiteSpace: 'normal' }}>CENTRE - EXPECTED MBBS ADMISSION</span> : 'CENTRE - QUALIFICATION'}</SectionTitle>
              <div style={{ flex: 1, minHeight: 180, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                <ResponsiveContainer key={selectedTestKey} width="100%" height={180}>
                  <InteractivePieChart sorted={sorted} cutoff={qualificationChartCutoff} compareKey="qualRate" onViewCentre={onViewCentre} />
                </ResponsiveContainer>
                <div style={{ display: 'flex', gap: 16, marginTop: 15, fontSize: 13, color: '#475569', justifyContent: 'center', width: '100%', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#3b82f6', flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>&ge; {qualificationChartCutoff}% Qual</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    <div style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: '#f97316', flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, textShadow: '0px 1px 1px rgba(255,255,255,0.9), 0px 2px 5px rgba(37,99,235,0.4)' }}>&lt; {qualificationChartCutoff}% Qual</span>
                  </div>
                </div>
              </div>
            </div>
          );
      })()}
      


      



      </FittedDashboardRow> {/* End Main Dashboard Layout */}

      {/* ── Second Row: Subject & Student Charts ── */}
      <FittedDashboardRow className="insights-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', columnGap: 20, rowGap: 20, marginTop: 0 }}>
        <SubjectTopCentres 
          key={selectedTestKey} 
          centreBoard={centreBoard} 
          onViewCentre={onViewCentre} 
          onViewAllClick={() => {
            if (!selectedModalSubject && dashSubjects.length > 0) setSelectedModalSubject(dashSubjects[0]);
            setShowSubjectRankingModal(true);
          }} 
        />
        <SubjectTopStudents key={selectedTestKey} subjectTopStudents={testInsights?.subjectTopStudents} onViewStudent={onViewStudent} />
        
        {/* STUDENT FLIP CARD */}
        <div className="insights-flip" style={{ perspective: '1000px', height: '100%' }}>
          <div style={{
            position: 'relative', width: '100%', height: '100%',
            transition: 'transform 1.2s ease-in-out',
            transformStyle: 'preserve-3d',
            transform: showBottom5Student ? 'rotateY(180deg)' : 'rotateY(0deg)'
          }}>
            {/* Front Side (Top 5) */}
            <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden' }}>
              {renderStudentChart(top5, 'TOP 5 STUDENT', Trophy, '#2563eb', true)}
            </div>
            {/* Back Side (Bottom 5) */}
            <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
              {renderStudentChart(bottom5, 'BOTTOM 5 STUDENT', Trophy, '#ef4444', true)}
            </div>
          </div>
        </div>

        {renderLowScorersCount(testInsights)}
      </FittedDashboardRow>



      {showQualificationSummary && <QualificationSummaryPopup data={data} centreBoard={centreBoard} testKey={testInsights?.testKey || selectedTestKey} stream={stream} onClose={() => setShowQualificationSummary(false)} />}

      {showRankingModal && (
        <MobileChartPopup><div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: 80, padding: 20 }} onClick={() => setShowRankingModal(false)}>
          <div style={{ background: 'rgba(255, 255, 255, 0.45)', border: '1px solid rgba(255,255,255,0.6)', borderRadius: 24, width: '90vw', maxWidth: 1000, height: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255,255,255,0.2)', padding: 24, position: 'relative', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }} onClick={e => e.stopPropagation()}>
            
            {/* Close button */}
            <div style={{ position: 'absolute', top: 12, right: 16, cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', background: 'rgba(100,116,139,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }} onClick={() => setShowRankingModal(false)}>
              <span style={{ fontSize: 22, lineHeight: 1, fontWeight: 400, color: '#64748b' }}>×</span>
            </div>

            {/* Inner white card */}
            <div style={{ flex: 1, background: 'rgba(248, 250, 252, 0.65)', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '2px solid rgba(59, 130, 246, 0.15)', paddingBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#2563eb' }}>
                  <Trophy size={20} />
                  <span style={{ fontSize: 17, fontWeight: 800 }}>Centre Ranking Average Score — {modalTestKey || 'Latest'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', padding: '5px 12px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                   <span style={{ fontWeight: 700, color: '#64748b', fontSize: 13 }}>Test:</span>
                   {testOptions && testOptions.length > 0 ? (
                     <select 
                       value={modalTestKey || ''} 
                       onChange={e => setModalTestKey(e.target.value)}
                       style={{ fontWeight: 800, color: '#1e293b', fontSize: 13, background: 'transparent', border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer', paddingRight: 4 }}
                     >
                       <option value="" disabled style={{display:'none'}}>{modalTestKey || 'Latest'}</option>
                       {testOptions.filter(t => t !== 'ALL_FMT').map(t => (
                         <option key={t} value={t}>{t}</option>
                       ))}
                     </select>
                   ) : (
                     <span style={{ fontWeight: 800, color: '#1e293b', fontSize: 13 }}>{modalTestKey || 'Latest'}</span>
                   )}
                   <span style={{ fontSize: 10, color: '#94a3b8' }}>▼</span>
                </div>
              </div>
              
              <div style={{ flex: 1, minHeight: 0, width: '100%', position: 'relative' }}>
                {modalError && <div role="alert" style={{ color: '#b91c1c', padding: 12 }}>{modalError}</div>}
                {modalLoading && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, background: 'rgba(255,255,255,0.6)', borderRadius: 8 }}>
                    <div style={{ color: '#2563eb', fontWeight: 700, fontSize: 14 }}>Loading...</div>
                  </div>
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...(modalCentreBoard || centreBoard)].sort((a,b) => (b.avg||0)-(a.avg||0))} margin={{ top: 30, right: 10, left: 45, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.06)" />
                    <XAxis dataKey="code" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#1e293b', angle: -90, textAnchor: 'end' }} interval={0} dx={-4} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#64748b' }} domain={[0, 180]} ticks={[0, 45, 90, 135, 180]} label={{ value: 'Average Score', angle: -90, position: 'insideLeft', style: { fontWeight: 900, fill: '#475569', fontSize: 14 } }} />
                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div style={{ background: '#1e293b', color: 'white', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600 }}>
                            <div style={{ marginBottom: 4, color: '#93c5fd' }}>{payload[0].payload.code}</div>
                            <div>Avg: {formatOneDecimal(payload[0].payload.avg)}</div>
                          </div>
                        );
                      }
                      return null;
                    }} />
                    <Bar dataKey="avg" fill="#2563eb" radius={[6, 6, 6, 6]} barSize={22} cursor="pointer"
                      onClick={(barData) => {
                        const code = barData && barData.code;
                        if (code && onViewCentre) {
                          setShowRankingModal(false);
                          onViewCentre(code);
                        }
                      }}
                    >
                      <LabelList dataKey="avg" content={(props) => {
                        const { x, y, width, value, index } = props;
                        const c = [...(modalCentreBoard || centreBoard)].sort((a,b) => (b.avg||0)-(a.avg||0))[index];
                        if (!c) return null;
                        const isAlert = (c.avg || 0) < 100 || (c.qualRate??0) <= 80;
                        return (
                          <g>
                            <text x={x + width / 2} y={y - 20} fill="#1e293b" fontSize={11} fontWeight={900} textAnchor="middle">
                              {formatOneDecimal(value)}
                            </text>
                            {isAlert && (
                              <g>
                                <circle cx={x + width / 2} cy={y - 6} r={8} fill="#ef4444">
                                  <animate attributeName="opacity" values="0.7;0;0.7" dur="1.2s" repeatCount="indefinite" />
                                  <animate attributeName="r" values="8;18;8" dur="1.2s" repeatCount="indefinite" />
                                </circle>
                                <circle cx={x + width / 2} cy={y - 6} r={5.5} fill="#ef4444" stroke="#ffffff" strokeWidth={1.5} />
                                <circle cx={x + width / 2 - 1.5} cy={y - 7.5} r={1.5} fill="#fca5a5" />
                              </g>
                            )}
                          </g>
                        );
                      }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </div></MobileChartPopup>
      )}

      
      {/* SUBJECTWISE AVERAGE MARKS MODAL */}
      {showSubjectRankingModal && (
        <MobileChartPopup><div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: 80, padding: 20 }} onClick={() => setShowSubjectRankingModal(false)}>
          <div style={{ background: 'rgba(255, 255, 255, 0.45)', border: '1px solid rgba(255,255,255,0.6)', borderRadius: 24, width: '90vw', maxWidth: 1000, height: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255,255,255,0.2)', padding: 24, position: 'relative', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }} onClick={e => e.stopPropagation()}>
            
            {/* Close button */}
            <div style={{ position: 'absolute', top: 12, right: 16, cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', background: 'rgba(100,116,139,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }} onClick={() => setShowSubjectRankingModal(false)}>
              <span style={{ fontSize: 22, lineHeight: 1, fontWeight: 400, color: '#64748b' }}>×</span>
            </div>

            {/* Inner white card */}
            <div style={{ flex: 1, background: 'rgba(248, 250, 252, 0.65)', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '2px solid rgba(59, 130, 246, 0.15)', paddingBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#2563eb' }}>
                  <BarChart3 size={20} />
                  <span style={{ fontSize: 17, fontWeight: 800 }}>Subjectwise Average Marks — {selectedTestKey || 'Latest'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <select 
                    className="input select" 
                    value={selectedModalSubject} 
                    onChange={e => setSelectedModalSubject(e.target.value)}
                    style={{ fontWeight: 700, color: '#1e293b', background: '#fff', border: '1px solid #e2e8f0', padding: '4px 12px', borderRadius: 8 }}
                  >
                    {dashSubjects.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', padding: '5px 12px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                     <span style={{ fontWeight: 700, color: '#64748b', fontSize: 13 }}>Test:</span>
                     {testOptions && testOptions.length > 0 && typeof onTestKeyChange === 'function' ? (
                       <select 
                         value={selectedTestKey || ''} 
                         onChange={e => onTestKeyChange(e.target.value)}
                         style={{ fontWeight: 800, color: '#1e293b', fontSize: 13, background: 'transparent', border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer', paddingRight: 4 }}
                       >
                         <option value="" disabled style={{display:'none'}}>{selectedTestKey === 'Multiple Tests' ? 'Multiple Tests' : 'Latest'}</option>
                         {testOptions.filter(t => t !== 'ALL_FMT').map(t => (
                           <option key={t} value={t}>{t}</option>
                         ))}
                       </select>
                     ) : (
                       <span style={{ fontWeight: 800, color: '#1e293b', fontSize: 13 }}>{selectedTestKey || 'Latest'}</span>
                     )}
                     <span style={{ fontSize: 10, color: '#94a3b8' }}>▼</span>
                  </div>
                </div>
              </div>
              
              <div style={{ flex: 1, minHeight: 0, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...centreBoard].sort((a,b) => (b[selectedModalSubject]||0)-(a[selectedModalSubject]||0))} margin={{ top: 30, right: 10, left: 45, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.06)" />
                    <XAxis dataKey="code" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#1e293b', angle: -90, textAnchor: 'end' }} interval={0} dx={-4} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#64748b' }} domain={[0, 'dataMax']} label={{ value: 'Avg Marks', angle: -90, position: 'insideLeft', style: { fontWeight: 900, fill: '#475569', fontSize: 14 } }} />
                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div style={{ background: '#1e293b', color: 'white', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600 }}>
                            <div style={{ marginBottom: 4, color: '#93c5fd' }}>{payload[0].payload.code}</div>
                            <div>{selectedModalSubject}: {formatOneDecimal(payload[0].payload[selectedModalSubject] || 0)}</div>
                          </div>
                        );
                      }
                      return null;
                    }} />
                    <Bar dataKey={selectedModalSubject} fill="#2563eb" radius={[6, 6, 6, 6]} barSize={22}>
                      <LabelList dataKey={selectedModalSubject} content={(props) => {
                        const { x, y, width, value } = props;
                        return (
                          <g>
                            <text x={x + width / 2} y={y - 10} fill="#1e293b" fontSize={11} fontWeight={900} textAnchor="middle">
                              {formatOneDecimal(value || 0)}
                            </text>
                          </g>
                        );
                      }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div></MobileChartPopup>
      )}

      {/* QUALIFICATION % RANKING MODAL */}
      {showQualRankingModal && (
        <MobileChartPopup><div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.35)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: 80, padding: 20 }} onClick={() => setShowQualRankingModal(false)}>
          <div style={{ background: 'rgba(255, 255, 255, 0.45)', border: '1px solid rgba(255,255,255,0.6)', borderRadius: 24, width: '90vw', maxWidth: 1000, height: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255,255,255,0.2)', padding: 24, position: 'relative', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }} onClick={e => e.stopPropagation()}>
            
            {/* Close button */}
            <div style={{ position: 'absolute', top: 12, right: 16, cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', background: 'rgba(100,116,139,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }} onClick={() => setShowQualRankingModal(false)}>
              <span style={{ fontSize: 22, lineHeight: 1, fontWeight: 400, color: '#64748b' }}>×</span>
            </div>

            {/* Inner white card */}
            <div style={{ flex: 1, background: 'rgba(248, 250, 252, 0.65)', borderRadius: 16, padding: 24, display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '2px solid rgba(59, 130, 246, 0.15)', paddingBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#2563eb' }}>
                  <PieChartIcon size={20} />
                  <span style={{ fontSize: 17, fontWeight: 800 }}>Centre Rankings {stream === 'NEET' ? 'MBBS %' : 'Qualification %'} — {modalTestKey || 'Latest'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', padding: '5px 12px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                   <span style={{ fontWeight: 700, color: '#64748b', fontSize: 13 }}>Test:</span>
                   {testOptions && testOptions.length > 0 ? (
                     <select 
                       value={modalTestKey || ''} 
                       onChange={e => setModalTestKey(e.target.value)}
                       style={{ fontWeight: 800, color: '#1e293b', fontSize: 13, background: 'transparent', border: 'none', outline: 'none', appearance: 'none', cursor: 'pointer', paddingRight: 4 }}
                     >
                       <option value="" disabled style={{display:'none'}}>{modalTestKey || 'Latest'}</option>
                       {testOptions.filter(t => t !== 'ALL_FMT').map(t => (
                         <option key={t} value={t}>{t}</option>
                       ))}
                     </select>
                   ) : (
                     <span style={{ fontWeight: 800, color: '#1e293b', fontSize: 13 }}>{modalTestKey || 'Latest'}</span>
                   )}
                   <span style={{ fontSize: 10, color: '#94a3b8' }}>▼</span>
                </div>
              </div>
              
              <div style={{ flex: 1, minHeight: 0, width: '100%', position: 'relative' }}>
                {modalError && <div role="alert" style={{ color: '#b91c1c', padding: 12 }}>{modalError}</div>}
                {modalLoading && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5, background: 'rgba(255,255,255,0.6)', borderRadius: 8 }}>
                    <div style={{ color: '#2563eb', fontWeight: 700, fontSize: 14 }}>Loading...</div>
                  </div>
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...(modalCentreBoard || centreBoard)].sort((a,b) => (b.qualRate||0)-(a.qualRate||0))} margin={{ top: 30, right: 10, left: 45, bottom: 40 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.06)" />
                    <XAxis dataKey="code" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#1e293b', angle: -90, textAnchor: 'end' }} interval={0} dx={-4} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#64748b' }} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} label={{ value: 'Qual %', angle: -90, position: 'insideLeft', style: { fontWeight: 900, fill: '#475569', fontSize: 14 } }} />
                    <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div style={{ background: '#1e293b', color: 'white', padding: '8px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600 }}>
                            <div style={{ marginBottom: 4, color: '#93c5fd' }}>{payload[0].payload.code}</div>
                            <div>Qual: {formatOneDecimal(payload[0].payload.qualRate)}%</div>
                          </div>
                        );
                      }
                      return null;
                    }} />
                    <Bar dataKey="qualRate" fill="#2563eb" radius={[6, 6, 6, 6]} barSize={22} cursor="pointer"
                      onClick={(barData) => {
                        const code = barData && barData.code;
                        if (code && onViewCentre) {
                          setShowQualRankingModal(false);
                          onViewCentre(code);
                        }
                      }}
                    >
                      <LabelList dataKey="qualRate" content={(props) => {
                        const { x, y, width, value, index } = props;
                        const c = [...(modalCentreBoard || centreBoard)].sort((a,b) => (b.qualRate||0)-(a.qualRate||0))[index];
                        if (!c) return null;
                        const isAlert = (c.qualRate??0) <= 80;
                        return (
                          <g>
                            <text x={x + width / 2} y={y - 20} fill="#1e293b" fontSize={11} fontWeight={900} textAnchor="middle">
                              {formatOneDecimal(value)}%
                            </text>
                            {isAlert && (
                              <g>
                                <circle cx={x + width / 2} cy={y - 6} r={8} fill="#ef4444">
                                  <animate attributeName="opacity" values="0.7;0;0.7" dur="1.2s" repeatCount="indefinite" />
                                  <animate attributeName="r" values="8;18;8" dur="1.2s" repeatCount="indefinite" />
                                </circle>
                                <circle cx={x + width / 2} cy={y - 6} r={5.5} fill="#ef4444" stroke="#ffffff" strokeWidth={1.5} />
                                <circle cx={x + width / 2 - 1.5} cy={y - 7.5} r={1.5} fill="#fca5a5" />
                              </g>
                            )}
                          </g>
                        );
                      }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>
        </div></MobileChartPopup>
      )}

      {lowScoreSelection && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setLowScoreSelection(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="low-score-title" onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, padding: 24, width: 'min(760px, 95vw)', maxHeight: '85vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
              <h3 id="low-score-title" style={{ margin: 0 }}>{lowScoreSelection.code} — {lowScoreSelection.subject} — {selectedTestKey}</h3>
              <button type="button" onClick={() => setLowScoreSelection(null)} aria-label="Close student list">Close</button>
            </div>
            {(() => {
              const sourceRows = testInsights?.lowScoringStudentsBySubject?.[lowScoreSelection.subject]?.[lowScoreSelection.code];
              if (!sourceRows) return <p>Student details are unavailable. Please refresh and try again.</p>;
              const rows = [...sourceRows].sort((a, b) => Number(b.marks) - Number(a.marks) || String(a.roll).localeCompare(String(b.roll)));
              const exportRows = () => {
                const sheet = XLSX.utils.json_to_sheet(rows.map(row => ({
                  'Student name': row.name || 'Name unavailable',
                  'Roll number': String(row.roll),
                  'Marks': Number(row.marks),
                  'Centre': lowScoreSelection.code,
                  'Subject': lowScoreSelection.subject,
                  'Test': selectedTestKey,
                })), { header: ['Student name', 'Roll number', 'Marks', 'Centre', 'Subject', 'Test'] });
                sheet['!cols'] = [{ wch: 32 }, { wch: 18 }, { wch: 10 }, { wch: 12 }, { wch: 16 }, { wch: 20 }];
                if (sheet['!ref']) sheet['!autofilter'] = { ref: sheet['!ref'] };
                const workbook = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(workbook, sheet, 'Student Marks');
                const fileName = [lowScoreSelection.code, lowScoreSelection.subject, selectedTestKey, 'Student_Marks'].join('_').replace(/[^a-zA-Z0-9_-]/g, '_');
                XLSX.writeFile(workbook, fileName + '.xlsx');
              };
              return <><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                <p style={{ margin: 0 }}>{rows.length} students in this low-score count</p>
                <button type="button" className="btn btn-success btn-sm" onClick={exportRows} disabled={!rows.length}>Export Excel</button>
              </div><table className="table"><thead><tr><th>Student name</th><th>Roll number</th><th>Marks</th></tr></thead><tbody>
                {rows.map(row => <tr key={row.roll}><td>{onViewStudent ? <button type="button" style={{ border: 0, background: 'transparent', color: '#1a4fa0', cursor: 'pointer', textAlign: 'left' }} onClick={() => { setLowScoreSelection(null); onViewStudent(row.roll); }}>{row.name || 'Name unavailable'}</button> : row.name || 'Name unavailable'}</td><td>{row.roll}</td><td>{row.marks}</td></tr>)}
              </tbody></table></>;
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
