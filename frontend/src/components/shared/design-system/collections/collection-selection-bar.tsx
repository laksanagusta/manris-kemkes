"use client";

import type { ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";

import { ActionButton } from "../actions/action-button";
import { CheckSquare } from "@/components/shared/icons";
import styles from "./collection-selection-bar.module.css";

type CollectionSelectionBarProps = {
  count: number;
  disabled?: boolean;
  onClear: () => void;
  children: ReactNode;
};

const easeOut = [0.23, 1, 0.32, 1] as const;

export function CollectionSelectionBar(props: CollectionSelectionBarProps) {
  return (
    <AnimatePresence>
      {props.count > 0 && <SelectionBarPanel key="selection" {...props} />}
    </AnimatePresence>
  );
}

function SelectionBarPanel({ count, disabled, onClear, children }: CollectionSelectionBarProps) {
  const isPresent = useIsPresent();
  const reduceMotion = useReducedMotion();

  return (
    <div className={styles.space} inert={!isPresent}>
      <motion.section
        aria-label="Aksi risiko terpilih"
        className={`dark ${styles.bar}`}
        initial={reduceMotion ? false : { transform: "translateY(16px)", opacity: 0 }}
        animate={{ transform: "translateY(0px)", opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.15, ease: easeOut }}
        exit={{
          transform: reduceMotion ? "translateY(0px)" : "translateY(24px)",
          opacity: 0,
          transition: { duration: reduceMotion ? 0 : 0.12, ease: easeOut },
        }}
      >
        <div className={styles.summary}>
          <p role="status" className="flex items-center gap-2 whitespace-nowrap font-medium tabular-nums">
            <CheckSquare aria-hidden="true" className="size-4 text-muted-foreground" />
            {count} risiko dipilih
          </p>
          <ActionButton type="button" variant="ghost" size="sm" disabled={disabled} onClick={onClear}>
            Kosongkan
          </ActionButton>
        </div>
        <div className={styles.actions}>{children}</div>
      </motion.section>
    </div>
  );
}
