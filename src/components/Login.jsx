import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Building2, ShieldCheck, LogIn, AlertCircle, FileText } from 'lucide-react';
import { CENTERS } from '../config/centers';
import { useAuth } from '../context/AuthContext';

const bulbs = ['#ff6979', '#ffdc73', '#66ffdc', '#fff4c0'];

function ChristmasTree({ className }) {
  return (
    <svg className={className} width="100%" viewBox="0 0 240 330" aria-hidden="true">
      <ellipse cx="120" cy="305" rx="118" ry="18" fill="#b9dafa" />
      <path d="M110 245h20v52h-20z" fill="#753b28" />
      {[3,2,1,0].map(level => (
        <g key={level} transform={`translate(120 ${27+level*42}) scale(${0.49+level*.17} 1)`}>
          <path d="M0 0 Q-35 79 -110 114 Q0 151 110 114 Q35 79 0 0" fill={['#158c76','#087963','#056054','#064b48'][level]} />
          <path d="M-110 114Q0 151 110 114L95 102Q0 132 -95 102Z" fill="#e3fbff" />
          <path d="M-74 84Q-6 125 64 75" fill="none" stroke="#ffcf69" strokeWidth="3"/>
          {[-64,-33,0,33,64].map((x,i) => (
            <circle key={x} cx={x} cy={103-x*x/180} r="6" fill={bulbs[(i+level)%4]} className="csrl-glow" style={{animationDelay: -i*.5+'s'}}/>
          ))}
        </g>
      ))}
      <path className="csrl-glow" fill="#ffe18b" d="M120 2l7 18 20 1-16 13 6 19-17-11-17 11 6-19-16-13 20-1Z"/>
      {[[10,264,'#da2547'],[67,281,'#295bc1'],[162,260,'#c51d43']].map(([x,y,color]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <rect width="62" height="43" rx="4" fill={color}/>
          <path d="M0 13h62" stroke="#132346" opacity=".3" strokeWidth="4"/>
          <path d="M31 0v43" stroke="#ffd57c" strokeWidth="10"/>
          <path d="M31 1C-9 -4 17 -33 31 1C45 -33 71 -4 31 1Z" fill="none" stroke="#ffdc89" strokeWidth="5"/>
        </g>
      ))}
    </svg>
  );
}

function ChristmasScene() {
  return (
    <div aria-hidden="true" className="csrl-winter">
      <style>{`
        .csrl-winter{position:absolute;inset:0;overflow:hidden;pointer-events:none}
        .csrl-winter:before,.csrl-winter:after{content:'';position:absolute;bottom:-10%;left:-20%;width:140%;height:24%;background:#b8dbff;border-radius:50% 65% 0 0;transform:rotate(4deg)}
        .csrl-winter:after{background:#e8f6ff;transform:rotate(-5deg);bottom:-13%}
        .csrl-tree{position:absolute;bottom:4%;left:3%;width:min(25%,34vh);z-index:1}
        .csrl-tree.right{left:auto;right:3%;transform:scaleX(-1)}
        .csrl-glow{filter:drop-shadow(0 0 5px currentColor);color:#ffe193}
        .csrl-flake{position:absolute;top:-28px;color:white;opacity:.75}
        @keyframes csrlSnow{to{transform:translate(25px,calc(100dvh + 60px)) rotate(150deg)}}
        @keyframes csrlSpark{from{opacity:.55}to{opacity:1}}
        @media(prefers-reduced-motion:no-preference){
          .csrl-flake{animation:csrlSnow 12s linear infinite}
          .csrl-glow{animation:csrlSpark 1.6s ease-in-out infinite alternate}
        }
        @media(max-width:960px){.csrl-tree{width:calc((100% - 445px)/2);left:0}.csrl-tree.right{right:0}}
        @media(max-width:560px){.csrl-tree{display:none}}
      `}</style>
      <svg width="100%" height="90" viewBox="0 0 1200 90" preserveAspectRatio="none">
        <path d="M0 0 Q150 100 300 0 Q450 100 600 0 Q750 100 900 0 Q1050 100 1200 0" fill="none" stroke="#10233b" strokeWidth="3"/>
        {Array.from({length:40},(_,i)=>{
          const t=(i%10+.5)/10;
          return <ellipse key={i} cx={15+i*30} cy={200*t*(1-t)+6} rx="6" ry="9" fill={bulbs[i%4]} className="csrl-glow" style={{animationDelay:-i*.7+'s'}}/>;
        })}
      </svg>
      <ChristmasTree className="csrl-tree"/>
      <ChristmasTree className="csrl-tree right"/>
      {Array.from({length:54},(_,i)=>(
        <span key={i} className="csrl-flake" style={{left:(i*37%101)+'%',fontSize:10+i%13,animationDelay:-(i*7.37%13)+'s',animationDuration:8+i%9+'s'}}>{i%4?'•':'❄'}</span>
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
      background: 'radial-gradient(ellipse at 50% 95%, #458ed5, #103e80 54%, #061632)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 'max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))',
    }}>
      <ChristmasScene />
      <div style={{
        position: 'relative', zIndex: 2, border: '1px solid #ffdc88',
        background: 'transparent',
        borderRadius: 16,
        boxShadow: '0 20px 60px rgba(0,0,0,.3)',
        width: '100%',
        maxWidth: 430,
        overflow: 'hidden',
      }}>

        <div style={{
          position: 'relative', textAlign: 'center', color: '#fff8da', padding: '14px 0',
          background: 'radial-gradient(ellipse at top, #df3644, #9c0e31 70%, #720e29)',
          borderBottom: '2px solid #f4ce80',
        }}>
          {['left','right'].map(side => (
            <div key={side} style={{position:'absolute', [side]:4, bottom:2, width:'15%'}}>
              <ChristmasTree />
            </div>
          ))}
          <div aria-hidden="true" style={{color:'#ffda80', letterSpacing:6, fontSize:13}}>✧ ❄ ✦ ❄ ✧</div>
          <div style={{font:'italic bold clamp(21px, 6.2vw, 34px)/1.25 Georgia, serif', textShadow:'0 2px 4px #690722'}}>
            Merry Christmas
          </div>
          <div style={{color:'#ffe09a', fontSize:12, fontWeight:800, letterSpacing:3, marginTop:4}}>
            <span aria-hidden="true">✦ </span>FROM CSRL<span aria-hidden="true"> ✦</span>
          </div>
        </div>

        {/* Header band */}
        <div style={{
          background: 'linear-gradient(135deg,#0d3575,#1a4fa0)',
          padding: '14px 24px',
          textAlign: 'center',
        }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <div style={{ width: 120, height: 120, borderRadius: '50%', backgroundColor: '#fff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/logo_new.jpg" alt="CSRL logo" style={{ width: '100%', height: '100%', objectFit: 'contain', transform: 'scale(1.15) translateY(-6px)' }} />
          </div>
          </div>
          <p style={{ color: '#f5a623', fontSize: 20, fontWeight: 'bold', margin: '6px 0 0' }}>
            प्रगति Dashboard CSRL
          </p>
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
