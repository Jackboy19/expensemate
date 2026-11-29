import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchGroupWorkspace } from '../services/groupService';
import { computeGroupBalances } from '../utils/balanceEngine';
import { buildCategoryChartData, buildMonthlyChartData } from '../services/analyticsService';
import { toUserFriendlyError } from '../lib/errors';

export function useGroupWorkspace(groupId, currentUserId) {
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadWorkspace = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGroupWorkspace(groupId);
      setWorkspace(data);
    } catch (err) {
      setError(toUserFriendlyError(err, 'Unable to load group workspace.'));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const computed = useMemo(() => {
    if (!workspace) {
      return {
        memberMap: new Map(),
        activeMembers: [],
        allMembers: [],
        balances: {
          memberBalances: [],
          totalGroupSpendingPaise: 0,
          zeroSumCheckPaise: 0,
          suggestedSettlements: [],
        },
        myBalance: null,
        isOwner: false,
        categoryChartData: [],
        monthlyChartData: [],
      };
    }

    const { group, members, expenses, settlements } = workspace;
    const allSplits = expenses.flatMap((e) => e.expense_splits || []);
    const balances = computeGroupBalances({
      members,
      expenses,
      splits: allSplits,
      settlements,
    });

    const memberMap = new Map();
    for (const m of balances.memberBalances) {
      memberMap.set(m.userId, m);
    }

    const activeMembers = balances.memberBalances.filter((m) => m.status === 'active');
    const myBalance = balances.memberBalances.find((m) => m.userId === currentUserId) || null;
    const isOwner = group.owner_id === currentUserId;

    return {
      memberMap,
      activeMembers,
      allMembers: balances.memberBalances,
      balances,
      myBalance,
      isOwner,
      categoryChartData: buildCategoryChartData(expenses),
      monthlyChartData: buildMonthlyChartData(expenses),
    };
  }, [workspace, currentUserId]);

  return {
    workspace,
    loading,
    error,
    reload: loadWorkspace,
    ...computed,
  };
}
