import { FormEvent, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  ArrowUpRight,
} from 'lucide-react';
import {
  ClientIdRecord,
  ClientIdRole,
  Language,
  MatchFixture,
  SheetEntry,
} from '../types/exchange';
import { calcEntryImpacts, formatCredits } from '../utils/calculations';

interface IdManagerViewProps {
  clientIds: ClientIdRecord[];
  entries: SheetEntry[];
  matches: MatchFixture[];
  lang: Language;
  onCreateId: (record: Omit<ClientIdRecord, 'id' | 'createdAt' | 'active'>) => void;
  onToggleIdActive: (id: string) => void;
  onDeleteId: (id: string) => void;
  onUseIdInSheet: (record: ClientIdRecord) => void;
}

function generateNextCode(existing: ClientIdRecord[]): string {
  const nums = existing
    .map((r) => {
      const m = r.code.match(/(\d+)$/);
      return m ? Number(m[1]) : 1000;
    })
    .filter((n) => Number.isFinite(n));
  const max = nums.length > 0 ? Math.max(...nums) : 1000;
  return `MX-${max + 1}`;
}

function generatePasscode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function IdManagerView({
  clientIds,
  entries,
  matches,
  lang,
  onCreateId,
  onToggleIdActive,
  onDeleteId,
  onUseIdInSheet,
}: IdManagerViewProps) {
  const isUr = lang === 'ur';
  const [code, setCode] = useState(() => generateNextCode(clientIds));
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState(() => generatePasscode());
  const [role, setRole] = useState<ClientIdRole>('CUSTOMER');
  const [creditLimit, setCreditLimit] = useState('0');
  const [commissionPct, setCommissionPct] = useState('2');
  const [partnershipPct, setPartnershipPct] = useState('0');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | ClientIdRole>('ALL');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const matchMap = useMemo(() => new Map(matches.map((m) => [m.id, m])), [matches]);

  const statsByName = useMemo(() => {
    const map = new Map<string, { count: number; volume: number; net: number }>();
    for (const entry of entries) {
      const key = entry.partyName.toLowerCase();
      const prev = map.get(key) ?? { count: 0, volume: 0, net: 0 };
      const impact = calcEntryImpacts(entry, matchMap.get(entry.matchId));
      prev.count += 1;
      prev.volume += entry.amount;
      if (impact.settledBookGross !== null) {
        prev.net += impact.settledBookGross + impact.commissionAmount;
      }
      map.set(key, prev);
    }
    return map;
  }, [entries, matchMap]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!username.trim()) {
      const slug = val
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (slug) setUsername(slug);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanCode = (code.trim() || generateNextCode(clientIds)).toUpperCase();
    const cleanUsername = (
      username.trim() || cleanName.toLowerCase().replace(/\s+/g, '_')
    ).replace(/\s+/g, '_');

    if (!cleanName) {
      setFormError(isUr ? 'براہ کرم نام لکھیں۔' : 'Please enter a display name.');
      return;
    }
    if (clientIds.some((r) => r.code.toLowerCase() === cleanCode.toLowerCase())) {
      setFormError(isUr ? 'یہ ID کوڈ پہلے سے موجود ہے۔' : 'This ID code already exists.');
      return;
    }

    onCreateId({
      code: cleanCode,
      name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
      username: cleanUsername || cleanCode.toLowerCase(),
      passcode: passcode.trim() || generatePasscode(),
      role,
      creditLimit: Math.max(0, Number(creditLimit) || 0),
      commissionPct: Math.max(0, Math.min(25, Number(commissionPct) || 0)),
      partnershipPct: Math.max(0, Math.min(100, Number(partnershipPct) || 0)),
      notes: notes.trim() || undefined,
    });

    setFormError('');
    setName('');
    setUsername('');
    setNotes('');
    setCode(generateNextCode([...clientIds, { code: cleanCode } as ClientIdRecord]));
    setPasscode(generatePasscode());
  };

  const handleCopySlip = async (rec: ClientIdRecord) => {
    const slip = [
      `MAMAEXCH70 Demo Sheet ID`,
      `ID: ${rec.code}`,
      `Name: ${rec.name}`,
      `Username: ${rec.username}`,
      `Role: ${rec.role}`,
      `Demo Code: ${rec.passcode}`,
      `Limit: ${rec.creditLimit > 0 ? formatCredits(rec.creditLimit) : 'Unlimited'}`,
      `Comm: ${rec.commissionPct}% | Partner: ${rec.partnershipPct}%`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(slip);
      setCopiedId(rec.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === rec.id ? null : prev)), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const filteredIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientIds.filter((rec) => {
      if (roleFilter !== 'ALL' && rec.role !== roleFilter) return false;
      if (!q) return true;
      return `${rec.code} ${rec.name} ${rec.username} ${rec.role} ${rec.notes ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [clientIds, search, roleFilter]);

  const roleCounts = useMemo(
    () => ({
      total: clientIds.length,
      customers: clientIds.filter((r) => r.role === 'CUSTOMER').length,
      agents: clientIds.filter((r) => r.role === 'AGENT').length,
      uplines: clientIds.filter((r) => r.role === 'UPLINE').length,
    }),
    [clientIds]
  );

  return (
    <div className="space-y-4">
      {/* Header Summary Bar */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-slate-600">
            {isUr ? 'کل بنائی گئی IDs' : 'Total IDs'}
          </div>
          <div className="mt-0.5 font-mono text-lg font-extrabold text-[#0F172A] tabular-nums">
            {roleCounts.total}
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-slate-600">
            {isUr ? 'کسٹمر IDs' : 'Customer IDs'}
          </div>
          <div className="mt-0.5 font-mono text-lg font-extrabold text-[#0B5EA8] tabular-nums">
            {roleCounts.customers}
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-slate-600">
            {isUr ? 'ایجنٹ IDs' : 'Agent IDs'}
          </div>
          <div className="mt-0.5 font-mono text-lg font-extrabold text-emerald-700 tabular-nums">
            {roleCounts.agents}
          </div>
        </div>
        <div className="bg-white px-3.5 py-2.5">
          <div className="text-[11px] font-semibold text-slate-600">
            {isUr ? 'اپ لائن / باس IDs' : 'Upline / Boss IDs'}
          </div>
          <div className="mt-0.5 font-mono text-lg font-extrabold text-[#B45309] tabular-nums">
            {roleCounts.uplines}
          </div>
        </div>
      </div>

      {/* Create New ID Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-sky-200 bg-sky-50/60 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F172A]">
            <UserPlus className="h-4 w-4 text-[#0B65B8]" />
            {isUr ? 'نئی ID بنائیں (کسٹمر / ایجنٹ / اپ لائن)' : 'Create New Sheet ID (Customer / Agent / Upline)'}
          </h3>
          <span className="text-[11px] font-medium text-slate-600">
            {isUr
              ? 'یہ ڈیمو شیٹ IDs صرف آپ کے براؤزر میں محفوظ ہوتی ہیں۔'
              : 'Local demo sheet IDs saved in browser storage only.'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
              {isUr ? 'ID کوڈ' : 'ID Code'}
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                dir="ltr"
                placeholder="MX-1005"
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-bold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCode(generateNextCode(clientIds))}
                title={isUr ? 'نیا کوڈ' : 'Generate Code'}
                className="cursor-pointer rounded border border-slate-300 bg-white px-2 text-slate-600 hover:bg-slate-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
              {isUr ? 'نام (Party / Boss)' : 'Display Name'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder={isUr ? 'مثلاً حمزہ خان' : 'e.g. Hamza Khan'}
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
              {isUr ? 'یوزرنیم (Login Handle)' : 'Username'}
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              dir="ltr"
              placeholder="hamza_70"
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
              {isUr ? 'رول (قسم)' : 'Account Role'}
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as ClientIdRole)}
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs font-bold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
            >
              <option value="CUSTOMER">{isUr ? 'کسٹمر (Customer)' : 'Customer'}</option>
              <option value="AGENT">{isUr ? 'ایجنٹ (Agent)' : 'Agent'}</option>
              <option value="UPLINE">{isUr ? 'اپ لائن / اوپر والا (Upline)' : 'Upline / Master Boss'}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
              {isUr ? 'ڈیمو کوڈ / پاس ورڈ' : 'Demo Passcode'}
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                dir="ltr"
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setPasscode(generatePasscode())}
                title={isUr ? 'نیا کوڈ' : 'Regenerate'}
                className="cursor-pointer rounded border border-slate-300 bg-white px-2 text-slate-600 hover:bg-slate-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-700">
              {isUr ? 'لمٹ (0 = لامحدود)' : 'Credit Limit (0 = Unlimited)'}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              dir="ltr"
              className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                {isUr ? 'کمیشن %' : 'Comm %'}
              </label>
              <input
                type="number"
                min="0"
                max="25"
                step="0.1"
                value={commissionPct}
                onChange={(e) => setCommissionPct(e.target.value)}
                dir="ltr"
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                {isUr ? 'پارٹنر %' : 'Part %'}
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={partnershipPct}
                onChange={(e) => setPartnershipPct(e.target.value)}
                dir="ltr"
                className="w-full rounded border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded bg-[#0B65B8] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#095397]"
            >
              <Plus className="h-4 w-4" />
              {isUr ? 'ID بنائیں اور شامل کریں' : 'Create & Save ID'}
            </button>
          </div>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={isUr ? 'اختیاری نوٹ (مثلاً شہر، فون، حوالہ)...' : 'Optional note (city, ref, phone)...'}
          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
        />

        {formError && <p className="text-xs font-semibold text-[#B91C1C]">{formError}</p>}
      </form>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isUr ? 'ID، نام یا یوزرنیم تلاش کریں...' : 'Search ID, name, username...'}
            className="w-56 rounded border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'ALL' | ClientIdRole)}
          className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#0B65B8] focus:outline-none"
        >
          <option value="ALL">{isUr ? 'تمام رولز' : 'All Roles'}</option>
          <option value="CUSTOMER">{isUr ? 'کسٹمر' : 'Customers'}</option>
          <option value="AGENT">{isUr ? 'ایجنٹ' : 'Agents'}</option>
          <option value="UPLINE">{isUr ? 'اپ لائن' : 'Uplines'}</option>
        </select>
      </div>

      {/* IDs Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 sheet-scroll">
        <table className="w-full min-w-[920px] border-collapse text-xs">
          <thead>
            <tr className="bg-[#1E293B] text-white">
              <th className="px-2.5 py-2.5 text-start font-semibold">{isUr ? 'ID کوڈ' : 'ID Code'}</th>
              <th className="px-2.5 py-2.5 text-start font-semibold">{isUr ? 'نام / یوزرنیم' : 'Name / Username'}</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">{isUr ? 'رول' : 'Role'}</th>
              <th className="px-2.5 py-2.5 text-start font-semibold">{isUr ? 'ڈیمو کوڈ' : 'Demo Code'}</th>
              <th className="px-2.5 py-2.5 text-right font-semibold">{isUr ? 'لمٹ' : 'Limit'}</th>
              <th className="px-2.5 py-2.5 text-right font-semibold">{isUr ? 'کمیشن / پارٹ' : 'Comm / Part'}</th>
              <th className="px-2.5 py-2.5 text-right font-semibold">{isUr ? 'انٹریز / نیٹ' : 'Entries / Net'}</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">{isUr ? 'اسٹیٹس' : 'Status'}</th>
              <th className="px-2.5 py-2.5 text-center font-semibold">{isUr ? 'ایکشن' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {filteredIds.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-xs text-slate-500">
                  {isUr ? 'کوئی ID نہیں ملی۔' : 'No matching IDs found.'}
                </td>
              </tr>
            ) : (
              filteredIds.map((rec) => {
                const stats = statsByName.get(rec.name.toLowerCase()) ?? { count: 0, volume: 0, net: 0 };
                const revealed = Boolean(revealedIds[rec.id]);
                const isCopied = copiedId === rec.id;

                return (
                  <tr key={rec.id} className={rec.active ? 'hover:bg-slate-50' : 'bg-slate-50/70 opacity-75'}>
                    <td className="px-2.5 py-2 font-mono font-extrabold text-[#0B5EA8] whitespace-nowrap" dir="ltr">
                      {rec.code}
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="font-bold text-[#0F172A]">{rec.name}</div>
                      <div className="font-mono text-[11px] text-slate-500" dir="ltr">
                        @{rec.username}
                        {rec.notes ? ` · ${rec.notes}` : ''}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-center font-bold whitespace-nowrap">
                      <span
                        className={
                          rec.role === 'UPLINE'
                            ? 'text-[#B45309]'
                            : rec.role === 'AGENT'
                            ? 'text-emerald-700'
                            : 'text-[#0B5EA8]'
                        }
                      >
                        {rec.role}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 font-mono text-[11px]" dir="ltr">
                        <span className="font-bold text-[#0F172A]">
                          {revealed ? rec.passcode : '••••••'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [rec.id]: !prev[rec.id] }))
                          }
                          className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-[#0F172A]"
                          aria-label={revealed ? 'Hide code' : 'Show code'}
                        >
                          {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-semibold tabular-nums whitespace-nowrap" dir="ltr">
                      {rec.creditLimit > 0 ? formatCredits(rec.creditLimit) : isUr ? 'لامحدود' : 'Unlimited'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap" dir="ltr">
                      {rec.commissionPct}% / {rec.partnershipPct}%
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums whitespace-nowrap" dir="ltr">
                      <div className="text-[11px] font-semibold text-slate-700">
                        {stats.count} · {formatCredits(stats.volume)}
                      </div>
                      <div
                        className={`text-[11px] font-bold ${
                          stats.net > 0
                            ? 'text-emerald-700'
                            : stats.net < 0
                            ? 'text-[#B91C1C]'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatCredits(stats.net, true)}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleIdActive(rec.id)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-bold transition-colors ${
                          rec.active
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-rose-50 text-[#B91C1C] hover:bg-rose-100'
                        }`}
                      >
                        {rec.active ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                        {rec.active ? (isUr ? 'ایکٹو' : 'Active') : isUr ? 'لاک' : 'Locked'}
                      </button>
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onUseIdInSheet(rec)}
                          title={isUr ? 'شیٹ میں استعمال کریں' : 'Use in Sheet'}
                          className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#0B65B8] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#095397]"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          {isUr ? 'لگائیں' : 'Use'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySlip(rec)}
                          title={isUr ? 'ID سلپ کاپی کریں' : 'Copy ID Slip'}
                          className="cursor-pointer rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-100"
                        >
                          {isCopied ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {confirmDeleteId === rec.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteId(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="cursor-pointer rounded bg-[#DC2626] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#B91C1C]"
                          >
                            {isUr ? 'حذف؟' : 'Confirm'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            title={isUr ? 'حذف کریں' : 'Delete'}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
