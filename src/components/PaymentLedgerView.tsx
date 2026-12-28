import { FormEvent, useMemo, useState } from 'react';
import { Language, PartyKhataRow, PartyProfile, PaymentRecord } from '../types/exchange';
import { formatCredits } from '../utils/calculations';

interface PaymentLedgerViewProps {
  payments: PaymentRecord[];
  parties: PartyProfile[];
  khataRows: PartyKhataRow[];
  lang: Language;
  onAddPayment: (payload: Omit<PaymentRecord, 'id' | 'createdAt'>) => void;
  onDeletePayment: (id: string) => void;
}

export function PaymentLedgerView({
  payments,
  parties,
  khataRows,
  lang,
  onAddPayment,
  onDeletePayment,
}: PaymentLedgerViewProps) {
  const isUr = lang === 'ur';
  const [partyName, setPartyName] = useState(parties[0]?.name ?? '');
  const [type, setType] = useState<'RECEIVED' | 'PAID'>('RECEIVED');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const nm = partyName.trim();
    const amt = Number(amount);
    if (!nm || !Number.isFinite(amt) || amt <= 0) return;
    onAddPayment({
      partyName: nm,
      type,
      amount: amt,
      date: new Date().toISOString().slice(0, 10),
      note: note.trim() || undefined,
    });
    setAmount('');
    setNote('');
  };

  const summaryByParty = useMemo(() => {
    const map = new Map<
      string,
      { name: string; hisabNet: number; received: number; paid: number; remaining: number }
    >();

    for (const row of khataRows) {
      map.set(row.partyName.toLowerCase(), {
        name: row.partyName,
        hisabNet: row.netLenaDena,
        received: 0,
        paid: 0,
        remaining: row.netLenaDena,
      });
    }

    for (const p of payments) {
      const key = p.partyName.toLowerCase();
      const existing = map.get(key) ?? {
        name: p.partyName,
        hisabNet: 0,
        received: 0,
        paid: 0,
        remaining: 0,
      };
      if (p.type === 'RECEIVED') {
        existing.received += p.amount;
        existing.remaining -= p.amount; // Received reduces what they owe us (LENA)
      } else {
        existing.paid += p.amount;
        existing.remaining += p.amount; // Paid reduces what we owe them (DENA)
      }
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => Math.abs(b.remaining) - Math.abs(a.remaining));
  }, [khataRows, payments]);

  return (
    <section className="win-window w-full p-2 space-y-2">
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-white"
        style={{ background: 'linear-gradient(90deg, #5c194f 0%, #9d347e 100%)' }}
      >
        <h2 className="text-sm font-black">
          {isUr ? 'پیمنٹ / وصولی چکتی لیجر (Payment)' : 'Payment Ledger (Vasooli / Chukti)'}
        </h2>
        <span className="font-mono text-xs text-yellow-200">
          {payments.length} {isUr ? 'ریکارڈز' : 'records'}
        </span>
      </div>

      {/* Add Payment Form */}
      <form onSubmit={handleSubmit} className="win-bevel grid grid-cols-2 gap-2 p-2 sm:grid-cols-6 items-end text-xs">
        <div>
          <label className="block text-[10px] font-bold">Party Name</label>
          <input
            list="pay-party-list"
            required
            value={partyName}
            onChange={(e) => setPartyName(e.target.value)}
            className="win-input w-full font-bold"
          />
          <datalist id="pay-party-list">
            {parties.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block text-[10px] font-bold">Type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'RECEIVED' | 'PAID')}
            className="win-input w-full font-bold"
          >
            <option value="RECEIVED">{isUr ? 'وصولی (Received)' : 'RECEIVED (Vasool)'}</option>
            <option value="PAID">{isUr ? 'ادائیگی (Paid)' : 'PAID (Given)'}</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold">Amount</label>
          <input
            type="number"
            step="any"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="win-input w-full font-mono font-bold"
            dir="ltr"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold">Note</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Cash / Bank / Hawala note"
            className="win-input w-full"
          />
        </div>
        <button type="submit" className="win-btn-yellow py-1 text-xs">
          {isUr ? 'پیمنٹ سیو' : 'Save Payment'}
        </button>
      </form>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
        {/* Party Remaining Balance Table */}
        <div className="win-window overflow-hidden">
          <div className="bg-[#6b215f] px-2.5 py-1 text-xs font-bold text-[#fde047]">
            {isUr ? 'پارٹی باقی بیلنس (Hisab + Payment)' : 'Party Remaining Balance'}
          </div>
          <div className="max-h-[55vh] overflow-auto bg-white">
            <table className="win-table">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="text-start">Party</th>
                  <th className="text-right">Hisab Net</th>
                  <th className="text-right">Received</th>
                  <th className="text-right">Paid</th>
                  <th className="text-right">Remaining</th>
                </tr>
              </thead>
              <tbody>
                {summaryByParty.map((row, idx) => (
                  <tr key={row.name} className={idx % 2 === 1 ? 'bg-[#fdf2f8]' : 'bg-white'}>
                    <td className="font-bold">{row.name}</td>
                    <td
                      className={`text-right font-mono font-bold ${
                        row.hisabNet >= 0 ? 'text-[#006600]' : 'text-[#cc0000]'
                      }`}
                      dir="ltr"
                    >
                      {formatCredits(row.hisabNet, true)}
                    </td>
                    <td className="text-right font-mono text-[#006600]" dir="ltr">
                      {formatCredits(row.received)}
                    </td>
                    <td className="text-right font-mono text-[#cc0000]" dir="ltr">
                      {formatCredits(row.paid)}
                    </td>
                    <td
                      className={`text-right font-mono font-extrabold ${
                        row.remaining > 0
                          ? 'text-[#006600]'
                          : row.remaining < 0
                          ? 'text-[#cc0000]'
                          : 'text-black'
                      }`}
                      dir="ltr"
                    >
                      {formatCredits(row.remaining, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment History Table */}
        <div className="win-window overflow-hidden">
          <div className="bg-[#6b215f] px-2.5 py-1 text-xs font-bold text-[#fde047]">
            {isUr ? 'پیمنٹ ریکارڈز' : 'Payment Entries History'}
          </div>
          <div className="max-h-[55vh] overflow-auto bg-white">
            <table className="win-table">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="text-center">Date</th>
                  <th className="text-start">Party</th>
                  <th className="text-center">Type</th>
                  <th className="text-right">Amount</th>
                  <th className="text-start">Note</th>
                  <th className="w-8 text-center">×</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      {isUr ? 'کوئی پیمنٹ ریکارڈ نہیں ہے۔' : 'No payment records yet.'}
                    </td>
                  </tr>
                ) : (
                  payments.map((p, idx) => (
                    <tr key={p.id} className={idx % 2 === 1 ? 'bg-[#fdf2f8]' : 'bg-white'}>
                      <td className="text-center font-mono text-[10px]" dir="ltr">
                        {p.date}
                      </td>
                      <td className="font-bold">{p.partyName}</td>
                      <td
                        className={`text-center font-bold ${
                          p.type === 'RECEIVED' ? 'bg-emerald-100 text-[#006600]' : 'bg-rose-100 text-[#cc0000]'
                        }`}
                      >
                        {p.type}
                      </td>
                      <td className="text-right font-mono font-extrabold" dir="ltr">
                        {formatCredits(p.amount)}
                      </td>
                      <td>{p.note ?? '—'}</td>
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={() => onDeletePayment(p.id)}
                          className="cursor-pointer px-1 font-black text-red-700 hover:bg-red-100"
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
