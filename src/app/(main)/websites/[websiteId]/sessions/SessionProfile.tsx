'use client';
import { Button, Column, Icon, Row, Tab, TabList, TabPanel, Tabs } from '@umami/react-zen';
import { useState } from 'react';
import { Avatar } from '@/components/common/Avatar';
import { CopyButton } from '@/components/common/CopyButton';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import {
  useConfig,
  useMessages,
  useMobile,
  useNavigation,
  useSessionDataQuery,
  useWebsiteSessionQuery,
} from '@/components/hooks';
import { X } from '@/components/icons';
import { DATA_TYPE } from '@/lib/constants';
import type { SessionDataValue } from '@/lib/types';
import { SessionActivity } from './SessionActivity';
import { SessionData } from './SessionData';
import { SessionDeleteButton } from './SessionDeleteButton';
import { SessionInfo } from './SessionInfo';
import { SessionReplaysDataTable } from './SessionReplaysDataTable';
import { SessionStats } from './SessionStats';

export function SessionProfile({
  websiteId,
  sessionId,
  showReplays = true,
  onClose,
}: {
  websiteId: string;
  sessionId: string;
  showReplays?: boolean;
  onClose?: () => void;
}) {
  const { data, isLoading, error } = useWebsiteSessionQuery(websiteId, sessionId);
  const { data: properties } = useSessionDataQuery(websiteId, sessionId);
  const nameValue = Array.isArray(properties)
    ? properties.find(
        (property: SessionDataValue) =>
          property.dataKey === 'name' && property.dataType === DATA_TYPE.string,
      )?.stringValue
    : null;
  const name = typeof nameValue === 'string' ? nameValue.trim() : '';
  const config = useConfig();
  const { t, labels } = useMessages();
  const { isMobile } = useMobile();
  const { pathname } = useNavigation();
  const [tab, setTab] = useState('activity');
  const [replaysByDay, setReplaysByDay] = useState(true);
  const isSharePage = pathname.includes('/share/');
  const showDeleteButton = Boolean(
    !isSharePage && config?.sessionDeletionEnabled && data?.canDelete,
  );

  return (
    <LoadingPanel
      data={data}
      isLoading={isLoading}
      error={error}
      loadingIcon="spinner"
      loadingPlacement="absolute"
    >
      {data && (
        <Column gap width="100%" minWidth="0">
          {onClose && (
            <Row justifyContent="flex-end" gap="1">
              {showDeleteButton && (
                <SessionDeleteButton websiteId={websiteId} sessionId={sessionId} onSave={onClose} />
              )}
              <Button onPress={onClose} variant="quiet" aria-label={t(labels.close)}>
                <Icon>
                  <X />
                </Icon>
              </Button>
            </Row>
          )}
          <Column gap="6" width="100%" minWidth="0">
            <Row
              justifyContent="center"
              alignItems="center"
              gap="6"
              style={{ flexWrap: isMobile ? 'wrap' : 'nowrap' }}
            >
              <Avatar seed={data?.id} size={isMobile ? 80 : 128} />
              <div className="grid min-w-0 w-full max-w-xl gap-2">
                {name && (
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-20 shrink-0 font-semibold">{t(labels.name)}:</span>
                    <div className="flex min-w-0 flex-1 items-center rounded border border-edge bg-surface-raised pl-3">
                      <span className="min-w-0 flex-1 truncate" title={name}>
                        {name}
                      </span>
                      <CopyButton value={name} label={`${t(labels.copy)} ${t(labels.name)}`} />
                    </div>
                  </div>
                )}
                <div className="flex min-w-0 items-center gap-2">
                  <span className="w-20 shrink-0 font-semibold">ID:</span>
                  <div className="flex min-w-0 flex-1 items-center rounded border border-edge bg-surface-raised pl-3">
                    <span className="min-w-0 flex-1 truncate" title={data.id}>
                      {data.id}
                    </span>
                    <CopyButton value={data.id} label={`${t(labels.copy)} ID`} />
                  </div>
                </div>
              </div>
            </Row>
            <SessionStats data={data} />
            <SessionInfo data={data} />

            <Tabs selectedKey={tab} onSelectionChange={key => setTab(String(key))}>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 max-w-full overflow-x-auto">
                  <TabList>
                    <Tab id="activity">{t(labels.activity)}</Tab>
                    <Tab id="properties">{t(labels.properties)}</Tab>
                    {showReplays && <Tab id="replays">{t(labels.replays)}</Tab>}
                  </TabList>
                </div>
                {showReplays && tab === 'replays' && (
                  <button
                    type="button"
                    role="switch"
                    aria-label={t(labels.replaysByDay)}
                    aria-checked={replaysByDay}
                    onClick={() => setReplaysByDay(value => !value)}
                    className="inline-flex h-9 items-center justify-center rounded border border-edge px-3 text-sm hover:bg-interactive focus-visible:outline focus-visible:outline-2"
                  >
                    <span style={{ display: 'inline-grid' }}>
                      <span
                        style={{ gridArea: '1 / 1', visibility: 'hidden', whiteSpace: 'nowrap' }}
                        aria-hidden="true"
                      >
                        {t(labels.replaysByDay)}
                      </span>
                      <span
                        style={{ gridArea: '1 / 1', visibility: 'hidden', whiteSpace: 'nowrap' }}
                        aria-hidden="true"
                      >
                        {t(labels.replaysByRecording)}
                      </span>
                      <span style={{ gridArea: '1 / 1', whiteSpace: 'nowrap' }}>
                        {t(replaysByDay ? labels.replaysByDay : labels.replaysByRecording)}
                      </span>
                    </span>
                  </button>
                )}
              </div>
              <TabPanel id="activity" className="pb-6">
                {data?.firstAt && data?.lastAt ? (
                  <SessionActivity
                    websiteId={websiteId}
                    sessionId={sessionId}
                    startDate={data?.firstAt}
                    endDate={data?.lastAt}
                    distinctId={data?.distinctId}
                  />
                ) : (
                  '—'
                )}
              </TabPanel>
              <TabPanel id="properties">
                <SessionData sessionId={sessionId} websiteId={websiteId} />
              </TabPanel>
              {showReplays && (
                <TabPanel id="replays" style={{ width: '100%', minWidth: 0, overflowX: 'hidden' }}>
                  <SessionReplaysDataTable
                    websiteId={websiteId}
                    sessionId={sessionId}
                    byDay={replaysByDay}
                  />
                </TabPanel>
              )}
            </Tabs>
          </Column>
        </Column>
      )}
    </LoadingPanel>
  );
}
