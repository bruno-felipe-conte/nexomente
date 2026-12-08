import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUIStore } from '../store/useUIStore';
import BasicSettingsView from '../components/settings/BasicSettingsView';
import AdvancedSettingsFocusView from '../components/settings/AdvancedSettingsFocusView';

export const FEATURE_ADVANCED_FOCUS_MODE = true;

export default function Settings() {
  const advancedSettingsOpen = useUIStore((s) => s.advancedSettingsOpen);
  const openAdvancedSettings = useUIStore((s) => s.openAdvancedSettings);
  const closeAdvancedSettings = useUIStore((s) => s.closeAdvancedSettings);

  useEffect(() => {
    return () => {
      useUIStore.getState().closeAdvancedSettings();
    };
  }, []);

  const showAdvanced = FEATURE_ADVANCED_FOCUS_MODE && advancedSettingsOpen;

  return (
    <div className="h-full w-full overflow-hidden bg-nx-void">
      <AnimatePresence mode="wait" initial={false}>
        {showAdvanced ? (
          <motion.div
            key="advanced-focus"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.2 }}
            className="h-full w-full"
          >
            <AdvancedSettingsFocusView onClose={closeAdvancedSettings} />
          </motion.div>
        ) : (
          <motion.div
            key="basic-settings"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="h-full w-full"
          >
            <BasicSettingsView onOpenAdvanced={openAdvancedSettings} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
