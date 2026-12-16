'use client';

import { type DataTableProps, DataTable as ZenDataTable } from '@umami/react-zen';
import {
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from 'react';
import { useMessages } from '@/components/hooks';
import styles from './DataTable.module.css';

/** One scroll owner per table, including standalone reports and dialogs. */
export function DataTable({
  scrollMode = 'viewport',
  children,
  ...props
}: DataTableProps & { scrollMode?: 'viewport' | 'page' | 'fill' }) {
  return (
    <TableViewport scrollMode={scrollMode} displayMode={props.displayMode}>
      <ZenDataTable {...props}>
        {Children.map(children, child => {
          if (!isValidElement<{ width?: string }>(child)) return child;
          const width = child.props.width || '1fr';
          return /^\d*\.?\d+fr$/.test(width)
            ? cloneElement(child, { width: `minmax(140px, ${width})` })
            : child;
        })}
      </ZenDataTable>
    </TableViewport>
  );
}

export function TableViewport({
  children,
  scrollMode = 'viewport',
  displayMode,
}: {
  children: ReactNode;
  scrollMode?: 'viewport' | 'page' | 'fill';
  displayMode?: DataTableProps['displayMode'];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { t, labels } = useMessages();

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (scrollMode !== 'viewport') {
      element.style.height = '';
      element.style.maxHeight = '';
      return;
    }
    let frame = 0;
    const measure = () => {
      const viewportHeight = window.visualViewport?.height || window.innerHeight;
      let bottom = viewportHeight;
      let reserved = 0;
      let node: HTMLElement = element;
      // Reserve controls below the table and respect a containing modal's bounds.
      while (node.parentElement && node.parentElement !== document.body) {
        const parent = node.parentElement;
        const style = getComputedStyle(parent);
        const nodeRect = node.getBoundingClientRect();
        const nodeStyle = getComputedStyle(node);
        reserved += Number.parseFloat(nodeStyle.marginBottom) || 0;
        reserved += Number.parseFloat(style.paddingBottom) || 0;
        reserved += Number.parseFloat(style.borderBottomWidth) || 0;
        for (const sibling of Array.from(parent.children)) {
          if (sibling === node || !(node.compareDocumentPosition(sibling) & 4)) continue;
          const rect = sibling.getBoundingClientRect();
          const siblingStyle = getComputedStyle(sibling);
          if (
            rect.height &&
            rect.top >= nodeRect.bottom - 1 &&
            rect.right > nodeRect.left &&
            rect.left < nodeRect.right &&
            !['fixed', 'absolute'].includes(siblingStyle.position)
          ) {
            reserved +=
              rect.height +
              (Number.parseFloat(style.rowGap) || 0) +
              (Number.parseFloat(siblingStyle.marginTop) || 0) +
              (Number.parseFloat(siblingStyle.marginBottom) || 0);
          }
        }
        if (parent.getAttribute('role') === 'dialog') {
          // Content-sized dialogs cannot use their current bottom without a resize feedback loop.
          bottom = Math.min(bottom, element.getBoundingClientRect().top + viewportHeight * 0.55);
          break;
        }
        if (/(auto|scroll)/.test(style.overflowY)) {
          // Work in the scroll owner's unscrolled coordinates. Otherwise a tiny
          // outer scroll moves the table upward and makes it grow on the next resize.
          const parentRect = parent.getBoundingClientRect();
          bottom = Math.min(bottom, parentRect.top + parent.clientTop + parent.clientHeight);
          reserved += parent.scrollTop;
        }
        node = parent;
      }
      const top = element.getBoundingClientRect().top;
      // Low-height screens still get a usable scroll area; the page can scroll to it.
      const height = Math.max(Math.min(160, viewportHeight * 0.4), bottom - top - reserved);
      const maxHeight = `${Math.floor(height)}px`;
      const desiredHeight = displayMode === 'cards' ? 'auto' : maxHeight;
      if (element.style.maxHeight !== maxHeight) element.style.maxHeight = maxHeight;
      if (element.style.height !== desiredHeight) element.style.height = desiredHeight;
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    let node: HTMLElement | null = element;
    while (node) {
      observer?.observe(node);
      node = node.parentElement;
    }
    measure();
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
    };
  }, [displayMode, scrollMode]);

  return (
    <div
      ref={ref}
      className={
        scrollMode === 'page' ? styles.page : scrollMode === 'fill' ? styles.fill : styles.viewport
      }
      role="region"
      aria-label={t(labels.table)}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
