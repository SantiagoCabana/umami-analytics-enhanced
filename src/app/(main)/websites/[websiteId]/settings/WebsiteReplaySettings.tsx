import {
  Button,
  Column,
  Label,
  ListItem,
  Loading,
  Row,
  Select,
  Slider,
  Switch,
  Text,
  TextField,
} from '@umami/react-zen';
import { useEffect, useState } from 'react';
import { EmptyPlaceholder } from '@/components/common/EmptyPlaceholder';
import { useMessages, useSubscription, useUpdateQuery, useWebsite } from '@/components/hooks';
import { Video } from '@/components/icons';
import { getRecorderConfig, type RecorderConfig } from '@/lib/recorder';

const RECORDER_NAME = 'recorder.js';

export function WebsiteReplaySettings({ websiteId }: { websiteId: string }) {
  const website = useWebsite();
  const { t, labels, messages } = useMessages();
  const { hasFeature, cloudMode, isLoading } = useSubscription(website?.teamId);
  const { mutateAsync, touch, toast, isPending } = useUpdateQuery(`/websites/${websiteId}`);
  const config = getRecorderConfig(website?.replayConfig);

  const [replayEnabled, setReplayEnabled] = useState(config.replayEnabled === true);
  const [autoActivity, setAutoActivity] = useState(config.autoActivity === true);
  const [heatmapEnabled, setHeatmapEnabled] = useState(config.heatmapEnabled === true);
  const [sampleRate, setSampleRate] = useState(config.sampleRate ?? 0.15);
  const [heatmapSampleRate, setHeatmapSampleRate] = useState(config.heatmapSampleRate ?? 0.15);
  const [maskLevel, setMaskLevel] = useState(config.maskLevel ?? 'moderate');
  const [maxDuration, setMaxDuration] = useState(config.maxDuration?.toString() ?? '');
  const [blockSelector, setBlockSelector] = useState(config.blockSelector ?? '');

  useEffect(() => {
    setReplayEnabled(config.replayEnabled === true);
    setAutoActivity(config.autoActivity === true);
    setHeatmapEnabled(config.heatmapEnabled === true);
    setSampleRate(config.sampleRate ?? 0.15);
    setHeatmapSampleRate(config.heatmapSampleRate ?? 0.15);
    setMaskLevel(config.maskLevel ?? 'moderate');
    setMaxDuration(config.maxDuration?.toString() ?? '');
    setBlockSelector(config.blockSelector ?? '');
  }, [
    config.autoActivity,
    config.blockSelector,
    config.heatmapEnabled,
    config.heatmapSampleRate,
    config.maskLevel,
    config.maxDuration,
    config.replayEnabled,
    config.sampleRate,
  ]);

  const recorderUrl = cloudMode
    ? `${process.env.cloudUrl}/${RECORDER_NAME}`
    : `${window?.location?.origin || ''}${process.env.basePath || ''}/${RECORDER_NAME}`;

  const recorderCode = `<script defer src="${recorderUrl}" data-website-id="${websiteId}"></script>`;
  const sectionLabel = `${t(labels.replays)} & ${t(labels.heatmaps)}`;

  const saveRecorderConfig = async (nextConfig: RecorderConfig, rollback?: () => void) => {
    try {
      await mutateAsync(
        {
          replayConfig: nextConfig,
        },
        {
          onSuccess: async () => {
            toast(t(messages.saved));
            touch('websites');
            touch(`website:${websiteId}`);
          },
        },
      );
    } catch {
      rollback?.();
      toast(t(messages.error), { variant: 'error' });
    }
  };

  const getNextConfig = (overrides: Partial<RecorderConfig> = {}): RecorderConfig => ({
    ...config,
    replayEnabled,
    autoActivity,
    heatmapEnabled,
    sampleRate,
    heatmapSampleRate,
    maskLevel,
    ...(maxDuration && { maxDuration: parseInt(maxDuration, 10) }),
    blockSelector,
    ...overrides,
  });

  const handleReplayToggle = async (value: boolean) => {
    const previous = replayEnabled;

    setReplayEnabled(value);
    await saveRecorderConfig(getNextConfig({ replayEnabled: value }), () =>
      setReplayEnabled(previous),
    );
  };

  const handleHeatmapToggle = async (value: boolean) => {
    const previous = heatmapEnabled;

    setHeatmapEnabled(value);
    await saveRecorderConfig(getNextConfig({ heatmapEnabled: value }), () =>
      setHeatmapEnabled(previous),
    );
  };

  const handleAutoActivityToggle = async (value: boolean) => {
    const previous = autoActivity;
    const nextDuration = value && !maxDuration ? '1200000' : maxDuration;

    setAutoActivity(value);
    setMaxDuration(nextDuration);
    await saveRecorderConfig(
      getNextConfig({
        autoActivity: value,
        ...(nextDuration && { maxDuration: Number(nextDuration) }),
      }),
      () => {
        setAutoActivity(previous);
        setMaxDuration(maxDuration);
      },
    );
  };

  const handleSave = async () => {
    await saveRecorderConfig(getNextConfig());
  };

  if (isLoading) {
    return <Loading placement="absolute" />;
  }

  if (cloudMode && !hasFeature('replays')) {
    return (
      <Column gap="4">
        <Label>{sectionLabel}</Label>
        <EmptyPlaceholder
          icon={<Video />}
          title={t(messages.upgradeRequired, { plan: 'Business' })}
          description="Watch real user sessions and build heatmaps from real visitor behavior."
        >
          <Button
            variant="primary"
            onPress={() => window.open(`${process.env.cloudUrl}/settings/billing`, '_blank')}
          >
            {t(labels.upgrade)}
          </Button>
        </EmptyPlaceholder>
      </Column>
    );
  }

  return (
    <Column gap="4">
      <Label>{sectionLabel}</Label>
      <Switch isSelected={replayEnabled} onChange={handleReplayToggle} isDisabled={isPending}>
        {t(labels.replays)}
      </Switch>
      {replayEnabled && (
        <>
          <Switch
            isSelected={autoActivity}
            onChange={handleAutoActivityToggle}
            isDisabled={isPending}
          >
            {t(labels.autoActivity)}
          </Switch>
          <Text color="muted">{t(messages.autoActivityDescription)}</Text>
        </>
      )}
      <Switch isSelected={heatmapEnabled} onChange={handleHeatmapToggle} isDisabled={isPending}>
        {t(labels.heatmaps)}
      </Switch>
      {(replayEnabled || heatmapEnabled) && (
        <>
          <Label>{t(labels.recorderCode)}</Label>
          <Text color="muted">{t(messages.trackingCode)}</Text>
          <TextField
            value={recorderCode}
            isReadOnly
            allowCopy
            asTextArea
            resize="none"
            className="code-textarea"
          />
          {heatmapEnabled && (
            <Slider
              label={`Heatmap ${t(labels.sampleRate).toLowerCase()}`}
              min={0.05}
              max={1}
              step={0.05}
              value={heatmapSampleRate}
              onChange={v => setHeatmapSampleRate(Array.isArray(v) ? v[0] : v)}
              showValue
              style={{ maxWidth: '360px' }}
            />
          )}
          {replayEnabled && (
            <>
              <Slider
                label={`Replay ${t(labels.sampleRate).toLowerCase()}`}
                min={0.05}
                max={1}
                step={0.05}
                value={sampleRate}
                onChange={v => setSampleRate(Array.isArray(v) ? v[0] : v)}
                showValue
                style={{ maxWidth: '360px' }}
              />
              <Select
                label={t(labels.maskLevel)}
                value={maskLevel}
                onChange={v => setMaskLevel(v as typeof maskLevel)}
                buttonProps={{ style: { maxWidth: '360px' } }}
              >
                <ListItem id="strict">strict</ListItem>
                <ListItem id="moderate">moderate</ListItem>
              </Select>
              <Select
                label={t(autoActivity ? labels.maxFragmentDuration : labels.maxDuration)}
                value={maxDuration || '300000'}
                onChange={v => setMaxDuration(v as string)}
                buttonProps={{ style: { maxWidth: '360px' } }}
              >
                <ListItem id="300000">{t(labels.durationMinutes, { count: 5 })}</ListItem>
                <ListItem id="600000">{t(labels.durationMinutes, { count: 10 })}</ListItem>
                <ListItem id="900000">{t(labels.durationMinutes, { count: 15 })}</ListItem>
                <ListItem id="1200000">{t(labels.durationMinutes, { count: 20 })}</ListItem>
              </Select>
              <TextField
                label={t(labels.blockSelector)}
                value={blockSelector}
                onChange={setBlockSelector}
              />
            </>
          )}
          <Row justifyContent="flex-end">
            <Button variant="primary" onPress={handleSave} isDisabled={isPending}>
              {t(labels.save)}
            </Button>
          </Row>
        </>
      )}
    </Column>
  );
}
