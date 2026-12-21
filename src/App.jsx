import { useState, useEffect, useMemo, useRef } from 'react'
import { Home, Wallet, BarChart3, User, Bell, ArrowLeft, Zap, Calculator, Bot, LayoutGrid, Crown, ChevronRight, Send, Check, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'

/* ---------- constants & helpers ---------- */
const CUR = { // [name, symbol, fictional rate per 1 PKR, flag]
  PKR: ['Pakistani Rupee', 'Rs. ', 1, '🇵🇰'], USD: ['US Dollar', '$', 0.0036, '🇺🇸'], EUR: ['Euro', '€', 0.0033, '🇪🇺'],
  GBP: ['British Pound', '£', 0.0028, '🇬🇧'], AED: ['UAE Dirham', 'AED ', 0.013, '🇦🇪'], SAR: ['Saudi Riyal', 'SAR ', 0.0135, '🇸🇦'],
  INR: ['Indian Rupee', '₹', 0.3, '🇮🇳'], CAD: ['Canadian Dollar', 'C$', 0.0049, '🇨🇦'], AUD: ['Australian Dollar', 'A$', 0.0055, '🇦🇺'], CNY: ['Chinese Yuan', '¥', 0.026, '🇨🇳'],
}
const TYPES = { Personal: [12, 1e6], Business: [14, 5e6], Emergency: [15, 2e5], Education: [8, 3e6], Vehicle: [11, 4e6], Home: [10, 2e7] } // [rate %, max PKR]
const STAGES = ['Submitted', 'Under Review', 'Verified', 'Approved', 'Disbursed']
const ALL_STATUS = [...STAGES, 'Rejected']
const PROVIDERS = ['JazzCash', 'Easypaisa', 'Raast', 'Bank transfer', 'HBL', 'UBL', 'MCB Bank', 'Allied Bank', 'Bank Alfalah', 'Meezan Bank', 'Faysal Bank', 'Standard Chartered', 'Askari Bank', 'Bank of Punjab', 'National Bank of Pakistan', 'JS Bank']
const MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-20b']
const SYS = 'You are AIM AI, the assistant of AIM Loan, a FICTIONAL fintech simulation. No real money, loans, payments or approvals exist. Explain loans, installments, statuses, budgeting and currency conversion briefly. Never claim anything is real.'
const D = t => new Date(t).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const DAY = t => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const emi = (p, rate, n) => { const r = rate / 1200; return r ? (p * r * (1 + r) ** n) / ((1 + r) ** n - 1) : p / n }
const info = a => { const e = emi(a.amount, a.rate, a.months), total = e * a.months; return { e, total, out: Math.max(0, total - (a.paid || 0)) } }
const isActive = a => a.status === 'Disbursed' && info(a).out > 0.5

function mk(db) { // centralized currency + formatter; stored values stay in PKR
  const [, sym, def] = CUR[db.cur], rate = db.rates[db.cur] ?? def
  const fmt = (v, compact) => {
    const x = v * rate, a = Math.abs(x), n = x < 0 ? '-' : '', t = k => String(+k.toFixed(2)); let s
    if (compact) s = a >= 1e9 ? t(a / 1e9) + 'B' : a >= 1e6 ? t(a / 1e6) + 'M' : db.cur === 'PKR' && a >= 1e5 ? t(a / 1e5) + ' lakh' : a >= 1e3 ? t(a / 1e3) + 'K' : t(a)
    else s = a.toLocaleString(db.cur === 'PKR' || db.cur === 'INR' ? 'en-IN' : 'en-US', { maximumFractionDigits: 2 })
    return n + sym + s
  }
  return { c: v => fmt(v, 1), f: v => fmt(v, 0), rate, sym, cur: db.cur }
}

const seed = () => ({ user: null, cur: 'PKR', rates: {}, limit: 500000, apps: [], tx: [], notes: [], ai: { on: true, model: MODELS[0] } })
const seedApps = () => { const n = Date.now(), d = 864e5; return [{ id: 'L-1001', type: 'Personal', amount: 150000, months: 12, rate: 12, fee: 3000, status: 'Disbursed', paid: 25000, at: n - 30 * d, hist: [['Submitted', n - 33 * d], ['Under Review', n - 32 * d], ['Verified', n - 31 * d], ['Approved', n - 31 * d + 36e5], ['Disbursed', n - 30 * d]] }] }
const seedTx = () => { const n = Date.now(); return [{ id: 'T2', kind: 'Payment Received', amt: 25000, t: n - 864e5, ref: 'DEMO-0001', via: 'JazzCash' }, { id: 'T1', kind: 'Loan Disbursed', amt: 150000, t: n - 30 * 864e5, in: 1 }] }
function useDB() {
  const [db, set] = useState(() => { try { return { ...seed(), ...JSON.parse(localStorage.getItem('aim_db')) } } catch { return seed() } })
  useEffect(() => { localStorage.setItem('aim_db', JSON.stringify(db)) }, [db])
  return [db, set]
}

/* ---------- UI atoms ---------- */
export const Logo = ({ s = 64 }) => (
  <svg width={s} height={s} viewBox="0 0 64 64" aria-label="AIM Loan logo">
    <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF9E00" /><stop offset="1" stopColor="#FF7900" /></linearGradient></defs>
    <rect width="64" height="64" rx="16" fill="url(#lg)" />
    <path d="M10 48 L24 16 L32 34 L40 16 L54 48" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
const B = ({ className = '', ...p }) => <button {...p} className={`w-full rounded-2xl py-3.5 font-semibold text-white bg-gradient-to-b from-brand2 to-brand shadow-lg shadow-orange-300/50 active:scale-[.97] transition disabled:opacity-50 ${className}`} />
const Card = ({ className = '', ...p }) => <div {...p} className={`bg-white/90 border border-line rounded-3xl shadow-sm p-4 ${className}`} />
const Inp = p => <input {...p} className={`w-full rounded-xl border border-line bg-white px-3 py-3 outline-none focus:border-brand ${p.className || ''}`} />
const Top = ({ t, back }) => <div className="flex items-center gap-3 mb-4"><button onClick={back} aria-label="Back"><ArrowLeft /></button><h2 className="flex-1 text-center font-bold text-lg pr-6">{t}</h2></div>
const Badge = ({ s }) => <span className={`text-xs font-semibold rounded-full px-2.5 py-1 ${s === 'Rejected' ? 'bg-red-100 text-red-600' : s === 'Completed' || s === 'Disbursed' || s === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-brand'}`}>{s}</span>

/* ---------- screens ---------- */
const Skyline = () => (
  <svg viewBox="0 0 300 120" className="w-full"><defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#168BFF" /><stop offset="1" stopColor="#875BFF" stopOpacity=".5" /></linearGradient></defs>
    {[20, 50, 35, 80, 60, 100, 45, 70, 30, 55, 25, 40].map((h, i) => <rect key={i} x={i * 25} y={120 - h} width="20" height={h} rx="3" fill="url(#sk)" opacity={0.55 + (i % 3) * 0.15} />)}</svg>
)
const Splash = ({ go }) => (
  <div className="min-h-screen flex flex-col justify-between p-6 bg-gradient-to-b from-sky-300/60 via-sky-50 to-white">
    <div className="text-center pt-10"><div className="flex justify-center"><Logo s={84} /></div>
      <h1 className="text-4xl font-extrabold mt-3"><span className="text-brand">AIM</span> Loan</h1><p className="font-medium mt-1">Dream Big. Borrow Smart.</p></div>
    <Skyline />
    <div className="space-y-3"><B onClick={() => go('auth', { up: 1 })}>Get Started</B><B onClick={() => go('auth', { up: 0 })}>Sign In</B>
      <p className="text-center text-xs text-mute flex items-center justify-center gap-1"><ShieldCheck size={14} /> Secure • Trusted • Innovative</p></div>
  </div>
)

function Auth({ db, setDB, go, nav, note }) {
  const [n, setN] = useState(''), [ph, setPh] = useState(''), [err, setErr] = useState(''), up = nav.p?.up
  const enter = u => { setDB(d => note({ ...d, user: u, apps: u.demo && !d.apps.length ? seedApps() : d.apps, tx: u.demo && !d.tx.length ? seedTx() : d.tx }, 'Welcome to AIM Loan (demo simulation).')); go('home') }
  const submit = () => {
    if (!/^[+\d][\d\s-]{9,14}$/.test(ph)) return setErr('Enter a valid phone number (fictional is fine).')
    if (up) { if (n.trim().length < 2) return setErr('Enter your name.'); enter({ name: n.trim(), phone: ph }) }
    else db.user && db.user.phone === ph ? enter(db.user) : setErr('No account with this number. Register first or use the demo account.')
  }
  return (
    <div className="p-6 pt-12 min-h-screen bg-gradient-to-b from-sky-100 to-white">
      <button onClick={() => go('splash')}><ArrowLeft /></button>
      <div className="flex justify-center my-4"><Logo s={64} /></div>
      <h2 className="text-2xl font-bold text-center mb-5">{up ? 'Create demo account' : 'Welcome back'}</h2>
      <div className="space-y-3">
        {up && <Inp placeholder="Full name" value={n} onChange={e => setN(e.target.value)} />}
        <Inp placeholder="Phone (fictional)" value={ph} onChange={e => setPh(e.target.value)} inputMode="tel" />
        {err && <p className="text-red-600 text-sm">{err}</p>}
        <B onClick={submit}>{up ? 'Register' : 'Sign In'}</B>
        <button className="w-full text-brand font-semibold py-2" onClick={() => enter({ name: 'Anees Imdad', phone: '+92 300 1234567', demo: 1 })}>Use demo account</button>
        <p className="text-xs text-mute text-center">Do not enter real personal or banking data. This is a simulation.</p>
      </div>
    </div>
  )
}

const Nav = ({ s, go }) => (
  <nav className="fixed bottom-0 inset-x-0 max-w-md mx-auto bg-white/95 backdrop-blur border-t border-line flex justify-around py-2 z-20">
    {[['home', Home, 'Home'], ['loans', Wallet, 'Loans'], ['analytics', BarChart3, 'Analytics'], ['settings', User, 'Profile']].map(([k, I, l]) =>
      <button key={k} onClick={() => go(k)} className={`flex flex-col items-center text-xs gap-0.5 px-3 ${s === k ? 'text-brand font-semibold' : 'text-mute'}`}><I size={22} />{l}</button>)}
  </nav>
)

function HomeScr({ db, go, F }) {
  const act = db.apps.filter(isActive), out = act.reduce((s, a) => s + info(a).out, 0), avail = Math.max(0, db.limit - out)
  const first = act[0], borrowed = db.apps.filter(a => a.status === 'Disbursed').reduce((s, a) => s + a.amount, 0)
  const unread = db.notes.filter(n => !n.read).length
  let due = null, prog = 0
  if (first) { const i = info(first); due = new Date(first.at); due.setMonth(due.getMonth() + Math.floor((first.paid || 0) / i.e) + 1); prog = ((first.paid || 0) / i.total) * 100 }
  return (
    <div className="p-4 space-y-4">
      <div className="flex justify-between items-start"><div><h1 className="text-xl font-bold">{db.user.name} 👋</h1><p className="text-sm text-mute">Let's achieve your goals together</p></div>
        <button onClick={() => go('notes')} className="relative bg-white border border-line rounded-full p-2.5" aria-label="Notifications"><Bell size={20} />{unread > 0 && <span className="absolute -top-1 -right-1 bg-brand text-white text-[10px] rounded-full w-4 h-4 grid place-items-center">{unread}</span>}</button></div>
      <Card className="bg-gradient-to-br from-sky-100 via-white to-blue-100 !border-sky-200">
        <p className="text-sm">Available Credit Limit</p><p className="text-3xl font-extrabold">{F.f(avail)}</p>
        <p className="text-xs text-mute mt-1">Borrowed {F.c(borrowed)} • Outstanding {F.c(out)}</p>
        <button onClick={() => go('loans')} className="mt-3 border border-sky-400 text-ink text-sm font-medium rounded-full px-4 py-1.5">View Details</button></Card>
      <div className="grid grid-cols-4 gap-2">
        {[[Zap, 'Apply Loan', () => go('apply')], [Calculator, 'Calculator', () => go('apply', { calc: 1 })], [Bot, 'AI Assistant', () => go('ai')], [LayoutGrid, 'More', () => go('settings')]].map(([I, l, f]) =>
          <button key={l} onClick={f} className="bg-white border border-line rounded-2xl py-3 flex flex-col items-center gap-1 text-xs shadow-sm"><I className="text-brand" size={24} />{l}</button>)}</div>
      <Card><p className="font-semibold">Your Active Loans</p>
        {first ? <><div className="flex justify-between items-center"><p className="text-2xl font-extrabold">{F.c(out)}</p><Badge s="On Track" /></div>
          <p className="text-sm text-mute">Next Payment: {DAY(due)}</p>
          <div className="h-2 bg-slate-200 rounded-full mt-2"><div className="h-2 bg-emerald-500 rounded-full" style={{ width: prog + '%' }} /></div>
          <button className="mt-3 text-brand text-sm font-semibold" onClick={() => go('track', first.id)}>View →</button></>
          : <p className="text-sm text-mute mt-1">No active loans. Apply for a simulated loan to get started.</p>}</Card>
      <div><div className="flex justify-between mb-2"><p className="font-semibold">Recent Activity</p><button className="text-brand text-sm" onClick={() => go('loans')}>See All →</button></div>
        {db.tx.length === 0 && <p className="text-sm text-mute">No activity yet.</p>}
        {db.tx.slice(0, 3).map(t => <div key={t.id} className="flex justify-between bg-white border border-line rounded-2xl p-3 mb-2"><div><p className="font-medium text-sm">{t.kind}</p><p className="text-xs text-mute">{D(t.t)}</p></div><p className="font-semibold text-emerald-600 text-sm">{F.c(t.amt)}</p></div>)}</div>
    </div>
  )
}

const Sched = ({ p, rate, n, F }) => { // repayment schedule
  let bal = p; const e = emi(p, rate, n)
  return <div className="max-h-56 overflow-auto text-xs"><table className="w-full"><thead className="text-mute sticky top-0 bg-white"><tr><th className="text-left">#</th><th className="text-right">Installment</th><th className="text-right">Interest</th><th className="text-right">Balance</th></tr></thead><tbody>
    {Array.from({ length: n }, (_, i) => { const int = bal * rate / 1200; bal = Math.max(0, bal - (e - int)); return <tr key={i} className="border-t border-line"><td>{i + 1}</td><td className="text-right">{F.f(e)}</td><td className="text-right">{F.f(int)}</td><td className="text-right">{F.f(bal)}</td></tr> })}</tbody></table></div>
}

function Apply({ db, setDB, go, F, note, nav }) {
  const calc = nav.p?.calc, out = db.apps.filter(isActive).reduce((s, a) => s + info(a).out, 0), avail = Math.max(10000, db.limit - out)
  const [type, setType] = useState('Personal'), [amt, setAmt] = useState(50000), [m, setM] = useState(12), [msg, setMsg] = useState('')
  const [rate, max] = TYPES[type], cap = calc ? max : Math.min(max, avail), a = Math.min(amt, cap), e = emi(a, rate, m), fee = a * 0.02
  const submit = () => {
    if (a > avail) return setMsg('Amount exceeds your available simulated limit.')
    const id = 'L-' + (1000 + db.apps.length + 1 + Math.floor(Math.random() * 900))
    setDB(d => note({ ...d, apps: [{ id, type, amount: Math.round(a), months: m, rate, fee: Math.round(fee), status: 'Submitted', paid: 0, hist: [['Submitted', Date.now()]] }, ...d.apps] }, `Application ${id} submitted (simulation).`)); go('track', id)
  }
  return (
    <div className="p-4 pb-8"><Top t={calc ? 'Loan Calculator' : 'Apply for Loan'} back={() => go('home')} />
      <p className="font-semibold mb-2">Select Loan Type</p>
      <div className="grid grid-cols-3 gap-2">{Object.keys(TYPES).map(k => <button key={k} onClick={() => setType(k)} className={`rounded-2xl py-3 text-sm bg-white border ${type === k ? 'border-brand border-2 bg-orange-50 font-semibold' : 'border-line'}`}>{k} Loan</button>)}</div>
      <p className="font-semibold mt-5">Loan Amount</p><p className="text-3xl font-extrabold">{F.f(a)}</p>
      <input type="range" min="10000" max={cap} step="5000" value={a} onChange={e => setAmt(+e.target.value)} className="w-full accent-orange-500" />
      <div className="flex justify-between text-xs text-mute"><span>{F.c(10000)}</span><span>{F.c(cap)}</span></div>
      <label className="font-semibold block mt-4 mb-1">Repayment Period</label>
      <select value={m} onChange={e => setM(+e.target.value)} className="w-full rounded-xl border border-line bg-white p-3">{[6, 12, 18, 24, 36, 48].map(x => <option key={x} value={x}>{x} Months</option>)}</select>
      <div className="grid grid-cols-3 gap-2 my-4 text-center">{[['Monthly Installment', F.c(e)], ['Interest Rate', rate + '% p.a.'], ['Processing Fee', F.c(fee)]].map(([l, v]) => <Card key={l} className="!p-2"><p className="text-[10px] text-mute">{l}</p><p className="font-bold text-sm">{v}</p></Card>)}</div>
      {calc && <Card className="mb-4"><p className="text-sm mb-2">Principal {F.f(a)} • Total interest <b>{F.f(e * m - a)}</b> • Total repayment <b>{F.f(e * m)}</b></p><Sched p={a} rate={rate} n={m} F={F} /></Card>}
      {msg && <p className="text-red-600 text-sm mb-2">{msg}</p>}
      <B onClick={calc ? () => go('apply') : submit}>{calc ? 'Apply with these terms' : 'Submit Application'}</B>
    </div>
  )
}

const Loans = ({ db, go, F }) => (
  <div className="p-4"><h2 className="font-bold text-xl mb-3">My Loans</h2>
    {db.apps.length === 0 && <Card className="text-center text-mute">No applications yet.<B className="mt-3" onClick={() => go('apply')}>Apply Loan</B></Card>}
    {db.apps.map(a => <button key={a.id} onClick={() => go('track', a.id)} className="w-full text-left bg-white border border-line rounded-2xl p-3 mb-2 flex justify-between items-center">
      <div><p className="font-semibold">{a.type} Loan • {a.id}</p><p className="text-xs text-mute">{F.c(a.amount)} • {a.months} months</p></div><Badge s={a.status === 'Disbursed' && !isActive(a) ? 'Completed' : a.status} /></button>)}
    <h3 className="font-semibold mt-5 mb-2">Transactions</h3>
    {db.tx.map(t => <div key={t.id} className="flex justify-between text-sm border-b border-line py-2"><span>{t.kind}<br /><span className="text-xs text-mute">{D(t.t)}</span></span><b>{F.f(t.amt)}</b></div>)}
  </div>
)

function Track({ db, setDB, go, F, note, nav }) {
  const a = db.apps.find(x => x.id === nav.p), [step, setStep] = useState(0), [prov, setProv] = useState(PROVIDERS[0]), [ref, setRef] = useState(''), [amt, setAmt] = useState(''), [err, setErr] = useState(''), [rc, setRc] = useState(null)
  if (!a) return <div className="p-4"><Top t="Loan Tracking" back={() => go('loans')} /><p>Loan not found.</p></div>
  const i = info(a), rej = a.status === 'Rejected', stages = rej ? ['Submitted', 'Under Review', 'Verified', 'Rejected'] : STAGES, reached = s => a.hist.find(h => h[0] === s)
  const review = () => {
    const v = +amt / F.rate; if (!(v > 0)) return setErr('Enter a valid amount.'); if (v > i.out + 0.5) return setErr('Amount is more than the outstanding balance.')
    if (!/^[A-Za-z0-9-]{4,20}$/.test(ref)) return setErr('Use a demo reference like DEMO-1234. Never enter real account details.'); setErr(''); setStep(2)
  }
  const confirm = () => {
    const v = Math.min(+amt / F.rate, i.out), t = { id: 'T' + Date.now(), kind: 'Payment Received', amt: v, t: Date.now(), ref, via: prov }
    setDB(d => note({ ...d, tx: [t, ...d.tx], apps: d.apps.map(x => x.id === a.id ? { ...x, paid: (x.paid || 0) + v } : x) }, `Demo payment of ${F.f(v)} recorded for ${a.id}.`)); setRc(t); setStep(3)
  }
  return (
    <div className="p-4 pb-8"><Top t="Loan Tracking" back={() => go('loans')} />
      <div className="text-center mb-4"><div className="w-20 h-20 mx-auto rounded-full grid place-items-center bg-emerald-100 text-emerald-600 ring-4 ring-orange-200">{rej ? '✕' : <Check size={40} />}</div>
        <h3 className="text-2xl font-bold mt-2">{rej ? 'Rejected' : a.status}</h3>
        <p className="text-sm text-mute">{rej ? 'Your simulated application was not approved.' : a.status === 'Approved' ? 'Your loan has been approved (simulation).' : a.status === 'Disbursed' ? 'Simulated funds disbursed.' : 'Your application is in progress.'}</p></div>
      <Card className="mb-4 text-sm"><p className="font-semibold">{a.type} Loan • {a.id}</p><p>Amount {F.f(a.amount)} • {a.months} months @ {a.rate}% • Fee {F.f(a.fee)}</p><p>Installment <b>{F.f(i.e)}</b> • Total {F.f(i.total)}</p></Card>
      {stages.map((s, k) => { const h = reached(s); return <div key={s} className="flex gap-3 items-start"><div className="flex flex-col items-center"><span className={`w-6 h-6 rounded-full grid place-items-center text-white text-xs ${h ? (s === a.status ? 'bg-brand' : 'bg-emerald-500') : 'bg-slate-300'}`}>{h ? '✓' : ''}</span>{k < stages.length - 1 && <span className="w-0.5 h-8 bg-slate-200" />}</div><div><p className={`font-medium ${s === a.status ? 'text-brand' : ''}`}>{s}</p><p className="text-xs text-mute">{h ? D(h[1]) : 'Pending'}</p></div></div> })}
      {a.status === 'Disbursed' && <Card className="mt-4">
        <p className="font-semibold">Repayment</p><p className="text-sm text-mute">Outstanding {F.f(i.out)} • Paid {F.f(a.paid || 0)}</p>
        {i.out <= 0.5 ? <p className="text-emerald-600 font-semibold mt-2">Loan completed 🎉</p> : step === 0 ? <B className="mt-3" onClick={() => { setAmt((Math.min(i.e, i.out) * F.rate).toFixed(2)); setStep(1) }}>Make Demo Payment</B> :
          step === 1 ? <div className="space-y-2 mt-3"><select value={prov} onChange={e => setProv(e.target.value)} className="w-full rounded-xl border border-line p-3 bg-white">{PROVIDERS.map(p => <option key={p}>{p}</option>)}</select>
            <Inp placeholder="Demo reference (e.g. DEMO-1234)" value={ref} onChange={e => setRef(e.target.value)} /><Inp type="number" placeholder={`Amount (${F.cur})`} value={amt} onChange={e => setAmt(e.target.value)} />
            {err && <p className="text-red-600 text-sm">{err}</p>}<B onClick={review}>Review</B><p className="text-xs text-mute">No real payment is made. Brand names are for demo only and imply no partnership.</p></div> :
            step === 2 ? <div className="mt-3 text-sm space-y-1"><p>Provider: <b>{prov}</b></p><p>Reference: <b>{ref}</b></p><p>Amount: <b>{F.f(Math.min(+amt / F.rate, i.out))}</b></p><B className="mt-2" onClick={confirm}>Confirm Demo Payment</B><button className="w-full py-2 text-mute" onClick={() => setStep(1)}>Edit</button></div> :
              <div className="mt-3 text-sm bg-emerald-50 rounded-2xl p-3"><p className="font-bold text-emerald-700">Demo payment successful</p><p>Receipt {rc?.id}</p><p>{prov} • {rc?.ref}</p><p>{F.f(rc?.amt)} • {D(rc?.t)}</p><p className="text-xs text-mute mt-1">Simulation — no real money moved.</p><button className="text-brand font-semibold mt-2" onClick={() => setStep(0)}>Done</button></div>}
        <details className="mt-3"><summary className="text-sm text-brand cursor-pointer">Repayment schedule</summary><Sched p={a.amount} rate={a.rate} n={a.months} F={F} /></details></Card>}
      <B className="mt-4" onClick={() => go('home')}>Back to Home</B>
    </div>
  )
}

const mock = (q, F, db) => {
  q = q.toLowerCase()
  if (/repay|install|emi/.test(q)) return `Installment = P·r·(1+r)^n / ((1+r)^n − 1). Example: ${F.f(50000)} at 12% p.a. for 12 months is about ${F.f(emi(50000, 12, 12))} per month. This is a simulation; nothing is real.`
  if (/miss|late/.test(q)) return 'In this demo nothing real happens if you miss a payment. In real lending, late fees and credit score impact usually apply, so always check actual terms.'
  if (/which|best/.test(q)) return 'Emergency loans are fast but costlier; Education and Home loans carry lower rates; pick the shortest period you can afford. All fictional here.'
  if (/eligib|limit/.test(q)) return `Your simulated credit limit is ${F.f(db.limit)}. Real eligibility checks are not part of this demo.`
  if (/currency|convert/.test(q)) return `Amounts are stored in PKR and converted for display using demo rates set by the admin (1 PKR = ${F.rate} ${F.cur}). They are not market rates.`
  return 'I am AIM AI (offline demo mode). Ask about installments, loan types, statuses, budgeting or currency. Add a Groq key in Admin Settings for live answers. Everything here is fictional.'
}
const askAI = async (db, F, msgs) => {
  const key = sessionStorage.getItem('aim_groq')
  if (!key || !db.ai.on) return mock(msgs[msgs.length - 1].text, F, db)
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify({ model: db.ai.model, temperature: 0.5, max_tokens: 400, messages: [{ role: 'system', content: SYS }, ...msgs.map(m => ({ role: m.me ? 'user' : 'assistant', content: m.text }))] }) })
  if (!r.ok) throw new Error('Groq request failed (' + r.status + ')')
  return (await r.json()).choices[0].message.content
}
function AI({ db, go, F }) {
  const [msgs, setMsgs] = useState([{ me: 0, text: "Hello! I'm your AIM Loan AI assistant. How can I help you today?", t: Date.now() }]), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), end = useRef()
  useEffect(() => end.current?.scrollIntoView({ behavior: 'smooth' }), [msgs, busy])
  const run = async list => { setBusy(true); setErr(''); try { const text = await askAI(db, F, list); setMsgs([...list, { me: 0, text, t: Date.now() }]) } catch (e) { setErr(e.message) } setBusy(false) }
  const send = t => { t = t.trim(); if (!t || busy) return; const l = [...msgs, { me: 1, text: t, t: Date.now() }]; setMsgs(l); setQ(''); run(l) }
  return (
    <div className="p-4 flex flex-col h-screen pb-4"><Top t="AI Financial Assistant" back={() => go('home')} />
      <div className="flex-1 overflow-auto space-y-2">
        {msgs.map((m, i) => <div key={i} className={`flex ${m.me ? 'justify-end' : ''}`}><div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.me ? 'bg-brand text-white' : 'bg-white border border-line'}`}>{m.text}<p className="text-[10px] opacity-60 mt-1">{new Date(m.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p></div></div>)}
        {busy && <p className="text-mute text-sm animate-pulse">AIM AI is typing…</p>}
        {err && <p className="text-red-600 text-sm">{err} <button className="underline" onClick={() => run(msgs)}>Retry</button></p>}<div ref={end} /></div>
      <div className="flex flex-wrap gap-2 my-2">{['How much will I repay?', 'What if I miss a payment?', 'Which loan is best for me?', 'Check my eligibility'].map(s => <button key={s} onClick={() => send(s)} className="text-xs bg-white border border-line rounded-full px-3 py-1.5">{s}</button>)}
        <button onClick={() => setMsgs(msgs.slice(0, 1))} className="text-xs text-mute px-2">Clear</button></div>
      <div className="flex gap-2"><Inp placeholder="Ask something…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && send(q)} /><button onClick={() => send(q)} className="bg-brand text-white rounded-xl px-4" aria-label="Send"><Send size={18} /></button></div>
    </div>
  )
}

function Analytics({ db, go, F }) {
  const act = db.apps.filter(isActive), inc = 120000, exp = 45000, debt = act.reduce((s, a) => s + info(a).e, 0), dti = Math.round(((debt + exp) / inc) * 100)
  const bars = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((m, i) => ({ m, Income: Math.round((inc - 9000 + i * 1800) * F.rate), Expenses: Math.round((exp + (i % 3) * 2500) * F.rate) }))
  const pie = [['Bills', 40, '#FF7900'], ['Shopping', 30, '#168BFF'], ['Others', 30, '#13C98A']]
  const paid = db.tx.filter(t => t.kind === 'Payment Received').reduce((s, t) => s + t.amt, 0)
  return (
    <div className="p-4 space-y-3"><h2 className="font-bold text-xl">Financial Analytics</h2>
      <div className="grid grid-cols-2 gap-2"><Card><p className="text-xs text-mute">Monthly Income</p><p className="font-bold text-lg">{F.c(inc)}</p></Card><Card><p className="text-xs text-mute">Monthly Expenses</p><p className="font-bold text-lg">{F.c(exp)}</p></Card>
        <Card><p className="text-xs text-mute">Debt-to-Income</p><p className="font-bold text-lg">{dti}% <span className={`text-xs ${dti < 40 ? 'text-emerald-600' : 'text-red-500'}`}>{dti < 40 ? 'Good' : 'High'}</span></p></Card><Card><p className="text-xs text-mute">Total repaid</p><p className="font-bold text-lg">{F.c(paid)}</p></Card></div>
      <Card><p className="font-semibold mb-2">Income vs Expenses ({F.cur})</p><div style={{ height: 180 }}><ResponsiveContainer><BarChart data={bars}><XAxis dataKey="m" tickLine={false} axisLine={false} /><Tooltip formatter={v => F.sym + v.toLocaleString()} /><Bar dataKey="Income" fill="#13C98A" radius={[6, 6, 0, 0]} /><Bar dataKey="Expenses" fill="#FF7900" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
      <Card><p className="font-semibold">Spending Breakdown</p><div className="flex items-center"><div style={{ width: 140, height: 140 }}><ResponsiveContainer><PieChart><Pie data={pie.map(p => ({ n: p[0], v: p[1] }))} dataKey="v" innerRadius={38} outerRadius={60}>{pie.map(p => <Cell key={p[0]} fill={p[2]} />)}</Pie></PieChart></ResponsiveContainer></div>
        <div className="text-sm space-y-1">{pie.map(p => <p key={p[0]}><span style={{ color: p[2] }}>●</span> {p[0]} {p[1]}%</p>)}</div></div></Card>
      <p className="text-xs text-mute">Income and expenses are fictional sample values.</p>
    </div>
  )
}

function Notes({ db, setDB, go }) {
  useEffect(() => { setDB(d => ({ ...d, notes: d.notes.map(n => ({ ...n, read: true })) })) }, [])
  return <div className="p-4"><Top t="Notifications" back={() => go('home')} />{db.notes.length === 0 && <p className="text-mute text-center">You're all caught up.</p>}
    {db.notes.map(n => <div key={n.id} className="bg-white border border-line rounded-2xl p-3 mb-2 text-sm">{n.text}<p className="text-xs text-mute">{D(n.t)}</p></div>)}</div>
}

function Settings({ db, setDB, go, F }) {
  const Row = ({ l, children, onClick }) => <div onClick={onClick} className="flex justify-between items-center py-3 border-b border-line last:border-0">{l}{children}</div>
  return (
    <div className="p-4 space-y-3"><h2 className="font-bold text-xl">Settings</h2>
      <Card className="flex items-center gap-3"><div className="w-12 h-12 rounded-full border-2 border-sky-500 grid place-items-center font-bold text-sky-700">{db.user.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</div><div><p className="font-bold">{db.user.name}</p><p className="text-sm text-mute">{db.user.phone}</p></div></Card>
      <Card className="!py-1"><Row l="Currency"><select value={db.cur} onChange={e => setDB({ ...db, cur: e.target.value })} className="bg-transparent text-mute">{Object.entries(CUR).map(([k, v]) => <option key={k} value={k}>{v[3]} {k} — {v[0]}</option>)}</select></Row>
        <Row l="Notifications" onClick={() => go('notes')}><ChevronRight size={18} /></Row><Row l="AI Assistant" onClick={() => go('ai')}><ChevronRight size={18} /></Row><Row l="Calculator" onClick={() => go('apply', { calc: 1 })}><ChevronRight size={18} /></Row></Card>
      <button onClick={() => go('adminAuth')} className="w-full flex items-center justify-between rounded-2xl p-3.5 text-white font-semibold bg-gradient-to-r from-brand to-brand2 shadow-lg shadow-orange-300/50"><span className="flex gap-2"><Crown /> Admin Settings</span><ChevronRight /></button>
      <Card className="text-xs text-mute">AIM Loan is a fictional fintech simulation. Every loan, payment, balance and approval is fictional. No real money moves. Not affiliated with any bank or wallet.</Card>
      <button className="w-full text-red-600 py-2" onClick={() => { if (confirm('Reset all demo data?')) { localStorage.removeItem('aim_db'); location.reload() } }}>Reset demo data</button>
      <button className="w-full text-mute py-2" onClick={() => { setDB({ ...db, user: null }); go('splash') }}>Log out</button>
    </div>
  )
}

function AdminAuth({ go }) {
  const [p, setP] = useState(''), [e, setE] = useState('')
  return <div className="p-6"><Top t="Admin Access" back={() => go('settings')} /><Card className="space-y-3 text-center"><Crown className="mx-auto text-brand" size={36} /><Inp type="password" placeholder="Demo admin password" value={p} onChange={x => setP(x.target.value)} />{e && <p className="text-red-600 text-sm">{e}</p>}
    <B onClick={() => p === 'admin123' ? go('admin') : setE('Incorrect password.')}>Enter</B><p className="text-xs text-mute">Demo password: admin123. A front-end password is not real security.</p></Card></div>
}

function Admin({ db, setDB, go, F, note }) {
  const [tab, setTab] = useState('AI'), [k, setK] = useState(sessionStorage.getItem('aim_groq') || ''), [show, setShow] = useState(false), [st, setSt] = useState('idle')
  const setStatus = (id, s) => setDB(d => { const a = d.apps.find(x => x.id === id), t = Date.now()
    return note({ ...d, apps: d.apps.map(x => x.id === id ? { ...x, status: s, hist: [...x.hist, [s, t]], ...(s === 'Disbursed' ? { at: t } : {}) } : x), tx: s === 'Disbursed' && a.status !== 'Disbursed' ? [{ id: 'T' + t, kind: 'Loan Disbursed', amt: a.amount, t, in: 1 }, ...d.tx] : d.tx }, `Application ${id} is now ${s}.`) })
  const test = async () => { setSt('testing'); try { const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sessionStorage.getItem('aim_groq') || k) }, body: JSON.stringify({ model: db.ai.model, max_tokens: 5, messages: [{ role: 'user', content: 'ping' }] }) }); setSt(r.ok ? 'ok' : 'fail') } catch { setSt('fail') } }
  const disb = db.apps.filter(a => a.status === 'Disbursed'), tot = disb.reduce((s, a) => s + a.amount, 0), out = disb.reduce((s, a) => s + info(a).out, 0)
  return (
    <div className="p-4"><Top t="Admin Control Center" back={() => go('settings')} />
      <div className="grid grid-cols-3 gap-2 mb-3 text-center">{[['Loans', disb.length], ['Lent', F.c(tot)], ['Outstanding', F.c(out)], ['Pending', db.apps.filter(a => ['Submitted', 'Under Review', 'Verified'].includes(a.status)).length], ['Approved', db.apps.filter(a => a.status === 'Approved').length], ['Rejected', db.apps.filter(a => a.status === 'Rejected').length]].map(([l, v]) => <Card key={l} className="!p-2"><p className="text-[10px] text-mute">{l}</p><p className="font-bold">{v}</p></Card>)}</div>
      <div className="flex gap-2 mb-3">{['AI', 'Applications', 'Rates', 'Data'].map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-full py-2 text-sm ${tab === t ? 'bg-orange-100 text-brand font-semibold' : 'bg-white border border-line'}`}>{t}</button>)}</div>
      {tab === 'AI' && <Card className="space-y-3"><p className="text-xs bg-purple-50 text-purple-700 p-2 rounded-xl">The key is kept in session storage only and can be exposed in a browser. Use a backend proxy in production.</p>
        <div className="relative"><Inp type={show ? 'text' : 'password'} placeholder="Enter your Groq API key…" value={k} onChange={e => setK(e.target.value)} /><button className="absolute right-3 top-3.5" onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
        <B onClick={() => { sessionStorage.setItem('aim_groq', k.trim()); setDB(d => note(d, 'Groq API key saved for this session.')) }}>Save API Key</B>
        <button className="text-red-600 text-sm" onClick={() => { sessionStorage.removeItem('aim_groq'); setK(''); setSt('idle') }}>Remove key</button>
        <select value={MODELS.includes(db.ai.model) ? db.ai.model : ''} onChange={e => setDB({ ...db, ai: { ...db.ai, model: e.target.value } })} className="w-full rounded-xl border border-line p-3 bg-white"><option value="">Custom…</option>{MODELS.map(m => <option key={m}>{m}</option>)}</select>
        <Inp placeholder="Custom model name" value={MODELS.includes(db.ai.model) ? '' : db.ai.model} onChange={e => setDB({ ...db, ai: { ...db.ai, model: e.target.value } })} />
        <label className="flex justify-between text-sm">AI enabled<input type="checkbox" checked={db.ai.on} onChange={e => setDB({ ...db, ai: { ...db.ai, on: e.target.checked } })} className="accent-orange-500 w-5 h-5" /></label>
        <button onClick={test} className="w-full border border-brand text-brand rounded-xl py-2 font-semibold">{st === 'testing' ? 'Testing…' : 'Test connection'}</button>
        {st === 'ok' && <p className="bg-emerald-50 text-emerald-700 rounded-xl p-2 text-sm">Connected ✓ Groq LLM is ready to use.</p>}{st === 'fail' && <p className="bg-red-50 text-red-600 rounded-xl p-2 text-sm">Connection failed. Check the key and model name.</p>}</Card>}
      {tab === 'Applications' && (db.apps.length === 0 ? <p className="text-mute text-center">No applications yet.</p> : db.apps.map(a => <Card key={a.id} className="mb-2"><p className="font-semibold text-sm">{a.id} • {a.type} • {F.c(a.amount)} <Badge s={a.status} /></p>
        <div className="flex flex-wrap gap-1 mt-2">{ALL_STATUS.map(s => <button key={s} disabled={s === a.status} onClick={() => setStatus(a.id, s)} className="text-xs border border-line rounded-full px-2.5 py-1 disabled:bg-orange-100 disabled:text-brand">{s}</button>)}</div></Card>))}
      {tab === 'Rates' && <Card className="space-y-2"><p className="text-xs text-mute">Fictional demo rates (1 PKR =). Not market rates.</p>{Object.entries(CUR).filter(([c]) => c !== 'PKR').map(([c, v]) => <div key={c} className="flex items-center gap-2"><span className="w-20 text-sm">{v[3]} {c}</span><Inp type="number" step="any" value={db.rates[c] ?? v[2]} onChange={e => setDB({ ...db, rates: { ...db.rates, [c]: Math.max(0, +e.target.value) } })} /></div>)}
        <button className="text-sm text-brand" onClick={() => setDB({ ...db, rates: {} })}>Restore default rates</button></Card>}
      {tab === 'Data' && <Card><p className="text-sm mb-3">Users: 1 • Applications: {db.apps.length} • Transactions: {db.tx.length}</p><B onClick={() => { if (confirm('Reset all demo data?')) { localStorage.removeItem('aim_db'); location.reload() } }}>Reset demo data</B></Card>}
    </div>
  )
}

/* ---------- app shell ---------- */
export default function App() {
  const [db, setDB] = useDB(), [nav, setNav] = useState({ s: db.user ? 'home' : 'splash' }), go = (s, p) => { setNav({ s, p }); window.scrollTo(0, 0) }
  const F = useMemo(() => mk(db), [db.cur, db.rates])
  const note = (d, text) => ({ ...d, notes: [{ id: Date.now() + Math.random(), text, t: Date.now(), read: false }, ...d.notes] })
  const P = { db, setDB, go, F, note, nav }
  const S = nav.s, main = ['home', 'loans', 'analytics', 'settings'].includes(S)
  if (!db.user && !['splash', 'auth'].includes(S)) return <Splash go={go} />
  const scr = { splash: <Splash {...P} />, auth: <Auth {...P} />, home: <HomeScr {...P} />, loans: <Loans {...P} />, apply: <Apply {...P} />, track: <Track {...P} />, ai: <AI {...P} />, analytics: <Analytics {...P} />, notes: <Notes {...P} />, settings: <Settings {...P} />, adminAuth: <AdminAuth {...P} />, admin: <Admin {...P} /> }[S]
  return (
    <div className="max-w-md mx-auto min-h-screen bg-bg text-ink relative">
      {S !== 'splash' && S !== 'auth' && <div className="bg-orange-50 text-brand text-[11px] text-center py-1 font-medium">DEMO SIMULATION — NO REAL MONEY</div>}
      <div className={main ? 'pb-20' : ''}>{scr}</div>
      {main && <Nav s={S} go={go} />}
    </div>
  )
}
