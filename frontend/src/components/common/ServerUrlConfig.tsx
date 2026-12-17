import { useState } from 'react';
import axios from 'axios';
import { CheckCircle2, Globe, Loader2, Server, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DEFAULT_NATIVE_API_URL,
  getNativeApiUrlSync,
  normalizeApiUrl,
  setNativeApiUrl,
} from '@/lib/native';

interface ServerUrlConfigProps {
  onSaved?: (url: string) => void;
  compact?: boolean;
}

export function ServerUrlConfig({ onSaved, compact = false }: ServerUrlConfigProps) {
  const [url, setUrl] = useState(() => getNativeApiUrlSync());
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const handleTest = async () => {
    const normalized = normalizeApiUrl(url);
    setTesting(true);
    setStatus(null);
    try {
      const res = await axios.get(`${normalized}/health`, { timeout: 5000 });
      if (res.data?.status === 'ok') {
        setStatus({ ok: true, message: `Connected to ${normalized}` });
      } else {
        setStatus({ ok: false, message: 'Server responded, but health check format was unexpected.' });
      }
    } catch {
      setStatus({
        ok: false,
        message: 'Could not reach server. Verify backend is running, Wi-Fi IP, and port.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await setNativeApiUrl(url);
      setUrl(saved);
      setStatus({ ok: true, message: `Saved: ${saved}` });
      onSaved?.(saved);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={compact ? 'space-y-3' : 'space-y-3.5'}>
      <div className="space-y-1.5">
        <Label htmlFor="native-server-url" className="flex items-center gap-1.5 text-xs">
          <Server className="h-3.5 w-3.5 text-primary" />
          Backend API URL
        </Label>
        <Input
          id="native-server-url"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            setStatus(null);
          }}
          placeholder="http://10.0.2.2:5000/api"
          className="font-mono text-xs"
          autoCapitalize="none"
          autoCorrect="off"
        />
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Emulator: <code className="text-foreground">http://10.0.2.2:5000/api</code> · Real phone
          on same Wi-Fi: <code className="text-foreground">http://YOUR_PC_IP:5000/api</code> ·
          Production: <code className="text-foreground">https://your-api.com/api</code>
        </p>
      </div>

      {status && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
            status.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span className="break-all">{status.message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={handleTest} disabled={testing}>
          {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
          Test Connection
        </Button>
        <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save URL'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-xs text-muted-foreground"
          onClick={() => {
            setUrl(DEFAULT_NATIVE_API_URL);
            setStatus(null);
          }}
        >
          Reset Default
        </Button>
      </div>
    </div>
  );
}
