'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { X, Check, Loader2, AlertCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { PaymentType } from '@/types';

export default function RecordPaymentModal() {
  const { isRecordPaymentOpen, setRecordPaymentOpen, currentStoreId, bumpData } = useAppStore();

  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [paymentType, setPaymentType] = useState<'UPI' | 'CASH' | 'CARD' | 'SPLIT'>('UPI');
  
  // Split amounts
  const [upiAmount, setUpiAmount] = useState<string>('');
  const [cashAmount, setCashAmount] = useState<string>('');
  const [cardAmount, setCardAmount] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isRecordPaymentOpen) {
      (async () => setCustomers(await dbService.getCustomers(currentStoreId)))();
      resetForm();
    }
  }, [isRecordPaymentOpen, currentStoreId]);

  const resetForm = () => {
    setSelectedCustomerId('');
    setAmount('');
    setPaymentType('UPI');
    setUpiAmount('');
    setCashAmount('');
    setCardAmount('');
    setError(null);
    setSuccess(false);
  };

  const getSplitSum = () => {
    const upi = parseFloat(upiAmount) || 0;
    const cash = parseFloat(cashAmount) || 0;
    const card = parseFloat(cardAmount) || 0;
    return upi + cash + card;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const totalAmt = parseFloat(amount);
    if (isNaN(totalAmt) || totalAmt < 0.01 || totalAmt > 999999.99) {
      setError('Amount must be between ₹0.01 and ₹9,99,999.99.');
      return;
    }

    let paymentMethods: { method: PaymentType; amount: number }[] = [];

    if (paymentType === 'SPLIT') {
      const splitSum = getSplitSum();
      if (Math.abs(splitSum - totalAmt) > 0.01) {
        setError(`Split amounts sum (${formatCurrency(splitSum)}) must equal the total amount (${formatCurrency(totalAmt)}). Difference: ${formatCurrency(totalAmt - splitSum)}`);
        return;
      }

      if (parseFloat(upiAmount) > 0) {
        paymentMethods.push({ method: 'UPI', amount: parseFloat(upiAmount) });
      }
      if (parseFloat(cashAmount) > 0) {
        paymentMethods.push({ method: 'CASH', amount: parseFloat(cashAmount) });
      }
      if (parseFloat(cardAmount) > 0) {
        paymentMethods.push({ method: 'CARD', amount: parseFloat(cardAmount) });
      }

      if (paymentMethods.length === 0) {
        setError('Please assign at least one split payment mode amount.');
        return;
      }
    } else {
      paymentMethods.push({ method: paymentType, amount: totalAmt });
    }

    setIsSubmitting(true);

    try {
      const customer = customers.find(c => c.id === selectedCustomerId);
      
      await dbService.addTransaction({
        storeId: currentStoreId,
        customerId: selectedCustomerId || null,
        customerName: customer ? customer.name : null,
        amount: totalAmt,
        paymentMethods,
        status: 'COMPLETED'
      });

      setSuccess(true);
      setTimeout(() => {
        setRecordPaymentOpen(false);
        // Signal data pages to re-fetch in place — no full reload (which would log the user out).
        bumpData();
      }, 1200);
    } catch (e: any) {
      setError(e.message || 'Failed to record payment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isRecordPaymentOpen) return null;

  const splitSum = getSplitSum();
  const totalAmt = parseFloat(amount) || 0;
  const splitDiff = totalAmt - splitSum;
  // Consistent ₹0.01 tolerance (matches the submit-time check).
  const splitMatched = Math.abs(splitDiff) <= 0.01;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-geist">
      <div 
        className="fixed inset-0" 
        onClick={() => !isSubmitting && setRecordPaymentOpen(false)} 
      />
      
      <div className="relative bg-surface-container-lowest border border-border-light rounded-xl shadow-lg w-full max-w-lg overflow-hidden z-10 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border-light bg-surface-container-low">
          <h2 className="text-base font-semibold text-on-surface">Record New Payment</h2>
          <button 
            disabled={isSubmitting}
            onClick={() => setRecordPaymentOpen(false)}
            className="p-1 text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success State */}
        {success ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
              <Check className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-on-surface">Payment Recorded</h3>
            <p className="text-xs text-on-surface-variant mt-1">
              Transaction has been successfully saved. Updating dashboard...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-100 rounded-lg text-rose-800 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Customer Selector */}
            <div className="space-y-1.5">
              <label htmlFor="customer" className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Select Customer (Optional)
              </label>
              <select
                id="customer"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full h-10 px-3 bg-surface-container-lowest border border-border-light rounded-md text-sm focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none"
              >
                <option value="">Anonymous Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone}) - {c.segment}
                  </option>
                ))}
              </select>
            </div>

            {/* Total Transaction Amount */}
            <div className="space-y-1.5">
              <label htmlFor="amount" className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Transaction Amount (₹)
              </label>
              <input
                id="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="Enter bill amount (e.g. 250)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 bg-surface-container-lowest border border-border-light rounded-md text-sm focus:border-primary focus:ring-1 focus:ring-primary/20 outline-none font-numeric"
              />
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                Payment Mode
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['UPI', 'CASH', 'CARD', 'SPLIT'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPaymentType(type)}
                    className={`h-10 text-xs font-medium border rounded-md transition-all-custom cursor-pointer ${
                      paymentType === type
                        ? 'border-primary bg-primary/5 text-primary font-bold'
                        : 'border-border-light bg-surface-container-lowest hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Split Mode Form */}
            {paymentType === 'SPLIT' && (
              <div className="p-4 border border-dashed border-border-outline-variant bg-surface-container-low rounded-lg space-y-3">
                <p className="text-xs font-semibold text-on-surface">Enter Split Details</p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-on-surface-variant font-medium">UPI (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0"
                      value={upiAmount}
                      onChange={(e) => setUpiAmount(e.target.value)}
                      className="w-full h-9 px-2 bg-surface-container-lowest border border-border-light rounded text-xs outline-none font-numeric"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-on-surface-variant font-medium">Cash (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0"
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      className="w-full h-9 px-2 bg-surface-container-lowest border border-border-light rounded text-xs outline-none font-numeric"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-on-surface-variant font-medium">Card (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="0"
                      value={cardAmount}
                      onChange={(e) => setCardAmount(e.target.value)}
                      className="w-full h-9 px-2 bg-surface-container-lowest border border-border-light rounded text-xs outline-none font-numeric"
                    />
                  </div>
                </div>

                {/* Balance validation alert */}
                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-border-light font-numeric">
                  <span className="text-on-surface-variant">Allocated: {formatCurrency(splitSum)}</span>
                  <span className={splitMatched ? 'text-emerald-600 font-bold' : 'text-rose-600 font-medium'}>
                    {splitMatched
                      ? '✓ Matched'
                      : splitDiff > 0
                        ? `₹${splitDiff.toFixed(2)} remaining`
                        : `₹${Math.abs(splitDiff).toFixed(2)} over limit`
                    }
                  </span>
                </div>
              </div>
            )}

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border-light">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setRecordPaymentOpen(false)}
                className="px-4 py-2 border border-border-light hover:bg-surface-container-low text-xs font-semibold rounded-md transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || (paymentType === 'SPLIT' && !splitMatched)}
                className="px-4 py-2 bg-primary hover:bg-primary-hover disabled:bg-gray-200 text-white disabled:text-gray-400 font-semibold text-xs rounded-md shadow-sm transition-all-custom flex items-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Submit Payment</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
