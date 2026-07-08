'use client';

import { useState, useEffect } from 'react';
import { useAppStore } from '@/lib/store';
import * as dbService from '@/lib/actions';
import { getCached, swrFetch, invalidate } from '@/lib/data-cache';
import { 
  Gift, 
  Sparkles, 
  Coins, 
  Percent, 
  CalendarDays, 
  ToggleLeft, 
  ToggleRight, 
  Plus, 
  Save, 
  CheckCircle,
  AlertCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { RewardRuleType } from '@/types';

// Build up to three retention recommendations from the active store's own customers.
function buildRecommendations(customers: any[]) {
  const recs: any[] = [];
  const pick = (seg: string) => customers.find((c) => c.segment === seg);

  const atRisk = pick('AT_RISK');
  if (atRisk) recs.push({
    id: `rec-${atRisk.id}`, customerName: atRisk.name, segment: 'AT_RISK',
    reason: `Hasn't visited recently — ${atRisk.loyaltyAccount?.visitsCount ?? 0} visits on record.`,
    suggestedAction: 'Send a win-back SMS with a cashback booster code.', claimed: false,
  });

  const high = pick('HIGH_SPENDER');
  if (high) recs.push({
    id: `rec-${high.id}`, customerName: high.name, segment: 'HIGH_SPENDER',
    reason: `Top spender with ${high.loyaltyAccount?.pointsBalance ?? 0} points earned.`,
    suggestedAction: 'Invite to a VIP tier with a points multiplier.', claimed: false,
  });

  const repeat = pick('REPEAT');
  if (repeat) recs.push({
    id: `rec-${repeat.id}`, customerName: repeat.name, segment: 'REPEAT',
    reason: `${repeat.loyaltyAccount?.visitsCount ?? 0} visits — a loyal regular.`,
    suggestedAction: 'Offer a complimentary voucher to reinforce the habit.', claimed: false,
  });

  return recs;
}

export default function LoyaltyPage() {
  // dataVersion: recording a payment changes customer segments/visits, which
  // feed this page's recommendations — refetch when a write happens.
  const { currentStoreId, dataVersion } = useAppStore();
  const [loading, setLoading] = useState(true);

  // Active Rules
  const [rules, setRules] = useState<any[]>([]);
  const [editingRule, setEditingRule] = useState<any | null>(null);

  // Form State
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState<RewardRuleType>('POINTS');
  const [ruleRatio, setRuleRatio] = useState<string>('');
  const [minPurchase, setMinPurchase] = useState<string>('');
  const [ruleActive, setRuleActive] = useState(true);
  
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Recommendations are derived from the ACTIVE store's real customers (no cross-tenant data).
  const [recommendations, setRecommendations] = useState<any[]>([]);

  // Per-rule toggle state: which rule is mid-save, and any inline save error.
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [toggleErrors, setToggleErrors] = useState<Record<string, string>>({});

  // Refetch after a local write (rule saved): drop this store's cached rules
  // first so swrFetch can't dedupe into a request started before the write.
  const loadRules = async () => {
    // Capture the store at call time — a late response after a store switch
    // must not paint another store's rules (the newer effect run owns the UI).
    const storeId = currentStoreId;
    setLoading(true);
    invalidate(`rewardRules:${storeId}`);
    try {
      const [data, customers] = await Promise.all([
        swrFetch(`rewardRules:${storeId}`, () => dbService.getRewardRules(storeId)),
        swrFetch(`customers:${storeId}`, () => dbService.getCustomers(storeId)),
      ]);
      if (useAppStore.getState().currentStoreId !== storeId) return;
      setRules(data);
      setRecommendations(buildRecommendations(customers));
    } catch (e) {
      console.error(e);
    } finally {
      if (useAppStore.getState().currentStoreId === storeId) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const rulesKey = `rewardRules:${currentStoreId}`;
    const customersKey = `customers:${currentStoreId}`;

    // Serve a warm cache instantly (no spinner), then revalidate in the background.
    const cachedRules = getCached<any[]>(rulesKey);
    const cachedCustomers = getCached<any[]>(customersKey);
    if (cachedRules && cachedCustomers) {
      setRules(cachedRules);
      setRecommendations(buildRecommendations(cachedCustomers));
      setLoading(false);
    } else {
      setLoading(true);
    }

    (async () => {
      try {
        const [data, customers] = await Promise.all([
          swrFetch(rulesKey, () => dbService.getRewardRules(currentStoreId)),
          swrFetch(customersKey, () => dbService.getCustomers(currentStoreId)),
        ]);
        if (cancelled) return; // a newer effect run (store switch) owns the UI now
        setRules(data);
        setRecommendations(buildRecommendations(customers));
      } catch (e) {
        if (!cancelled) console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStoreId, dataVersion]);

  const handleEditRuleClick = (rule: any) => {
    setEditingRule(rule);
    setRuleName(rule.name);
    setRuleType(rule.type);
    setRuleRatio(rule.ratio.toString());
    setMinPurchase(rule.minPurchase.toString());
    setRuleActive(rule.isActive);
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const handleCreateNewClick = () => {
    setEditingRule({ id: `rule-${Date.now()}` }); // Create mock placeholder ID
    setRuleName('');
    setRuleType('POINTS');
    setRuleRatio('');
    setMinPurchase('0');
    setRuleActive(true);
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const handleRuleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    const ratioNum = parseFloat(ruleRatio);
    const minNum = parseFloat(minPurchase);

    if (!ruleName.trim()) {
      setErrorMsg('Rule name is required.');
      return;
    }
    if (isNaN(ratioNum) || ratioNum <= 0) {
      setErrorMsg('Ratio must be a number greater than 0.');
      return;
    }
    if (isNaN(minNum) || minNum < 0) {
      setErrorMsg('Minimum purchase must be 0 or more.');
      return;
    }

    try {
      await dbService.saveRewardRule({
        id: editingRule.id,
        storeId: currentStoreId,
        name: ruleName,
        type: ruleType,
        ratio: ratioNum,
        minPurchase: minNum,
        isActive: ruleActive
      });

      setSuccessMsg('Loyalty program rules updated successfully.');
      setEditingRule(null);
      loadRules();
    } catch (err) {
      setErrorMsg('Failed to update reward rules.');
    }
  };

  const handleToggleActiveStatus = async (rule: any) => {
    const next = !rule.isActive;
    // Optimistically flip the toggle and clear any prior error for this rule.
    setToggleErrors((prev) => {
      const { [rule.id]: _removed, ...rest } = prev;
      return rest;
    });
    setRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, isActive: next } : r)));
    setTogglingId(rule.id);
    try {
      await dbService.saveRewardRule({ ...rule, isActive: next });
      // The cached rules list is now stale — drop it so the next read is fresh.
      invalidate(`rewardRules:${currentStoreId}`);
    } catch (e) {
      // Persist failed: revert the toggle and surface an inline error on the card.
      setRules((prev) =>
        prev.map((r) => (r.id === rule.id ? { ...r, isActive: rule.isActive } : r))
      );
      setToggleErrors((prev) => ({
        ...prev,
        [rule.id]: 'Could not update this rule. Please try again.',
      }));
    } finally {
      setTogglingId(null);
    }
  };

  const handleTriggerAction = (recId: string) => {
    setRecommendations(prev => prev.map(rec => 
      rec.id === recId ? { ...rec, claimed: true } : rec
    ));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-on-surface-variant font-medium font-geist">Fetching loyalty policies...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-geist">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-on-surface">Loyalty & Promotions</h1>
          <p className="text-xs md:text-sm text-on-surface-variant font-sans mt-0.5">
            Configure earn rates for loyalty rules and take action on retention recommendations.
          </p>
        </div>
        <button
          onClick={handleCreateNewClick}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white hover:bg-primary-hover active:scale-[0.98] rounded-md text-sm font-semibold shadow-sm transition-all-custom self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Rule</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rules Config List */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
            <h3 className="text-sm font-bold text-on-surface border-b border-border-light pb-3 mb-4">
              Active Reward Rules
            </h3>

            <div className="space-y-4">
              {rules.length === 0 && (
                <div className="text-center py-8 text-xs text-on-surface-variant">
                  No reward rules yet for this store. Click &quot;New Rule&quot; to create one.
                </div>
              )}
              {rules.map((rule) => {
                const isPoints = rule.type === 'POINTS';
                const isCashback = rule.type === 'CASHBACK';
                const isVisit = rule.type === 'VISIT';

                return (
                  <div
                    key={rule.id}
                    className={cn(
                      "p-4 border rounded-xl flex flex-col gap-3 transition-all-custom",
                      rule.isActive ? "border-border-light bg-surface-container-lowest" : "border-gray-100 bg-gray-50/50 opacity-60"
                    )}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "p-2.5 rounded-lg shrink-0",
                        isPoints && "bg-teal-50 text-teal-700",
                        isCashback && "bg-emerald-50 text-emerald-700",
                        isVisit && "bg-sky-50 text-sky-700"
                      )}>
                        {isPoints && <Coins className="w-5 h-5" />}
                        {isCashback && <Percent className="w-5 h-5" />}
                        {isVisit && <CalendarDays className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-on-surface">{rule.name}</h4>
                          <span className="text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-semibold font-geist">
                            {rule.type}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant font-sans mt-1">
                          {isPoints && `Earn ${rule.ratio * 10} point(s) for every ₹10 spent. Min bill: ₹${rule.minPurchase}.`}
                          {isCashback && `Receive ${rule.ratio * 100}% cashback added to loyalty balance. Min bill: ₹${rule.minPurchase}.`}
                          {isVisit && `Earn ${rule.ratio} flat points per completed store visit. Min purchase: ₹${rule.minPurchase}.`}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-3 self-end md:self-auto shrink-0 font-geist">
                      <button
                        onClick={() => handleToggleActiveStatus(rule)}
                        disabled={togglingId === rule.id}
                        title={rule.isActive ? 'Deactivate rule' : 'Activate rule'}
                        className="text-on-surface-variant hover:text-on-surface p-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {rule.isActive ? (
                          <ToggleRight className="w-8 h-8 text-primary" />
                        ) : (
                          <ToggleLeft className="w-8 h-8 text-gray-400" />
                        )}
                      </button>

                      <button
                        onClick={() => handleEditRuleClick(rule)}
                        className="px-3 py-1.5 border border-border-light hover:bg-surface-container-low text-[10px] font-bold rounded transition-colors cursor-pointer"
                      >
                        Edit Rule
                      </button>
                    </div>
                    </div>

                    {toggleErrors[rule.id] && (
                      <p className="flex items-center gap-1.5 text-[11px] font-medium text-rose-600">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {toggleErrors[rule.id]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Retention Recommendations Cards */}
          <div className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft">
            <div className="flex items-center gap-2 border-b border-border-light pb-3 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h3 className="text-sm font-bold text-on-surface">AI Loyalty Recommendations</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recommendations.length === 0 && (
                <div className="col-span-full text-center py-8 text-xs text-on-surface-variant">
                  No retention recommendations right now — customer activity looks healthy.
                </div>
              )}
              {recommendations.map((rec) => (
                <div 
                  key={rec.id} 
                  className={cn(
                    "border border-border-light rounded-xl p-4 flex flex-col justify-between transition-all",
                    rec.claimed ? "bg-gray-50/50 border-gray-100 opacity-60" : "bg-surface-container-lowest"
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-on-surface">{rec.customerName}</h4>
                      <span className={cn(
                        "text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase",
                        rec.segment === 'AT_RISK' && "bg-rose-100 text-rose-800",
                        rec.segment === 'HIGH_SPENDER' && "bg-amber-100 text-amber-800",
                        rec.segment === 'REPEAT' && "bg-emerald-100 text-emerald-800"
                      )}>
                        {rec.segment.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="mt-3.5 space-y-2 text-xs font-sans">
                      <div className="text-on-surface-variant leading-relaxed">
                        <p className="font-semibold text-on-surface text-[10px] uppercase font-geist tracking-wide flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          <span>Trigger Reason</span>
                        </p>
                        <p className="mt-0.5">{rec.reason}</p>
                      </div>

                      <div className="text-on-surface-variant leading-relaxed pt-2 border-t border-border-light">
                        <p className="font-semibold text-primary text-[10px] uppercase font-geist tracking-wide flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Actionable Advice</span>
                        </p>
                        <p className="mt-0.5">{rec.suggestedAction}</p>
                      </div>
                    </div>
                  </div>

                  <button
                    disabled={rec.claimed}
                    onClick={() => handleTriggerAction(rec.id)}
                    className={cn(
                      "w-full mt-4 py-2 text-center text-[10px] font-bold rounded-md transition-all-custom flex items-center justify-center gap-1 cursor-pointer",
                      rec.claimed 
                        ? "bg-emerald-50 text-emerald-700 font-bold border border-emerald-100" 
                        : "bg-primary text-white hover:bg-primary-hover shadow-sm"
                    )}
                  >
                    {rec.claimed ? (
                      <>
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Campaign Sent</span>
                      </>
                    ) : (
                      <>
                        <span>Execute Campaign</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Editor Form Sidebar */}
        <div className="lg:col-span-1">
          {editingRule ? (
            <form 
              onSubmit={handleRuleSubmit}
              className="bg-surface-container-lowest border border-border-light rounded-xl p-5 shadow-soft space-y-4"
            >
              <div className="flex items-center justify-between border-b border-border-light pb-3">
                <h3 className="text-xs font-bold text-on-surface uppercase tracking-wider">
                  {editingRule.name ? 'Configure Rule' : 'New Loyalty Policy'}
                </h3>
                <button 
                  type="button"
                  onClick={() => setEditingRule(null)}
                  className="text-on-surface-variant hover:text-on-surface text-xs font-medium"
                >
                  Cancel
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-100 rounded text-rose-800 text-xs">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-3 font-geist">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Rule Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Weekly Point Multiplier"
                    value={ruleName}
                    onChange={(e) => setRuleName(e.target.value)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Reward Type</label>
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as RewardRuleType)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none"
                  >
                    <option value="POINTS">Points-based Reward</option>
                    <option value="CASHBACK">Cashback-based Promo</option>
                    <option value="VISIT">Store Visit-based Bonus</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                    {ruleType === 'POINTS' && 'Ratio (Points per ₹10 Spent)'}
                    {ruleType === 'CASHBACK' && 'Cashback Percentage (e.g. 0.05 = 5%)'}
                    {ruleType === 'VISIT' && 'Bonus Points per Store Visit'}
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    required
                    placeholder={ruleType === 'CASHBACK' ? '0.05' : '1'}
                    value={ruleRatio}
                    onChange={(e) => setRuleRatio(e.target.value)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none font-numeric"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Min. Bill Purchase (₹)</label>
                  <input
                    type="number"
                    step="1"
                    required
                    value={minPurchase}
                    onChange={(e) => setMinPurchase(e.target.value)}
                    className="w-full h-10 px-3 bg-surface-container-low border border-border-light rounded-md text-xs focus:border-primary outline-none font-numeric"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Enable Policy Immediately</span>
                  <button
                    type="button"
                    onClick={() => setRuleActive(!ruleActive)}
                    className="p-1 cursor-pointer"
                  >
                    {ruleActive ? (
                      <ToggleRight className="w-8 h-8 text-primary" />
                    ) : (
                      <ToggleLeft className="w-8 h-8 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-primary hover:bg-primary-hover text-white text-xs font-semibold rounded-md shadow-sm transition-all-custom flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Loyalty Rule</span>
              </button>
            </form>
          ) : (
            <div className="bg-surface-container-low border border-dashed border-border-outline-variant rounded-xl p-8 text-center text-xs text-on-surface-variant flex flex-col items-center justify-center gap-2.5">
              <Gift className="w-8 h-8 text-on-surface-variant/40" />
              <p className="font-bold text-on-surface text-[13px]">Configure Loyalty Rates</p>
              <p className="text-[11px] max-w-[200px] mx-auto leading-relaxed">
                Select an existing rule to adjust ratio multipliers, or click &quot;New Rule&quot; to launch visit-based bonuses or weekend cashbacks.
              </p>
            </div>
          )}

          {successMsg && (
            <div className="mt-4 p-3 bg-emerald-50 border border-emerald-100 rounded text-emerald-800 text-xs flex items-center gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
