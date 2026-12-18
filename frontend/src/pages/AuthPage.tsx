import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BarChart3, Clock, Server, ShieldCheck, Zap } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/api/client';
import { ServerUrlConfig } from '@/components/common/ServerUrlConfig';
import { TickerLogo } from '@/components/common/TickerLogo';
import { useToast } from '@/components/common/ToastProvider';
import { isNativePlatform } from '@/lib/native';
import { AuroraCard } from '@/components/ui/aurora-card';
import { Button } from '@/components/ui/button';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = loginSchema.extend({
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

type AuthFormValues = z.infer<typeof registerSchema>;

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Instant Quick Track',
    desc: 'Start timing spontaneous work or log past sessions in one click.',
  },
  {
    icon: Clock,
    title: 'Server-Authoritative Timers',
    desc: 'Sessions persist reliably in MongoDB across reloads and devices.',
  },
  {
    icon: BarChart3,
    title: 'Executive Analytics',
    desc: 'Track Planned vs Actual effort, Category Mix, and Goal Momentum.',
  },
];

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const nativeApp = isNativePlatform();
  const { login, register: registerUser } = useAuth();
  const { toast } = useToast();

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(mode === 'login' ? loginSchema : registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = async (values: AuthFormValues) => {
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: values.email, password: values.password });
        toast({ title: 'Welcome back!', variant: 'success' });
      } else {
        await registerUser({
          name: values.name,
          email: values.email,
          password: values.password,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        });
        toast({
          title: 'Workspace created',
          description: 'Default categories (Learning, Development, Entertainment) initialized.',
          variant: 'success',
        });
      }
    } catch (err) {
      toast({
        title: mode === 'login' ? 'Sign in failed' : 'Registration failed',
        description: getApiErrorMessage(err),
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 sm:p-8">
      {/* Subtle architectural background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-violet-500/12 blur-3xl"
      />

      <div className="relative z-10 grid w-full max-w-5xl items-center gap-10 lg:grid-cols-12">
        {/* Left Brand Showcase (Desktop) */}
        <div className="hidden space-y-8 lg:col-span-7 lg:block">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.12] bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            Ticker · Time &amp; Focus Workspace
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
              Precision time tracking for{' '}
              <span className="bg-gradient-to-r from-[#d0b3ff] via-primary to-[#70d6ff] bg-clip-text text-transparent">
                deep focus work.
              </span>
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
              Manage spontaneous sessions, planned schedules, recurring reminders, and analytics
              inside one fast, dark-first command workspace.
            </p>
          </div>

          <div className="grid gap-3 max-w-lg">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="glow-box flex items-start gap-3.5 rounded-2xl border border-border/60 bg-card/60 p-3.5 backdrop-blur-sm dark:bg-white/[0.03]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/25">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="mx-auto w-full max-w-md lg:col-span-5">
          <AuroraCard variant="purple" intensity="hero" animate className="w-full">
            <CardHeader className="space-y-2.5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-[#09090b] shadow-lg shadow-primary/30">
                <TickerLogo className="h-full w-full" />
              </div>
              <CardTitle className="text-xl tracking-tight">Ticker</CardTitle>
              <CardDescription>
                {mode === 'login'
                  ? 'Sign in to your personal workspace'
                  : 'Create your personal productivity account'}
              </CardDescription>
            </CardHeader>

            <CardContent className="pb-6">
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {mode === 'register' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Full Name</Label>
                    <Input id="name" placeholder="Alex Mercer" {...form.register('name')} />
                    {form.formState.errors.name && (
                      <p className="text-xs text-destructive">
                        {form.formState.errors.name.message}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    {...form.register('email')}
                  />
                  {form.formState.errors.email && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    {...form.register('password')}
                  />
                  {form.formState.errors.password && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  className="h-10 w-full rounded-xl bg-gradient-to-r from-indigo-500 via-primary to-violet-500 font-semibold text-white shadow-lg shadow-primary/30 hover:opacity-95"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'login'
                      ? 'Sign In'
                      : 'Create Workspace'}
                </Button>
              </form>

              <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>
                  {nativeApp
                    ? 'Native Android session · Bearer token auth'
                    : 'Protected by HttpOnly cookie sessions'}
                </span>
              </div>

              {nativeApp && (
                <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                  <button
                    type="button"
                    onClick={() => setShowServerConfig((prev) => !prev)}
                    className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <Server className="h-3.5 w-3.5 text-primary" />
                    {showServerConfig ? 'Hide Server Settings' : 'Configure Backend Server URL'}
                  </button>
                  {showServerConfig && (
                    <div className="mt-3 border-t border-white/[0.08] pt-3">
                      <ServerUrlConfig
                        compact
                        onSaved={() =>
                          toast({
                            title: 'Server URL saved',
                            description: 'All API calls will now use the updated backend.',
                            variant: 'success',
                          })
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 text-center text-sm">
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      form.clearErrors();
                    }}
                    className="font-medium text-primary hover:underline"
                  >
                    New here? Create an account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      form.clearErrors();
                    }}
                    className="font-medium text-primary hover:underline"
                  >
                    Already have an account? Sign in
                  </button>
                )}
              </div>
            </CardContent>
          </AuroraCard>
        </div>
      </div>
    </div>
  );
}
