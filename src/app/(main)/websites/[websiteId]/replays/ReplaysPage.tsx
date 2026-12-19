'use client';
import { Button, Column, Loading, Tab, TabList, TabPanel, Tabs } from '@umami/react-zen';
import { type Key, useState } from 'react';
import { SessionModal } from '@/app/(main)/websites/[websiteId]/sessions/SessionModal';
import { WebsiteControls } from '@/app/(main)/websites/[websiteId]/WebsiteControls';
import { EmptyPlaceholder } from '@/components/common/EmptyPlaceholder';
import { Panel } from '@/components/common/Panel';
import { useMessages, useSubscription, useWebsite } from '@/components/hooks';
import { Video } from '@/components/icons';
import { getItem, setItem } from '@/lib/storage';
import type { ReplaySource } from '@/store/replays';
import { ReplayFilterButton } from './ReplayFilterButton';
import { ReplayModal } from './ReplayModal';
import { ReplaysDataTable } from './ReplaysDataTable';
import { SavedReplaysDataTable } from './SavedReplaysDataTable';

const KEY_NAME = 'umami.replays.tab';

export function ReplaysPage({ websiteId }: { websiteId: string }) {
  const [tab, setTab] = useState<ReplaySource>(() =>
    getItem(KEY_NAME) === 'saved' ? 'saved' : 'replays',
  );
  const [searchTarget, setSearchTarget] = useState<HTMLDivElement | null>(null);
  const website = useWebsite();
  const { t, labels, messages } = useMessages();
  const { hasFeature, cloudMode, isLoading } = useSubscription(website?.teamId);

  const handleSelect = (value: Key) => {
    const source: ReplaySource = value === 'saved' ? 'saved' : 'replays';
    setItem(KEY_NAME, source);
    setTab(source);
  };

  if (isLoading) {
    return <Loading placement="absolute" />;
  }

  if (cloudMode && !hasFeature('replays')) {
    return (
      <Column gap="3">
        <Panel>
          <EmptyPlaceholder
            icon={<Video />}
            title={t(messages.upgradeRequired, { plan: 'Business' })}
            description="Watch real user sessions to see exactly how visitors interact with your site."
          >
            <Button
              variant="primary"
              onPress={() => window.open(`${process.env.cloudUrl}/settings/billing`, '_blank')}
            >
              {t(labels.upgrade)}
            </Button>
          </EmptyPlaceholder>
        </Panel>
      </Column>
    );
  }

  return (
    <Column gap="3">
      <WebsiteControls websiteId={websiteId} />
      <Panel>
        <Tabs selectedKey={tab} onSelectionChange={handleSelect}>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-0 flex-1 overflow-x-auto">
              <TabList className="w-full min-w-max">
                <Tab id="replays">{t(labels.replays)}</Tab>
                <Tab id="saved">{t(labels.saved)}</Tab>
              </TabList>
            </div>
            <div ref={setSearchTarget} className="w-full max-w-xs" />
            {tab === 'replays' && <ReplayFilterButton />}
          </div>
          <TabPanel id="replays">
            <ReplaysDataTable websiteId={websiteId} searchTarget={searchTarget} />
          </TabPanel>
          <TabPanel id="saved">
            <SavedReplaysDataTable websiteId={websiteId} searchTarget={searchTarget} />
          </TabPanel>
        </Tabs>
      </Panel>
      <SessionModal websiteId={websiteId} />
      <ReplayModal websiteId={websiteId} replaySource={tab} />
    </Column>
  );
}
