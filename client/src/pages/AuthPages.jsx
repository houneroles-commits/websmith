import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  EyeOff,
  Briefcase,
  Code2,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { Button, Card, Input, Select } from '../components/UI.jsx';
import { BrandLogo } from '../components/Layout.jsx';
import { PostLoginLoader } from '../components/PostLoginLoader.jsx';
import { apiRequest } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: 'bg-[var(--border-subtle)]' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-[var(--semantic-error)]' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-[var(--semantic-warning)]' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-[var(--accent)]' };
  return { score: 4, label: 'Strong', color: 'bg-[var(--semantic-success)]' };
}

export function AuthSplitPage({ initialMode = 'login' }) {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(initialMode); // 'login' | 'signup'
  const [direction, setDirection] = useState(1);

  // Shared state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [postLoginState, setPostLoginState] = useState(null);

  // Signup state
  const [role, setRole] = useState(searchParams.get('role') === 'developer' ? 'developer' : 'client');
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('US');
  const [companyName, setCompanyName] = useState('');
  const [primarySkillsText, setPrimarySkillsText] = useState('React, TypeScript, Node.js');
  const [yearsExperience, setYearsExperience] = useState('4');
  const [acceptTerms, setAcceptTerms] = useState(true);

  const { loginWithToken, pushToast } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (next) => {
    if (next === mode) return;
    setDirection(next === 'signup' ? 1 : -1);
    setError('');
    setMode(next);
  };

  const redirectByRole = (r, name) => {
    setPostLoginState({
      title: `Welcome, ${name || 'back'}`,
      subtitle: `Loading your ${r} dashboard...`,
    });
    setTimeout(() => {
      if (r === 'client') navigate('/client/dashboard');
      else if (r === 'developer') navigate('/developer/dashboard');
      else navigate('/admin/overview');
    }, 1100);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await loginWithToken(data.token, data.user);
      redirectByRole(data.user.role, data.user?.profile?.full_name?.split(' ')[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!acceptTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const primarySkills = primarySkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          role,
          fullName,
          country,
          timezone,
          preferredCurrency: 'USD',
          companyName: role === 'client' ? companyName : undefined,
          primarySkills: role === 'developer' ? primarySkills : [],
          yearsExperience: role === 'developer' ? Number(yearsExperience || 0) : 0,
        }),
      });
      await loginWithToken(data.token, data.user);
      pushToast('Welcome to Websmith!', 'Your account is ready.');
      redirectByRole(data.user.role, fullName.split(' ')[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          email: email || 'google.client@websmith.dev',
          fullName: fullName || 'Google Demo User',
          googleId: `g_${Date.now()}`,
          role: mode === 'signup' ? role : 'client',
        }),
      });
      await loginWithToken(data.token, data.user);
      pushToast('Signed in with Google', 'Welcome to Websmith!');
      redirectByRole(data.user.role, data.user?.profile?.full_name?.split(' ')[0]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const strength = getPasswordStrength(password);

  if (postLoginState) {
    return (
      <PostLoginLoader
        title={postLoginState.title}
        subtitle={postLoginState.subtitle}
      />
    );
  }

  return (
    <div
      className="relative min-h-[calc(100vh-4rem)] w-full flex items-center justify-center px-4 sm:px-8 py-10 bg-cover bg-center"
      style={{ backgroundImage: "url('/auth-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-[#0B0F19]/15 dark:bg-[#0B0F19]/45 pointer-events-none" />
      <div className="relative z-10 w-full max-w-5xl mx-auto">
      <div className="rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
        {/* Branded Animated Side Panel */}
        <div className="lg:col-span-5 bg-[#1C1C1E] text-[#FAF7F2] p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          {/* Looping background animation darkened to match card charcoal */}
          <video
            src="/animated_coder.mp4"
            autoPlay
            loop
            muted
            playsInline
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#1C1C1E]/80 via-[#1C1C1E]/70 to-[#1C1C1E]/90 pointer-events-none" />

          <div className="relative z-10">
            <BrandLogo onDark />
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${mode}-${role}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 space-y-5 my-8"
            >
              <h2 className="font-display text-3xl font-bold leading-tight text-[#FAF7F2]">
                {mode === 'login'
                  ? 'Pick up right where your build left off.'
                  : role === 'client'
                  ? 'Hire vetted web smiths with milestone escrow.'
                  : 'Ship flagship sites and get paid reliably.'}
              </h2>
              <p className="text-sm text-[#E2E5EC] leading-relaxed">
                {mode === 'login'
                  ? 'Access your project chatrooms, review deliverables, and manage international escrow payouts.'
                  : role === 'client'
                  ? 'Post your technical scope in minutes, compare proposals, and release funds only when you approve.'
                  : 'Complete your profile for admin vetting, bid on funded briefs, and receive Stripe Connect payouts worldwide.'}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="relative z-10 space-y-2.5 pt-6 border-t border-[#FAF7F2]/15 text-xs text-[#D4D0C8]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FF5A1F]" />
              <span>Stripe Connect escrow & dispute arbitration</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#FF5A1F]" />
              <span>Multi-currency FX & timezone-aware chat</span>
            </div>
          </div>
        </div>

        {/* Form Panel with Sliding Mode Switch */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between overflow-hidden">
          {/* Gliding Tab Switcher */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="relative inline-grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] w-full max-w-xs">
              {['login', 'signup'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => switchMode(tab)}
                  className={`relative z-10 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    mode === tab ? 'text-[#1C1C1E]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {mode === tab && (
                    <motion.span
                      layoutId="authTab"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[var(--accent)] -z-10"
                    />
                  )}
                  {tab === 'login' ? 'Log in' : 'Sign up'}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait" custom={direction}>
            {mode === 'login' ? (
              <motion.form
                key="login-panel"
                custom={direction}
                initial={{ opacity: 0, x: direction * 36 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -36 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleLogin}
                className="space-y-4 flex-1"
              >
                <div>
                  <h1 className="font-display text-2xl font-bold">Sign in to Websmith</h1>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Enter your credentials or use a quick demo account below.
                  </p>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] px-4 py-3 text-xs font-medium"
                  >
                    {error}
                  </motion.div>
                )}

                <Input
                  label="Email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                />

                <div className="relative">
                  <Input
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-8 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="rounded border-[var(--border-strong)]"
                    />
                    <span>Remember me</span>
                  </label>
                  <Link to="/reset-password" className="font-semibold text-[var(--accent-text)] hover:underline">
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Signing in...' : 'Log in'}
                </Button>

                <Button type="button" variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={loading}>
                  Continue with Google
                </Button>

                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Quick Demo Accounts (Password123!)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Client', email: 'client@websmith.dev' },
                      { label: 'Developer', email: 'dev@websmith.dev' },
                      { label: 'Admin', email: 'admin@websmith.dev' },
                    ].map((demo) => (
                      <button
                        key={demo.label}
                        type="button"
                        onClick={() => {
                          setEmail(demo.email);
                          setPassword('Password123!');
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent)] text-xs font-medium cursor-pointer"
                      >
                        {demo.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.form>
            ) : (
              <motion.form
                key="signup-panel"
                custom={direction}
                initial={{ opacity: 0, x: direction * 36 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction * -36 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                onSubmit={handleSignup}
                className="space-y-4 flex-1"
              >
                {/* Role Chooser */}
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      id: 'client',
                      icon: Briefcase,
                      title: "I'm a Client",
                      desc: 'Post projects & hire vetted smiths',
                    },
                    {
                      id: 'developer',
                      icon: Code2,
                      title: "I'm a Developer",
                      desc: 'Apply to briefs & earn via escrow',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRole(opt.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        role === opt.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <opt.icon className="w-4 h-4 text-[var(--accent-text)] mb-1.5" />
                      <div className="text-sm font-bold">{opt.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{opt.desc}</div>
                    </button>
                  ))}
                </div>

                {error && (
                  <div className="rounded-xl bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] px-4 py-3 text-xs font-medium">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Full Name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                  />
                  <Select label="Country" value={country} onChange={(e) => setCountry(e.target.value)}>
                    <option value="US">United States</option>
                    <option value="GB">United Kingdom</option>
                    <option value="DE">Germany</option>
                    <option value="SE">Sweden</option>
                    <option value="CA">Canada</option>
                    <option value="AU">Australia</option>
                    <option value="JP">Japan</option>
                    <option value="SG">Singapore</option>
                  </Select>
                </div>

                <Input
                  label="Work Email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@studio.com"
                />

                <div className="space-y-1.5">
                  <div className="relative">
                    <Input
                      label="Password (min 8 characters)"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-8 text-[var(--text-muted)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {password && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full transition-all ${strength.color}`}
                          style={{ width: `${(strength.score / 4) * 100}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">{strength.label}</span>
                    </div>
                  )}
                </div>

                {role === 'client' ? (
                  <Input
                    label="Company Name (Optional)"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Acme Studio"
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <Input
                        label="Primary Skills"
                        value={primarySkillsText}
                        onChange={(e) => setPrimarySkillsText(e.target.value)}
                        placeholder="React, Next.js, Node.js"
                        required
                      />
                    </div>
                    <Input
                      label="Years Exp."
                      type="number"
                      min="0"
                      max="50"
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(e.target.value)}
                      required
                    />
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="rounded border-[var(--border-strong)]"
                  />
                  <span>I agree to the Websmith Terms of Service and Escrow Policy.</span>
                </label>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? 'Creating account...' : `Create ${role === 'client' ? 'Client' : 'Developer'} Account`}
                </Button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  return <AuthSplitPage initialMode="login" />;
}

export function SignupPage() {
  return <AuthSplitPage initialMode="signup" />;
}

export function ResetPasswordPage() {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState('request');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
      if (res.resetToken) setToken(res.resetToken);
      setStep('confirm');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setMessage(res.message);
      setStep('done');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div
      className="relative min-h-[calc(100vh-4rem)] w-full flex items-center justify-center px-4 sm:px-8 py-10 bg-cover bg-center"
      style={{ backgroundImage: "url('/auth-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-[#0B0F19]/15 dark:bg-[#0B0F19]/45 pointer-events-none" />
      <div className="relative z-10 w-full max-w-md mx-auto">
      <Card className="space-y-4 shadow-2xl">
        <h1 className="font-display text-2xl font-bold">Reset Password</h1>
        {message && (
          <div className="rounded-xl bg-[var(--semantic-success-bg)] text-[var(--semantic-success)] p-3 text-xs">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-[var(--semantic-error-bg)] text-[var(--semantic-error)] p-3 text-xs">
            {error}
          </div>
        )}
        {step === 'request' && (
          <form onSubmit={handleRequest} className="space-y-4">
            <Input
              label="Account Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}
        {step === 'confirm' && (
          <form onSubmit={handleConfirm} className="space-y-4">
            <Input label="Reset Token" required value={token} onChange={(e) => setToken(e.target.value)} />
            <Input
              label="New Password"
              type="password"
              minLength={8}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit" className="w-full">
              Update Password
            </Button>
          </form>
        )}
        {step === 'done' && (
          <Link to="/login">
            <Button className="w-full">Return to Sign In</Button>
          </Link>
        )}
      </Card>
      </div>
    </div>
  );
}
