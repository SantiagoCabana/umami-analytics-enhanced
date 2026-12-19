import type { UseQueryResult } from '@tanstack/react-query';
import {
  Button,
  Column,
  Icon,
  Loading,
  Row,
  SearchField,
  Text,
  Tooltip,
  TooltipTrigger,
} from '@umami/react-zen';
import { LayoutGrid, Table2 } from 'lucide-react';
import {
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { TableViewport } from '@/components/common/DataTable';
import { Empty } from '@/components/common/Empty';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import { Pager } from '@/components/common/Pager';
import { useMessages, useMobile, useNavigation } from '@/components/hooks';
import { getItem, setItem } from '@/lib/storage';
import type { PageResult } from '@/lib/types';

const DEFAULT_SEARCH_DELAY = 600;
const DISPLAY_MODE_STORAGE_KEY = 'umami.datagrid.displayMode';

type DisplayMode = 'table' | 'cards';

export interface DataGridProps {
  query: UseQueryResult<PageResult<any>, any>;
  searchDelay?: number;
  searchWidth?: number;
  allowSearch?: boolean;
  allowPaging?: boolean;
  autoFocus?: boolean;
  renderActions?: () => ReactNode;
  inlineActions?: boolean;
  allowDisplayToggle?: boolean;
  renderEmpty?: () => ReactNode;
  minHeight?: string;
  searchTarget?: HTMLElement | null;
  tableOnly?: boolean;
  children: ReactNode | ((data: any) => ReactNode);
}

export function DataGrid({
  query,
  searchDelay = 600,
  searchWidth,
  allowSearch,
  allowPaging = true,
  autoFocus,
  renderActions,
  inlineActions = false,
  allowDisplayToggle = true,
  renderEmpty = () => <Empty />,
  minHeight = '300px',
  searchTarget,
  tableOnly = false,
  children,
}: DataGridProps) {
  const { t, labels } = useMessages();
  const { data, error, isLoading, isFetching, isPlaceholderData } = query;
  const showInitialLoading = isLoading || (isFetching && (!data || isPlaceholderData));
  const showRefresh = isFetching && !!data && !isPlaceholderData && !isLoading;
  const { router, updateParams, query: queryParams } = useNavigation();
  const [search, setSearch] = useState(queryParams?.search || data?.search || '');
  const pushedSearch = useRef<string | null>(null);
  const showPager = allowPaging && data && data.count > 0;
  const { isMobile } = useMobile();
  const [userDisplayMode, setUserDisplayMode] = useState<DisplayMode | null>(() => {
    const stored = getItem(DISPLAY_MODE_STORAGE_KEY);
    return stored === 'table' || stored === 'cards' ? stored : null;
  });

  const displayMode: DisplayMode | undefined = tableOnly
    ? 'table'
    : isMobile
      ? 'cards'
      : allowDisplayToggle
        ? (userDisplayMode ?? undefined)
        : 'table';

  const handleToggleDisplayMode = () => {
    const next: DisplayMode = displayMode === 'cards' ? 'table' : 'cards';
    setItem(DISPLAY_MODE_STORAGE_KEY, next);
    setUserDisplayMode(next);
  };

  const handleSearch = (value: string) => {
    if (value !== search) {
      setSearch(value);
    }
  };

  const handlePageChange = useCallback(
    (page: number) => {
      router.push(updateParams({ search, page }));
    },
    [router, updateParams, search],
  );

  useEffect(() => {
    const currentSearch = queryParams?.search || '';
    const isOwnPush = currentSearch === pushedSearch.current;

    // Clear on every URL change so a push that never landed can't hide a later one.
    pushedSearch.current = null;

    // The URL is catching up with our own debounced push: keep anything typed since then.
    if (isOwnPush) {
      return;
    }

    setSearch(currentSearch);
  }, [queryParams?.search]);

  useEffect(() => {
    const currentSearch = queryParams?.search || '';

    if (search === currentSearch) {
      return;
    }

    const timer = window.setTimeout(() => {
      pushedSearch.current = search;
      router.push(updateParams({ search: search || undefined, page: 1 }));
    }, searchDelay || DEFAULT_SEARCH_DELAY);

    return () => window.clearTimeout(timer);
  }, [queryParams?.search, router, search, searchDelay, updateParams]);

  const child = data ? (typeof children === 'function' ? children(data) : children) : null;

  const viewToggleButton = (
    <TooltipTrigger delay={0}>
      <Button variant="zero" onPress={handleToggleDisplayMode}>
        <Icon>{displayMode === 'cards' ? <Table2 /> : <LayoutGrid />}</Icon>
      </Button>
      <Tooltip>
        <Text>
          {displayMode === 'cards' ? t(labels.switchToTableView) : t(labels.switchToCardView)}
        </Text>
      </Tooltip>
    </TooltipTrigger>
  );

  const searchField = (
    <div
      className={inlineActions ? 'flex-1 min-w-[120px] max-w-md' : 'w-full max-w-md'}
      style={{ maxWidth: searchWidth }}
    >
      <SearchField
        value={search}
        onSearch={handleSearch}
        delay={0}
        autoFocus={autoFocus}
        placeholder={t(labels.search)}
        className="w-full"
      />
    </div>
  );

  return (
    <Column gap="4" minHeight={minHeight}>
      {allowSearch && searchTarget && createPortal(searchField, searchTarget)}
      {((allowSearch && !searchTarget) ||
        renderActions ||
        (!isMobile && allowDisplayToggle && !tableOnly)) && (
        <Row alignItems="center" wrap="wrap" gap>
          {allowSearch && !searchTarget && searchField}
          {inlineActions && renderActions?.()}
          <Row
            alignItems="center"
            gap
            style={
              isMobile && !inlineActions
                ? { width: '100%', justifyContent: 'flex-start' }
                : { marginLeft: 'auto' }
            }
          >
            {!inlineActions && renderActions?.()}
            {!isMobile && allowDisplayToggle && !tableOnly && viewToggleButton}
          </Row>
        </Row>
      )}
      {showRefresh && <Loading placement="inline" />}
      {showInitialLoading ? (
        <TableViewport>
          <Column height="100%" width="100%" alignItems="center" justifyContent="center">
            <Loading placement="inline" />
          </Column>
        </TableViewport>
      ) : (
        <LoadingPanel
          data={data?.data}
          isLoading={false}
          isFetching={false}
          error={error}
          renderEmpty={() => (
            <TableViewport>
              <Column height="100%" width="100%" alignItems="center" justifyContent="center">
                {renderEmpty()}
              </Column>
            </TableViewport>
          )}
        >
          {data && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                minWidth: 0,
              }}
            >
              <Column>
                {isValidElement(child)
                  ? cloneElement(child as ReactElement<any>, { displayMode })
                  : child}
              </Column>
            </div>
          )}
        </LoadingPanel>
      )}
      {showPager && !showInitialLoading && (
        <Row marginTop="4">
          <Pager
            page={data.page}
            pageSize={data.pageSize}
            count={data.count}
            isCapped={data.isCapped}
            onPageChange={handlePageChange}
          />
        </Row>
      )}
    </Column>
  );
}
