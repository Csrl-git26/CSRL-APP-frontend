import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Building2, ShieldCheck, LogIn, AlertCircle, FileText } from 'lucide-react';
import { CENTERS } from '../config/centers';
import { useAuth } from '../context/AuthContext';

function BirthdayGift({ color, angle }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 105" width="100%" style={{ transform: 'rotate('+angle+'deg)', filter: 'drop-shadow(0 6px 5px #05072766)' }}>
      <rect x="10" y="41" width="80" height="59" rx="6" fill={color}/>
      <path d="M10 43H90V55H10Z M74 55H90V94Q90 100 84 100H74Z" fill="#14093d" opacity=".22"/>
      <path d="M50 33C-8 25 25 -23 50 33C75 -23 108 25 50 33Z" stroke="#ffc354" strokeWidth="8" fill="none"/>
      <path d="M50 32C-8 24 25 -24 50 32C75 -24 108 24 50 32Z" stroke="#fff0a5" strokeWidth="2" fill="none"/>
      <rect x="4" y="31" width="92" height="19" rx="4" fill={color}/>
      <path d="M40 31H60V100H40Z" fill="#ffbd3b"/>
      <path d="M43 31H50V100H43Z" fill="#ffe690"/>
      <path d="M8 34H92M14 57V93" fill="none" stroke="white" opacity=".35" strokeWidth="3"/>
      <path d="M26 62l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z M72 76l2 6 5 2-5 2-2 6-2-6-5-2 5-2Z" fill="#fff5be"/>
    </svg>
  );
}

function PartyPopper({ right = false, mini = false }) {
  const id = 'party-' + (mini ? 'mini-' : '') + (right ? 'right' : 'left');
  const colors = ['#ff5487', '#ffe383', '#63f9ed', '#c09aff', '#ff994b'];
  return (
    <svg aria-hidden="true" className={mini ? 'party-mini' : 'party-popper'}
      style={{[right ? 'right' : 'left']: mini ? '3%' : '1%', transform:right ? 'scaleX(-1)' : undefined}}
      viewBox="0 0 340 440">
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#cc6814"/><stop offset=".33" stopColor="#fff5b0"/>
          <stop offset=".65" stopColor="#ffc442"/><stop offset="1" stopColor="#d2690d"/>
        </linearGradient>
      </defs>
      <g fill="none" strokeWidth="7" strokeLinecap="round">
        <path stroke="#ff6189" d="M125 254C168 149 55 194 85 132S143 155 103 148S29 98 58 59"/>
        <path stroke="#44ebda" d="M138 266C236 160 242 270 207 249S255 155 306 184"/>
        <path stroke={`url(#${id})`} d="M131 257C216 205 130 118 199 107S223 167 204 130S264 62 292 88"/>
      </g>
      {Array.from({length:32},(_,i)=>{
        const x = 24+(i*83)%298;
        const y = 18+(i*47)%207;
        return <g key={i} transform={`translate(${x} ${y})`}>
          <g className="party-piece" style={{'--dx':(130-x)+'px','--dy':(262-y)+'px',
            animationDelay:((right ? -2.6 : -1.2)+i%5*.045)+'s'}} fill={colors[i%5]}>
            {i%5===0 ? <path d="M0 -15L4 -4L14 0L4 4L0 15L-4 4L-14 0L-4 -4Z"/> :
              <rect x="-4" y="-8" width="8" height="16" rx="2" transform={`rotate(${i*67})`}/>}
          </g>
        </g>;
      })}
      <g transform="translate(130 262) rotate(36)">
        <path d="M-57 0H57L5 179Q0 190 -5 179Z" fill={right?'#00bcb9':'#ed306f'}/>
        <path d="M-52 18L51 20L43 49L-44 44ZM-35 76L33 82L25 110L-27 104ZM-18 136L16 141L5 179Q0 190 -5 179Z" fill={`url(#${id})`}/>
        <path d="M-42 9L-25 10L-3 160Z" fill="#fff" opacity=".32"/>
        <path d="M57 0H33L4 177Z" fill="#471346" opacity=".32"/>
        <ellipse rx="57" ry="18" fill="#521748" stroke={`url(#${id})`} strokeWidth="7"/>
        <path d="M-28 0L-43 -42M0 -4L6 -65M24 1L44 -31" stroke="#ffe99c" strokeWidth="6" strokeLinecap="round"/>
      </g>
    </svg>
  );
}

function BirthdayCelebration() {
  return (
    <div aria-hidden="true" style={{position:'absolute', inset:0, overflow:'hidden', pointerEvents:'none'}}>
      <style>{`
        .party-popper,.party-mini{position:absolute;pointer-events:none}
        .party-popper{bottom:4%;width:min(30vw,calc(48vw - 220px),48vh);filter:drop-shadow(0 8px 12px #06082966)}
        .party-mini{display:none;width:min(25%,78px);bottom:0}
        @media(max-width:800px){.party-popper{display:none}.party-mini{display:block}}
        @keyframes partyLaunch{
          0%,100%{transform:translate(var(--dx),var(--dy)) scale(.1);opacity:0}
          6%{opacity:1}
          33%{transform:translate(0,0) rotate(190deg);opacity:1}
          58%{opacity:1}
          88%{transform:translate(22px,135px) rotate(460deg);opacity:0}
        }
        @media(prefers-reduced-motion:no-preference){
          .party-piece{animation:partyLaunch 3.8s cubic-bezier(.22,.7,.32,1) infinite}
        }
        .birthday-burst{position:absolute;width:clamp(115px,19vw,310px);transform:translate(-50%,-50%);overflow:visible}
        .birthday-burst > g{transform-origin:60px 60px}
        @keyframes birthdayBurst{
          0%,100%{opacity:0;transform:scale(.18)}
          18%{opacity:1;transform:scale(.75)}
          48%{opacity:.85;transform:scale(1)}
          78%{opacity:0;transform:translateY(8px) scale(1.14)}
        }
        @media(prefers-reduced-motion:no-preference){
          .birthday-burst > g{animation:birthdayBurst 4.6s ease-out infinite}
        }
      `}</style>
      {[[15,22,'#ffd267'],[84,30,'#fc7daf']].map(([x,y,color],i)=>(
        <svg key={x} className="birthday-burst" viewBox="0 0 120 120" style={{left:x+'%',top:y+'%'}}>
          <g style={{animationDelay:(-1.15*i-.9)+'s'}}>
            {Array.from({length:24},(_,j)=>(
              <g key={j} transform={`rotate(${j*15} 60 60)`}>
                <path d={j%2?'M60 27v14':'M60 13v22'} stroke={j%3?color:'#fff6cd'} strokeWidth="1.5" strokeLinecap="round"/>
                <circle cx="60" cy={j%2?20:6} r="1.7" fill={color}/>
              </g>
            ))}
            <path d="M60 47l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="#fff5be"/>
          </g>
        </svg>
      ))}
      <PartyPopper />
      <PartyPopper right />
      {Array.from({length:52},(_,i)=>(
        <span key={i} className="birthday-spark" style={{
          position:'absolute',left:(i*37%101)+'%',top:(i*i*7+i*13)%103+'%',
          color:['#ffe493','#ff899d','#81edff','#dfabff'][i%4],
          fontSize:10+i%15, transform:'rotate('+i*47+'deg)',animationDelay:-i*.43+'s'
        }}>{i%3===0?'✦':i%3===1?'•':'▰'}</span>
      ))}
    </div>
  );
}

const ROLES = [
  { key: 'student', Icon: GraduationCap, label: 'Student' },
  { key: 'centre',  Icon: Building2,      label: 'Centre'  },
  { key: 'admin',   Icon: ShieldCheck,    label: 'CSRL Management'   },
  { key: 'data_admin', Icon: FileText,    label: 'Admin' },
];

export default function Login() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const isLoggingIn = useRef(false);

  useEffect(() => {
    // If the user lands on the login page but is already logged in (e.g., swiped back)
    if (user && !isLoggingIn.current) {
      const confirmLogout = window.confirm('Are you sure you want to log out?');
      if (confirmLogout) {
        logout();
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [user, logout, navigate]);

  const [role,     setRole]     = useState('student');
  const [roll,     setRoll]     = useState('');
  const [centre,   setCentre]   = useState(Object.keys(CENTERS)[0] || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [loadingText, setLoadingText] = useState('Signing in...');

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setError('');
    setLoading(true);
    setLoadingText('Signing in...');
    isLoggingIn.current = true;

    const timer = setTimeout(() => {
      setLoadingText('Waking server (takes up to 50s)...');
    }, 4000);

    try {
      if (role === 'student') {
        const id = roll.trim();
        if (!id) { setError('Enter your roll number.'); return; }
        await login({ role: 'student', id, password: id });
      } else if (role === 'centre') {
        if (!username.trim() || !password) {
          setError('Enter username and password.');
          return;
        }
        await login({ role: 'centre', id: username.trim(), password });
      } else if (role === 'admin') {
        if (!username.trim() || !password) {
          setError('Enter username and password.');
          return;
        }
        await login({ role: 'admin', id: username.trim(), password });
        localStorage.removeItem('subRole');
      } else if (role === 'data_admin') {
        if (!username.trim() || !password) {
          setError('Enter username and password.');
          return;
        }
        await login({ role: 'admin', id: username.trim(), password });
        localStorage.setItem('subRole', 'DATA_ADMIN');
      }
      navigate('/');
    } catch (err) {
      setError(err?.message || 'Sign-in failed. Please try again.');
    } finally {
      clearTimeout(timer);
      setLoading(false);
      setLoadingText('Signing in...');
    }
  };

  return (
    <div style={{
      minHeight: '100dvh',
      position: 'relative',
      background: 'radial-gradient(ellipse at 50% 75%,#6551ad,#163a80 54%,#080f35)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 'max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))',
    }}>
      <BirthdayCelebration />
      <div style={{
        position: 'relative', border: '1px solid #ffda82',
        background: 'transparent',
        borderRadius: 16,
        boxShadow: '0 20px 60px rgba(0,0,0,.3)',
        width: '100%',
        maxWidth: 430,
        overflow: 'hidden',
      }}>

        {/* Header band */}
        <div style={{
          background: 'linear-gradient(160deg,#36246b,#0b2864 70%,#123f85)',
          padding: '16px 12px',
          textAlign: 'center',
        }}>
          <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <PartyPopper mini />
            <PartyPopper mini right />
            <div style={{ width: 96, height: 96, borderRadius: '50%', backgroundColor: '#fff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/logo_new.jpg" alt="CSRL logo" style={{ width: '100%', height: '100%', objectFit: 'contain', transform: 'scale(1.15) translateY(-6px)' }} />
          </div>
          </div>
          <p style={{ color: '#f5a623', fontSize: 20, fontWeight: 'bold', margin: '6px 0 0' }}>
            प्रगति Dashboard CSRL
          </p>
          <div style={{display:'grid',gridTemplateColumns:'18% 1fr 18%',alignItems:'center',marginTop:14}}>
            <BirthdayGift color="#fa4168" angle={-10}/>
            <div>
              <div style={{color:'#ffde92',fontSize:'clamp(14px,4vw,19px)',fontWeight:600}}>Happy Birthday,</div>
              <div style={{color:'#fff9e8',font:'italic bold clamp(24px,7vw,38px)/1.2 Georgia,serif',textShadow:'0 2px 12px #ffc86755'}}>Bharali Sir!</div>
            </div>
            <BirthdayGift color="#16bcb2" angle={10}/>
          </div>
        </div>

        <div style={{ background: '#fff' }}>
          {/* Role tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid #eef0f5' }}>
            {ROLES.map(({ key, Icon, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => { setRole(key); setError(''); setPassword(''); }}
                style={{
                  flex: 1,
                  padding: '12px 6px',
                  border: 'none',
                  background: 'none',
                  fontSize: 13,
                  fontWeight: role === key ? 700 : 500,
                  color: role === key ? '#1a4fa0' : '#9097b1',
                  borderBottom: role === key ? '2.5px solid #1a4fa0' : '2.5px solid transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ padding: '20px 24px 18px' }}>
          {role === 'student' && (
            <div className="form-group">
              <label className="label" htmlFor="roll">Roll Number</label>
              <input
                id="roll"
                className="input"
                autoFocus
                value={roll}
                onChange={(e) => setRoll(e.target.value)}
              />
            </div>
          )}

          {role === 'centre' && (
            <>
              <div className="form-group">
                <label className="label" htmlFor="centre-username">Username</label>
                <input
                  id="centre-username"
                  className="input"
                  placeholder="Centre username"
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="centre-password">Password</label>
                <input
                  id="centre-password"
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </>
          )}

          {(role === 'admin' || role === 'data_admin') && (
            <>
              <div className="form-group">
                <label className="label" htmlFor="username">Username</label>
                <input
                  id="username"
                  className="input"
                  placeholder="CSRL Management username"
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="label" htmlFor="password">Password</label>
                <input
                  id="password"
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </>
          )}

          {error && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background: 'var(--red-bg)',
              color: 'var(--red)',
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              fontSize: 13,
              marginBottom: 12,
            }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', fontSize: 15, padding: 12 }}
          >
            <LogIn size={16} />
            {loading ? loadingText : 'Sign In'}
          </button>
          </form>

          <div style={{
            textAlign: 'center',
            padding: '0 24px 18px',
            fontSize: 12,
            color: '#9097b1',
            borderTop: '1px solid #f0f0f0',
            paddingTop: 12,
          }}>
            Developed by <strong style={{ color: '#1a4fa0' }}>Academic Department , CSRL</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
