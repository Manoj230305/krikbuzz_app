import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, extractErrorMessage } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const DemoContext = createContext(null);

export function DemoProvider({ children }) {
  const { isAdmin } = useAuth();
  const { addToast } = useToast();

  const [demoRunning, setDemoRunning] = useState(false);
  const [demoCompleted, setDemoCompleted] = useState(false);
  const [simBusy, setSimBusy] = useState(false);
  const [actionVersion, setActionVersion] = useState(0);

  const syncFromMatch = useCallback((matchObj) => {
    if (!matchObj) return;
    if (matchObj.slug && matchObj.slug !== 'demo') return;
    if (matchObj.simulator) {
      setDemoRunning(Boolean(matchObj.simulator.running));
    }
    if (matchObj.status) {
      setDemoCompleted(matchObj.status === 'completed');
    }
  }, []);

  const refreshDemoStatus = useCallback(async () => {
    try {
      const { data } = await api.get('/matches/demo');
      if (data?.match) {
        syncFromMatch(data.match);
      }
      return data?.match || null;
    } catch {
      return null;
    }
  }, [syncFromMatch]);

  useEffect(() => {
    refreshDemoStatus();
  }, [refreshDemoStatus]);

  const triggerSimulatorAction = useCallback(
    async (action) => {
      if (!isAdmin) {
        addToast({
          type: 'error',
          title: 'Admin Access Required',
          message: 'Sign in as admin to start, stop, or restart the live demo.',
        });
        return null;
      }
      setSimBusy(true);
      try {
        const { data } = await api.post('/matches/demo/simulate', { action });
        if (data?.status) {
          setDemoRunning(Boolean(data.status.running));
        }
        await refreshDemoStatus();
        setActionVersion((v) => v + 1);
        return data;
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Simulator Action Failed',
          message: extractErrorMessage(err, 'Could not update simulator'),
        });
        return null;
      } finally {
        setSimBusy(false);
      }
    },
    [isAdmin, addToast, refreshDemoStatus]
  );

  return (
    <DemoContext.Provider
      value={{
        demoRunning,
        demoCompleted,
        simBusy,
        actionVersion,
        syncFromMatch,
        refreshDemoStatus,
        triggerSimulatorAction,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) {
    throw new Error('useDemo must be used inside DemoProvider');
  }
  return ctx;
}
