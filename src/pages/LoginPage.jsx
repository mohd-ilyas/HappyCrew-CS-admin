import { useState } from 'react';
import { ShieldCheck, ArrowUpRight } from 'lucide-react';

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('CS ADMIN');
  const [password, setPassword] = useState('happyride-cs');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password.trim()) {
      setError('USERNAME / CS ID AND PASSWORD ARE REQUIRED.');
      return;
    }
    setError('');
    onLogin({
      username: trimmedUser.toUpperCase(),
      loggedInAt: new Date().toISOString(),
    });
  }

  return (
    <div className="min-h-screen bg-white text-black flex flex-col justify-between selection:bg-black selection:text-white">
      <div className="border-b-2 border-black px-4 py-2 flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider bg-neutral-50">
        <span>EVORES TECHNOLOGY LLP // OPS GATE</span>
        <span>SESSION AUTHENTICATION</span>
      </div>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md border-2 border-black bg-white shadow-[4px_4px_0px_0px_#000]">
          {/* Top Brand Strip */}
          <div className="border-b-2 border-black p-5 flex items-center justify-between bg-neutral-50">
            <div className="inline-flex items-center gap-2.5">
              <div className="bg-black text-white font-black text-xs leading-none px-2.5 py-1.5 uppercase text-left">
                <div>Happy</div>
                <div>Ride</div>
              </div>
              <div className="h-8 w-px bg-black" />
              <div className="flex flex-col items-start leading-none">
                <span className="font-mono text-[9px] font-bold tracking-[0.22em] uppercase text-neutral-700 mb-1">
                  PORTAL
                </span>
                <span className="bg-black text-white font-mono text-[9px] font-bold px-1.5 py-0.5 uppercase">
                  CUSTOMER SUPPORT
                </span>
              </div>
            </div>
            <ShieldCheck size={20} strokeWidth={2.2} />
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="p-5 space-y-4 font-mono">
            <div>
              <h1 className="font-sans text-lg font-black uppercase tracking-tight">
                CS ADMIN SIGN IN
              </h1>
              <p className="text-[10px] uppercase text-neutral-600 mt-0.5">
                ENTER CREDENTIALS TO ACCESS OPERATIONS DASHBOARD
              </p>
            </div>

            {error && (
              <div className="border border-black bg-black text-white px-3 py-2 text-[10px] font-bold uppercase">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="cs-username"
                className="block text-[10px] font-bold uppercase mb-1"
              >
                Username / CS ID
              </label>
              <input
                id="cs-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="CS ADMIN"
                className="w-full border border-black px-3 py-2 text-xs uppercase bg-white focus:outline-none focus:bg-neutral-50"
                autoComplete="username"
              />
            </div>

            <div>
              <label
                htmlFor="cs-password"
                className="block text-[10px] font-bold uppercase mb-1"
              >
                Password
              </label>
              <input
                id="cs-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-black px-3 py-2 text-xs bg-white focus:outline-none focus:bg-neutral-50"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-black text-white border border-black py-2.5 text-xs font-bold uppercase shadow-[2px_2px_0px_0px_#000] hover:bg-neutral-800 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-colors cursor-pointer"
            >
              <span>Sign In</span>
              <ArrowUpRight size={14} />
            </button>
          </form>
        </div>
      </main>

      <footer className="border-t border-black py-2 px-4 text-center font-mono text-[10px] uppercase tracking-wider bg-neutral-50">
        All Rights Reserved with EvoRES Technology LLP
      </footer>
    </div>
  );
}
