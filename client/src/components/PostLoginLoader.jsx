/*
 * From Uiverse.io by cohencoo - https://uiverse.io/cohencoo/dry-rat-94
 * MIT License, Copyright (c) cohencoo (Cohen)
 */
import React from 'react';
import { motion } from 'framer-motion';

export function PostLoginLoader({ title = 'Preparing your workspace', subtitle = 'Syncing escrow, messages, and live feeds...' }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-[calc(100vh-4rem)] w-full flex flex-col items-center justify-center px-4 text-center gap-6"
      role="status"
      aria-live="polite"
    >
      <div className="ws-uiverse-loader" aria-hidden="true" />
      <div className="space-y-1.5">
        <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
        <p className="text-sm text-[var(--text-secondary)]">{subtitle}</p>
      </div>
    </motion.div>
  );
}
