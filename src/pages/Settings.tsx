import { useState } from "react";
import { motion } from "framer-motion";
import {
  Settings as SettingsIcon,
  Bell,
  Shield,
  Clock,
  Database,
  Palette,
  Globe,
  Save,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Server,
  Zap,
  Sun,
  Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useTheme } from "@/hooks/useTheme";

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function Settings() {
  // Theme
  const { theme, setTheme } = useTheme();

  // Settings state - these would normally be persisted
  const [settings, setSettings] = useState({
    // Notifications
    emailNotifications: true,
    violationAlerts: true,
    weeklyReports: false,
    
    // Compliance
    complianceThreshold: 70,
    autoFlagNonCompliant: true,
    strictMode: false,
    
    // Scraping
    scrapeInterval: "24",
    maxConcurrent: 5,
    retryAttempts: 3,
    
    // Data
    dataRetention: 7,
    autoCleanup: true,
  });
  
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  // Check server status
  useState(() => {
    fetch(`${API_BASE}/analytics/summary`)
      .then(res => res.ok ? setServerStatus('online') : setServerStatus('offline'))
      .catch(() => setServerStatus('offline'));
  });

  const handleSave = async () => {
    setIsSaving(true);
    // Simulate save - in reality would POST to API
    await new Promise(resolve => setTimeout(resolve, 1000));
    localStorage.setItem('sentinelai_settings', JSON.stringify(settings));
    setIsSaving(false);
    setSaveStatus('success');
    setTimeout(() => setSaveStatus('idle'), 3000);
  };

  const updateSetting = (key: keyof typeof settings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-2 mb-1">
          <SettingsIcon className="w-4 h-4 text-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">Configuration</span>
        </div>
        <h1 className="text-3xl font-display font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">Configure application preferences</p>
      </motion.div>

      {/* Server Status */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="glass neon-border rounded-xl p-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Server className="w-5 h-5 text-muted-foreground" />
            <div>
              <p className="font-medium">Backend Server</p>
              <p className="text-sm text-muted-foreground">{API_BASE}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {serverStatus === 'checking' && (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Checking...</span>
              </>
            )}
            {serverStatus === 'online' && (
              <>
                <div className="w-2 h-2 rounded-full bg-success" />
                <span className="text-sm text-success">Online</span>
              </>
            )}
            {serverStatus === 'offline' && (
              <>
                <div className="w-2 h-2 rounded-full bg-destructive" />
                <span className="text-sm text-destructive">Offline</span>
              </>
            )}
          </div>
        </div>
      </motion.div>

      {/* Appearance Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
      >
        <Card className="glass neon-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Palette className="w-5 h-5 text-purple-400" />
              Appearance
            </CardTitle>
            <CardDescription>Customize the look and feel</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Theme</Label>
                <p className="text-sm text-muted-foreground">Choose light or dark mode</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={theme === 'light' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('light')}
                  className={`gap-2 ${theme === 'light' ? 'bg-primary text-primary-foreground' : 'glass border-border/50'}`}
                >
                  <Sun className="w-4 h-4" />
                  Light
                </Button>
                <Button
                  variant={theme === 'dark' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTheme('dark')}
                  className={`gap-2 ${theme === 'dark' ? 'bg-primary text-primary-foreground' : 'glass border-border/50'}`}
                >
                  <Moon className="w-4 h-4" />
                  Dark
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Notifications */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
      >
        <Card className="glass neon-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell className="w-5 h-5 text-primary" />
              Notifications
            </CardTitle>
            <CardDescription>Configure alert preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Email Notifications</Label>
                <p className="text-sm text-muted-foreground">Receive alerts via email</p>
              </div>
              <Switch
                checked={settings.emailNotifications}
                onCheckedChange={(v) => updateSetting('emailNotifications', v)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Violation Alerts</Label>
                <p className="text-sm text-muted-foreground">Instant alerts for new violations</p>
              </div>
              <Switch
                checked={settings.violationAlerts}
                onCheckedChange={(v) => updateSetting('violationAlerts', v)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Weekly Reports</Label>
                <p className="text-sm text-muted-foreground">Weekly compliance summary</p>
              </div>
              <Switch
                checked={settings.weeklyReports}
                onCheckedChange={(v) => updateSetting('weeklyReports', v)}
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Compliance Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <Card className="glass neon-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield className="w-5 h-5 text-success" />
              Compliance Rules
            </CardTitle>
            <CardDescription>Configure compliance checking behavior</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Compliance Threshold (%)</Label>
                <p className="text-sm text-muted-foreground">Minimum score to be compliant</p>
              </div>
              <Select 
                value={String(settings.complianceThreshold)} 
                onValueChange={(v) => updateSetting('complianceThreshold', Number(v))}
              >
                <SelectTrigger className="w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="50">50%</SelectItem>
                  <SelectItem value="60">60%</SelectItem>
                  <SelectItem value="70">70%</SelectItem>
                  <SelectItem value="80">80%</SelectItem>
                  <SelectItem value="90">90%</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto-flag Non-compliant</Label>
                <p className="text-sm text-muted-foreground">Automatically flag products below threshold</p>
              </div>
              <Switch
                checked={settings.autoFlagNonCompliant}
                onCheckedChange={(v) => updateSetting('autoFlagNonCompliant', v)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Strict Mode</Label>
                <p className="text-sm text-muted-foreground">Require all mandatory fields</p>
              </div>
              <Switch
                checked={settings.strictMode}
                onCheckedChange={(v) => updateSetting('strictMode', v)}
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Scraping Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
      >
        <Card className="glass neon-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Zap className="w-5 h-5 text-cyan-400" />
              Scraping Configuration
            </CardTitle>
            <CardDescription>Configure web scraping behavior</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Scrape Interval</Label>
                <p className="text-sm text-muted-foreground">Hours between automatic scans</p>
              </div>
              <Select 
                value={settings.scrapeInterval} 
                onValueChange={(v) => updateSetting('scrapeInterval', v)}
              >
                <SelectTrigger className="w-32">
                  <Clock className="w-4 h-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">6 hours</SelectItem>
                  <SelectItem value="12">12 hours</SelectItem>
                  <SelectItem value="24">24 hours</SelectItem>
                  <SelectItem value="48">48 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Max Concurrent Requests</Label>
                <p className="text-sm text-muted-foreground">Parallel scraping limit</p>
              </div>
              <Input
                type="number"
                min={1}
                max={10}
                value={settings.maxConcurrent}
                onChange={(e) => updateSetting('maxConcurrent', Number(e.target.value))}
                className="w-20 text-center"
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Retry Attempts</Label>
                <p className="text-sm text-muted-foreground">Retries on failed scrapes</p>
              </div>
              <Input
                type="number"
                min={0}
                max={5}
                value={settings.retryAttempts}
                onChange={(e) => updateSetting('retryAttempts', Number(e.target.value))}
                className="w-20 text-center"
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Data Management */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="glass neon-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Database className="w-5 h-5 text-warning" />
              Data Management
            </CardTitle>
            <CardDescription>Configure data retention policies</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Data Retention (Days)</Label>
                <p className="text-sm text-muted-foreground">How long to keep product data</p>
              </div>
              <Select 
                value={String(settings.dataRetention)} 
                onValueChange={(v) => updateSetting('dataRetention', Number(v))}
              >
                <SelectTrigger className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 day</SelectItem>
                  <SelectItem value="7">7 days</SelectItem>
                  <SelectItem value="14">14 days</SelectItem>
                  <SelectItem value="30">30 days</SelectItem>
                  <SelectItem value="90">90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto Cleanup</Label>
                <p className="text-sm text-muted-foreground">Automatically remove expired data</p>
              </div>
              <Switch
                checked={settings.autoCleanup}
                onCheckedChange={(v) => updateSetting('autoCleanup', v)}
              />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Save Button */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="flex justify-end gap-3"
      >
        {saveStatus === 'success' && (
          <div className="flex items-center gap-2 text-success">
            <CheckCircle className="w-4 h-4" />
            <span className="text-sm">Settings saved</span>
          </div>
        )}
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="min-w-32"
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="w-4 h-4 mr-2" />
              Save Settings
            </>
          )}
        </Button>
      </motion.div>
    </div>
  );
}
